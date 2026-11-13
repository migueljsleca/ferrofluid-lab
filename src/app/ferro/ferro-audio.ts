import type { FerroParams } from "./ferro-params";

/**
 * Audio drive for the ferrofluid.
 *
 * Uploaded files are analysed offline into a 60 fps band envelope, so preview
 * and every exported frame read identical values at the same timeline time.
 * The microphone is a live-only input; Beat is a deterministic pulse that lands
 * an integer number of beats inside each timeline loop (seamless loops).
 */

export type FerroAudioLevels = Readonly<{
  bass: number;
  level: number;
  mids: number;
}>;

export const FERRO_SILENT: FerroAudioLevels = Object.freeze({
  bass: 0,
  level: 0,
  mids: 0,
});

export type FerroAudioEnvelope = Readonly<{
  bass: number[];
  duration: number;
  fps: number;
  level: number[];
  mids: number[];
}>;

const ENVELOPE_FPS = 60;

function zeros(length: number): number[] {
  return new Array<number>(length).fill(0);
}
const FFT_SIZE = 2048;

function fftMagnitudes(input: number[], out: number[]): void {
  const n = input.length;
  const re = zeros(n);
  const im = zeros(n);
  for (let i = 0; i < n; i += 1) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    re[i] = input[i] * w;
  }
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    const wr = Math.cos(angle);
    const wi = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let j = 0; j < len / 2; j += 1) {
        const ar = re[i + j];
        const ai = im[i + j];
        const br = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci;
        const bi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
        re[i + j] = ar + br;
        im[i + j] = ai + bi;
        re[i + j + len / 2] = ar - br;
        im[i + j + len / 2] = ai - bi;
        const nextCr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nextCr;
      }
    }
  }
  for (let i = 0; i < out.length; i += 1) out[i] = Math.hypot(re[i], im[i]);
}

function bandEnergy(
  magnitudes: number[],
  sampleRate: number,
  low: number,
  high: number,
): number {
  const binHz = sampleRate / FFT_SIZE;
  const from = Math.max(1, Math.floor(low / binHz));
  const to = Math.min(magnitudes.length - 1, Math.ceil(high / binHz));
  let sum = 0;
  for (let i = from; i <= to; i += 1) sum += magnitudes[i];
  return sum / Math.max(1, to - from + 1);
}

function normalizeSeries(series: number[], exponent: number): void {
  const sorted = [...series].sort((a, b) => a - b);
  const reference = sorted[Math.floor(sorted.length * 0.96)] || 1;
  for (let i = 0; i < series.length; i += 1) {
    series[i] = Math.min(1.25, Math.pow(series[i] / reference, exponent));
  }
}

/** Deterministic offline analysis of a decoded clip into band envelopes. */
export function analyzeFerroAudio(buffer: AudioBuffer): FerroAudioEnvelope {
  const channels = buffer.numberOfChannels;
  const length = buffer.length;
  const mono = zeros(length);
  for (let c = 0; c < channels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i += 1) mono[i] += data[i] / channels;
  }
  const frames = Math.max(1, Math.floor((buffer.duration * ENVELOPE_FPS)));
  const bass = zeros(frames);
  const mids = zeros(frames);
  const level = zeros(frames);
  const samples = zeros(FFT_SIZE);
  const magnitudes = zeros(FFT_SIZE / 2);
  const hop = buffer.sampleRate / ENVELOPE_FPS;
  for (let f = 0; f < frames; f += 1) {
    const start = Math.floor(f * hop - FFT_SIZE / 2);
    let rms = 0;
    for (let i = 0; i < FFT_SIZE; i += 1) {
      const index = start + i;
      const sample = index >= 0 && index < length ? mono[index] : 0;
      samples[i] = sample;
      rms += sample * sample;
    }
    fftMagnitudes(samples, magnitudes);
    bass[f] = bandEnergy(magnitudes, buffer.sampleRate, 30, 160);
    mids[f] = bandEnergy(magnitudes, buffer.sampleRate, 400, 2500);
    level[f] = Math.sqrt(rms / FFT_SIZE);
  }
  normalizeSeries(bass, 1.6);
  normalizeSeries(mids, 1.2);
  normalizeSeries(level, 1.1);
  return { bass, duration: buffer.duration, fps: ENVELOPE_FPS, level, mids };
}

const smoothedCache = new WeakMap<FerroAudioEnvelope, Map<string, FerroAudioEnvelope>>();

function smoothSeries(series: number[], smoothing: number): number[] {
  const out = zeros(series.length);
  const release = Math.min(0.97, smoothing);
  const attack = release * 0.35;
  let y = 0;
  // Two passes make the loop start continuous with its own tail.
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < series.length; i += 1) {
      const x = series[i];
      y += (x - y) * (1 - (x > y ? attack : release));
      if (pass === 1) out[i] = y;
    }
  }
  return out;
}

export function smoothFerroEnvelope(
  envelope: FerroAudioEnvelope,
  smoothing: number,
): FerroAudioEnvelope {
  const key = smoothing.toFixed(3);
  let cache = smoothedCache.get(envelope);
  if (!cache) {
    cache = new Map();
    smoothedCache.set(envelope, cache);
  }
  const cached = cache.get(key);
  if (cached) return cached;
  const smoothed: FerroAudioEnvelope = {
    bass: smoothSeries(envelope.bass, smoothing),
    duration: envelope.duration,
    fps: envelope.fps,
    level: smoothSeries(envelope.level, smoothing),
    mids: smoothSeries(envelope.mids, smoothing),
  };
  cache.set(key, smoothed);
  return smoothed;
}

export function sampleFerroEnvelope(
  envelope: FerroAudioEnvelope,
  timeSeconds: number,
): FerroAudioLevels {
  const frames = envelope.bass.length;
  if (frames === 0) return FERRO_SILENT;
  const position = Math.max(0, timeSeconds) * envelope.fps;
  const index = Math.min(frames - 1, Math.floor(position));
  const next = Math.min(frames - 1, index + 1);
  const t = position - Math.floor(position);
  const lerp = (series: number[]) => series[index] + (series[next] - series[index]) * t;
  return { bass: lerp(envelope.bass), level: lerp(envelope.level), mids: lerp(envelope.mids) };
}

/** Beats per loop are rounded to an integer so the pulse loops seamlessly. */
export function getFerroBeatsPerLoop(durationSeconds: number, bpm: number): number {
  return Math.max(1, Math.round((durationSeconds * bpm) / 60));
}

export function getFerroBeatLevels(
  progress: number,
  durationSeconds: number,
  bpm: number,
): FerroAudioLevels {
  const beats = getFerroBeatsPerLoop(durationSeconds, bpm);
  const beatPhase = (((progress * beats) % 1) + 1) % 1;
  const attack = Math.min(1, beatPhase / 0.06);
  const decay = Math.exp(-Math.max(0, beatPhase - 0.06) * 3.2);
  const envelope = attack * decay;
  return { bass: envelope, level: envelope * 0.7, mids: envelope * 0.35 };
}

export function scaleFerroLevels(levels: FerroAudioLevels, sensitivity: number): FerroAudioLevels {
  return {
    bass: Math.min(1.6, levels.bass * sensitivity),
    level: Math.min(1.6, levels.level * sensitivity),
    mids: Math.min(1.6, levels.mids * sensitivity),
  };
}

export type FerroAudioDriveInput = Readonly<{
  durationSeconds: number;
  envelope: FerroAudioEnvelope | null;
  live: FerroAudioLevels | null;
  params: FerroParams;
  progress: number;
  timeSeconds: number;
}>;

/** Resolves the audio levels that drive one rendered frame. */
export function resolveFerroAudioLevels({
  durationSeconds,
  envelope,
  live,
  params,
  progress,
  timeSeconds,
}: FerroAudioDriveInput): FerroAudioLevels {
  if (!params.audioEnabled) return FERRO_SILENT;
  if (params.audioSource === "beat") {
    return scaleFerroLevels(
      getFerroBeatLevels(progress, durationSeconds, params.bpm),
      params.sensitivity,
    );
  }
  if (params.audioSource === "file") {
    if (!envelope) return FERRO_SILENT;
    const smoothed = smoothFerroEnvelope(envelope, params.smoothing);
    return scaleFerroLevels(
      sampleFerroEnvelope(smoothed, timeSeconds % Math.max(envelope.duration, 1e-3)),
      params.sensitivity,
    );
  }
  return live ? scaleFerroLevels(live, params.sensitivity) : FERRO_SILENT;
}

/* ---------------- Decoded envelopes, keyed by runtime media resource ---------------- */

const envelopeCache = new Map<string, Promise<FerroAudioEnvelope>>();
const readyEnvelopes = new Map<string, FerroAudioEnvelope>();
const readyBuffers = new Map<string, AudioBuffer>();

export function getReadyFerroAudioBuffer(resourceKey: string | null): AudioBuffer | null {
  return resourceKey ? (readyBuffers.get(resourceKey) ?? null) : null;
}

export function getReadyFerroEnvelope(resourceKey: string | null): FerroAudioEnvelope | null {
  return resourceKey ? (readyEnvelopes.get(resourceKey) ?? null) : null;
}

export function loadFerroEnvelope(
  resourceKey: string,
  loadBytes: () => Promise<ArrayBuffer>,
): Promise<FerroAudioEnvelope> {
  const existing = envelopeCache.get(resourceKey);
  if (existing) return existing;
  const promise = (async () => {
    const bytes = await loadBytes();
    const context = new OfflineAudioContext(1, 1, 44_100);
    const decoded = await context.decodeAudioData(bytes);
    const envelope = analyzeFerroAudio(decoded);
    readyBuffers.set(resourceKey, decoded);
    readyEnvelopes.set(resourceKey, envelope);
    return envelope;
  })();
  envelopeCache.set(resourceKey, promise);
  promise.catch(() => envelopeCache.delete(resourceKey));
  return promise;
}

/* ---------------- Microphone (live preview only) ---------------- */

export class FerroMicInput {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private frequency: Uint8Array<ArrayBuffer> | null = null;
  private time: Uint8Array<ArrayBuffer> | null = null;
  private smoothed: { bass: number; level: number; mids: number } = { ...FERRO_SILENT };

  async start(): Promise<void> {
    if (this.context) return;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.context = new AudioContext();
    const source = this.context.createMediaStreamSource(this.stream);
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = FFT_SIZE;
    this.analyser.smoothingTimeConstant = 0.2;
    source.connect(this.analyser);
    this.frequency = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    this.time = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
  }

  read(smoothing: number): FerroAudioLevels {
    const analyser = this.analyser;
    const frequency = this.frequency;
    const time = this.time;
    const context = this.context;
    if (!analyser || !frequency || !time || !context) return FERRO_SILENT;
    analyser.getByteFrequencyData(frequency);
    analyser.getByteTimeDomainData(time);
    const binHz = context.sampleRate / analyser.fftSize;
    const band = (low: number, high: number) => {
      const from = Math.max(1, Math.floor(low / binHz));
      const to = Math.min(frequency.length - 1, Math.ceil(high / binHz));
      let sum = 0;
      for (let i = from; i <= to; i += 1) sum += frequency[i];
      return sum / Math.max(1, to - from + 1) / 255;
    };
    let rms = 0;
    for (let i = 0; i < time.length; i += 1) {
      const v = (time[i] - 128) / 128;
      rms += v * v;
    }
    const raw = {
      bass: Math.pow(band(30, 160), 1.8) * 1.6,
      level: Math.min(1.25, Math.sqrt(rms / time.length) * 4),
      mids: Math.pow(band(400, 2500), 1.2) * 1.8,
    };
    const release = Math.min(0.97, smoothing);
    const attack = release * 0.35;
    for (const key of ["bass", "mids", "level"] as const) {
      const x = raw[key];
      const y = this.smoothed[key];
      this.smoothed[key] = y + (x - y) * (1 - (x > y ? attack : release));
    }
    return { ...this.smoothed };
  }

  stop(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    void this.context?.close().catch(() => undefined);
    this.context = null;
    this.stream = null;
    this.analyser = null;
    this.smoothed = { ...FERRO_SILENT };
  }
}

/* ---------------- Audible track playback, locked to the timeline ---------------- */

export class FerroTrackPlayer {
  private context: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private startedAt = 0;
  private offset = 0;

  /** Plays `buffer` so that its position follows the timeline time. */
  sync(buffer: AudioBuffer, timeSeconds: number, playing: boolean): void {
    if (!playing) {
      this.stopSource();
      return;
    }
    const context = (this.context ??= new AudioContext());
    if (context.state === "suspended") void context.resume().catch(() => undefined);
    const position = this.source ? this.offset + (context.currentTime - this.startedAt) : -1;
    const target = timeSeconds % Math.max(buffer.duration, 1e-3);
    if (this.source && Math.abs(position - target) < 0.2) return;
    this.stopSource();
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start(0, target);
    this.source = source;
    this.startedAt = context.currentTime;
    this.offset = target;
  }

  private stopSource(): void {
    if (!this.source) return;
    try {
      this.source.stop();
    } catch {
      // Already stopped.
    }
    this.source.disconnect();
    this.source = null;
  }

  dispose(): void {
    this.stopSource();
    void this.context?.close().catch(() => undefined);
    this.context = null;
  }
}

/* ---------------- Live-level hand-off for export of mic sessions ---------------- */

let lastLiveLevels: FerroAudioLevels = FERRO_SILENT;

export function setFerroLastLiveLevels(levels: FerroAudioLevels): void {
  lastLiveLevels = levels;
}

export function getFerroLastLiveLevels(): FerroAudioLevels {
  return lastLiveLevels;
}
