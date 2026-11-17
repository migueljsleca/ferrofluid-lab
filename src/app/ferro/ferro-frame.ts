import {
  evaluateToolcraftTimelineValues,
  type ToolcraftProductSceneBoundsProvider,
  type ToolcraftSceneRect,
} from "@/toolcraft/runtime";

import {
  getFerroLastLiveLevels,
  getReadyFerroEnvelope,
  resolveFerroAudioLevels,
  scaleFerroLevels,
  type FerroAudioLevels,
} from "./ferro-audio";
import {
  getFerroObjectRect,
  getFerroRectFromBounds,
  getFerroViewWindow,
  measureFerroObject,
  unionFerroBounds,
  type FerroViewWindow,
} from "./ferro-bounds";
import { getFerroAudioAsset } from "./ferro-media";
import { readFerroParams, type FerroParams } from "./ferro-params";
import { getFerroLoopClock } from "./ferro-timeline";

type ReadonlyToolcraftState = Parameters<ToolcraftProductSceneBoundsProvider>[0]["state"];

/** The full camera frame: centred on the saved artboard size. */
export function getFerroSceneRect(width: number, height: number): ToolcraftSceneRect {
  return { height, width, x: -width / 2, y: -height / 2 };
}

/** Modes whose silhouette the CPU bounds model covers (Melt/Thorns/Wrap keep the full frame). */
export function canFerroCropToObject(params: FerroParams): boolean {
  return params.cropToObject && (params.mode === "blob" || params.mode === "pool");
}

/**
 * Audio levels the frame is drawn with: the same resolution export uses. The
 * live microphone changes without a state change, so its worst case is used.
 */
export function getFerroFrameAudio(
  state: ReadonlyToolcraftState,
  params: FerroParams,
  timeSeconds: number,
): FerroAudioLevels {
  if (params.audioEnabled && params.audioSource === "mic") {
    return scaleFerroLevels({ bass: 1, level: 1, mids: 1 }, params.sensitivity);
  }
  const clock = getFerroLoopClock(timeSeconds, state.timeline.durationSeconds);
  const asset = getFerroAudioAsset(state.mediaAssets);
  return resolveFerroAudioLevels({
    durationSeconds: clock.durationSeconds,
    envelope: getReadyFerroEnvelope(asset?.resourceRef ?? null),
    live: getFerroLastLiveLevels(),
    params,
    progress: clock.progress,
    timeSeconds: clock.timeSeconds,
  });
}

export type FerroProductFrame = Readonly<{
  /** Full camera frame (world units). */
  full: ToolcraftSceneRect;
  /** Product scene rect: the tight object crop, or the full frame. */
  rect: ToolcraftSceneRect;
  /** Camera window of `rect` inside `full`, or null when they are equal. */
  view: FerroViewWindow | null;
}>;

/**
 * Exact-state product frame for `scene.sceneBoundsProvider`, the live canvas
 * and the export renderer. Same rect in finite and Infinity modes; finite
 * export still uses the artboard, Infinity still export uses this rect.
 */
export function getFerroProductFrame(
  state: ReadonlyToolcraftState,
  timeSeconds: number = state.timeline.currentTimeSeconds,
): FerroProductFrame {
  const full = getFerroSceneRect(state.canvas.size.width, state.canvas.size.height);
  const params = readFerroParams(evaluateToolcraftTimelineValues(state, timeSeconds));
  if (!canFerroCropToObject(params)) return { full, rect: full, view: null };
  // While playing, the runtime keeps the committed time where playback
  // started (live time is an overlay), so a per-time crop would freeze while
  // droplets, lobes and spikes keep moving. Cover the whole loop instead.
  if (state.timeline.isPlaying) {
    const rect = getFerroLoopRect(state, full);
    return { full, rect, view: getFerroViewWindow(full, rect) };
  }
  const clock = getFerroLoopClock(timeSeconds, state.timeline.durationSeconds);
  const rect = getFerroObjectRect(params, clock.progress, getFerroFrameAudio(state, params, timeSeconds), full);
  return { full, rect, view: getFerroViewWindow(full, rect) };
}

type LoopRectCache = {
  assets: unknown;
  duration: number;
  envelopeReady: boolean;
  height: number;
  rect: ToolcraftSceneRect;
  values: unknown;
  width: number;
};
let loopRectCache: LoopRectCache | null = null;

/** Pure loop crop: union of exact extents at evenly spaced loop times. */
export function getFerroLoopRectFor(
  paramsAt: (timeSeconds: number) => FerroParams,
  audioAt: (params: FerroParams, timeSeconds: number) => FerroAudioLevels,
  duration: number,
  full: ToolcraftSceneRect,
): ToolcraftSceneRect {
  const first = paramsAt(0);
  const count = getFerroLoopSampleCount(first);
  const bounds = [];
  for (let i = 0; i < count; i += 1) {
    const timeSeconds = (i / count) * duration;
    const params = i === 0 ? first : paramsAt(timeSeconds);
    const clock = getFerroLoopClock(timeSeconds, duration);
    bounds.push(measureFerroObject(params, clock.progress, audioAt(params, timeSeconds), full));
  }
  return getFerroRectFromBounds(unionFerroBounds(bounds), full);
}

/** Samples across one loop: enough for the fastest morph and auto-rotate. */
export function getFerroLoopSampleCount(params: FerroParams): number {
  return Math.min(96, Math.max(32, 12 * params.morph, 16 * Math.abs(params.autoRotate ? params.spin : 0)));
}

/**
 * Crop covering every frame of the loop (union of exact per-time extents).
 * Cached on the inputs that change it, since the committed state does not
 * change while playback runs.
 */
export function getFerroLoopRect(state: ReadonlyToolcraftState, full: ToolcraftSceneRect): ToolcraftSceneRect {
  const duration = state.timeline.durationSeconds;
  const asset = getFerroAudioAsset(state.mediaAssets);
  const envelopeReady = Boolean(getReadyFerroEnvelope(asset?.resourceRef ?? null));
  const cache = loopRectCache;
  if (
    cache &&
    cache.values === state.values &&
    cache.assets === state.mediaAssets &&
    cache.duration === duration &&
    cache.width === full.width &&
    cache.height === full.height &&
    cache.envelopeReady === envelopeReady
  ) {
    return cache.rect;
  }
  const rect = getFerroLoopRectFor(
    (timeSeconds) => readFerroParams(evaluateToolcraftTimelineValues(state, timeSeconds)),
    (params, timeSeconds) => getFerroFrameAudio(state, params, timeSeconds),
    duration,
    full,
  );
  loopRectCache = { assets: state.mediaAssets, duration, envelopeReady, height: full.height, rect, values: state.values, width: full.width };
  return rect;
}
