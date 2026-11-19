import { describe, expect, it } from "vitest";

import { appAcceptance } from "../app-acceptance-data";
import { getFerroSceneRect, handleFerroPanelAction } from "../app-composition";
import { appSchema } from "../app-schema";
import {
  analyzeFerroAudio,
  FERRO_SILENT,
  getFerroBeatLevels,
  getFerroBeatsPerLoop,
  resolveFerroAudioLevels,
  sampleFerroEnvelope,
  smoothFerroEnvelope,
} from "./ferro-audio";
import { getFerroPreviewBacking } from "./ferro-canvas";
import { FERRO_SILENT as FERRO_SILENT_LEVELS } from "./ferro-audio";
import { ferroFibonacciDirection, getFerroObjectRect, measureFerroObject } from "./ferro-bounds";
import { FERRO_BASE_SHAPES, getFerroBaseShapeFactor, getFerroBaseShapeMaxFactor } from "./ferro-base-shape";
import { FERRO_RANDOMIZE_ACTION, getFerroRandomValues } from "./ferro-randomize";
import {
  FERRO_FLORA_BACKGROUND,
  FERRO_FLORA_LOOP_ACTION,
  FERRO_LOOP_EXPORT_ACTIONS,
  FERRO_TRANSPARENT_LOOP_ACTION,
  getFerroLoopBitrate,
  getFerroLoopFileName,
  getFerroLoopFrameTimes,
  getFerroLoopRecipe,
} from "./ferro-loop-export";
import { FERRO_EXPORT_MAX_PIXELS, getFerroExportSupersample } from "./ferro-export";
import { canFerroCropToObject, getFerroLoopRectFor } from "./ferro-frame";
import {
  FERRO_DEFAULTS,
  FERRO_QUALITY,
  FERRO_RANGES,
  FERRO_TARGETS as T,
  readFerroColor,
  readFerroParams,
  readFerroPose,
  type FerroParams,
} from "./ferro-params";
import { describeFerroSubject, getFerroSubjectAsset } from "./ferro-media";
import { ferroPipelineRegistration } from "./ferro-pipeline";
import { getFerroSubjectKey, getFerroSubjectSize } from "./ferro-subject";
import {
  FERRO_BACKDROP_ACTIONS,
  FERRO_PRESET_ACTIONS,
  FERRO_SHAPE_PRESET_ACTIONS,
  getFerroBackdropColor,
  getFerroPresetValues,
} from "./ferro-presets";
import { getFerroExtentRadius, getFerroFitDistance } from "./ferro-scene";
import { getFerroLoopClock } from "./ferro-timeline";

type Check = () => void;

function paramsWith(values: Record<string, unknown>): FerroParams {
  return readFerroParams(values);
}

const sliderKeys: Readonly<Record<string, keyof typeof FERRO_RANGES>> = {
  [T.shapeBlend]: "shapeBlend",
  [T.shapeRoundness]: "shapeRoundness",
  [T.size]: "size",
  [T.wobble]: "wobble",
  [T.frequency]: "frequency",
  [T.detail]: "detail",
  [T.morph]: "morph",
  [T.lobes]: "lobes",
  [T.dropletCount]: "dropletCount",
  [T.dropletSize]: "dropletSize",
  [T.dropletSpread]: "dropletSpread",
  [T.spikeAmount]: "spikeAmount",
  [T.spikeCount]: "spikeCount",
  [T.spikeHeight]: "spikeHeight",
  [T.spikeSharpness]: "spikeSharpness",
  [T.spikeSoftness]: "spikeSoftness",
  [T.meltArms]: "meltArms",
  [T.meltArmLength]: "meltArmLength",
  [T.meltBulbs]: "meltBulbs",
  [T.meltDrips]: "meltDrips",
  [T.meltHoles]: "meltHoles",
  [T.meltHoleSize]: "meltHoleSize",
  [T.meltThickness]: "meltThickness",
  [T.meltIrregularity]: "meltIrregularity",
  [T.meltPieces]: "meltPieces",
  [T.meltSeed]: "meltSeed",
  [T.thornStrokes]: "thornStrokes",
  [T.thornLength]: "thornLength",
  [T.thornCurl]: "thornCurl",
  [T.thornThickness]: "thornThickness",
  [T.thornSharpness]: "thornSharpness",
  [T.thornSideThorns]: "thornSideThorns",
  [T.thornDroplets]: "thornDroplets",
  [T.thornWrap]: "thornWrap",
  [T.thornScribble]: "thornScribble",
  [T.wrapHeight]: "wrapHeight",
  [T.wrapRadius]: "wrapRadius",
  [T.wrapTiers]: "wrapTiers",
  [T.wrapTurns]: "wrapTurns",
  [T.wrapBarbs]: "wrapBarbs",
  [T.wrapDrips]: "wrapDrips",
  [T.wrapDroplets]: "wrapDroplets",
  [T.wrapThickness]: "wrapThickness",
  [T.wrapGap]: "wrapGap",
  [T.wrapSeed]: "wrapSeed",
  [T.wrapSubjectSize]: "wrapSubjectSize",
  [T.thornSeed]: "thornSeed",
  [T.spikeCoverage]: "spikeCoverage",
  [T.magnetAngle]: "magnetAngle",
  [T.spikeJitter]: "spikeJitter",
  [T.spikeMotion]: "spikeMotion",
  [T.bpm]: "bpm",
  [T.sensitivity]: "sensitivity",
  [T.smoothing]: "smoothing",
  [T.distance]: "distance",
  [T.fov]: "fov",
  [T.spin]: "spin",
  [T.gloss]: "gloss",
  [T.keyLight]: "keyLight",
  [T.rimLight]: "rimLight",
  [T.grain]: "grain",
};

function sliderCheck(target: string): Check {
  return () => {
    const key = sliderKeys[target];
    const range = FERRO_RANGES[key];
    const atMin = paramsWith({ [target]: range.min }) as unknown as Record<string, number>;
    const atMax = paramsWith({ [target]: range.max }) as unknown as Record<string, number>;
    expect(atMax[key]).not.toBe(atMin[key]);
    const clamped = paramsWith({ [target]: range.max * 10 }) as unknown as Record<string, number>;
    expect(clamped[key]).toBe(atMax[key]);
  };
}

function fakeAudioBuffer(seconds: number, sampleRate: number): AudioBuffer {
  const length = Math.floor(seconds * sampleRate);
  const data = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const kick = t % 0.5 < 0.12 ? Math.sin(2 * Math.PI * 60 * t) * Math.exp(-(t % 0.5) * 20) : 0;
    data[i] = kick + 0.02 * Math.sin(2 * Math.PI * 900 * t);
  }
  return {
    duration: seconds,
    getChannelData: () => data,
    length,
    numberOfChannels: 1,
    sampleRate,
  } as unknown as AudioBuffer;
}

const schemaControls = (appSchema.panels.controls?.sections ?? []).flatMap((section) =>
  Object.values(section.controls),
);
const optionValues = (target: string) =>
  schemaControls
    .filter((control) => control.target === target)
    .flatMap((control) =>
      "options" in control && Array.isArray(control.options)
        ? control.options.map((option: { value: string }) => option.value)
        : [],
    );

const checks: Record<string, Check> = {
  "ferro.mode": () => {
    expect(paramsWith({ [T.mode]: "pool" }).mode).toBe("pool");
    expect(paramsWith({ [T.mode]: "melt" }).mode).toBe("melt");
    expect(paramsWith({ [T.mode]: "thorns" }).mode).toBe("thorns");
    expect(paramsWith({ [T.mode]: "wrap" }).mode).toBe("wrap");
    expect(paramsWith({ [T.mode]: "blob" }).mode).toBe("blob");
    expect(paramsWith({ [T.mode]: "other" }).mode).toBe(FERRO_DEFAULTS.mode);
  },
  "ferro.presets": () => {
    const states = FERRO_PRESET_ACTIONS.map(({ value }) => getFerroPresetValues(value));
    expect(states.every(Boolean)).toBe(true);
    expect(new Set(states.map((state) => JSON.stringify(state))).size).toBe(FERRO_PRESET_ACTIONS.length);
    const commands: unknown[] = [];
    handleFerroPanelAction({
      action: { label: "Half Spikes", value: "preset.half" },
      dispatch: (command: unknown) => commands.push(command),
    } as unknown as Parameters<typeof handleFerroPanelAction>[0]);
    expect(commands).toEqual([
      expect.objectContaining({ type: "controls.apply", values: getFerroPresetValues("preset.half") }),
    ]);
    expect(getFerroPresetValues("preset.half")?.[T.spikeCoverage]).toBe(42);
  },
  "ferro.audio-enabled": () => {
    const on = paramsWith({ [T.audioEnabled]: true, [T.audioSource]: "beat" });
    const off = paramsWith({ [T.audioEnabled]: false });
    const input = { durationSeconds: 4, envelope: null, live: null, progress: 0.02, timeSeconds: 0.08 };
    expect(resolveFerroAudioLevels({ ...input, params: off })).toEqual(FERRO_SILENT);
    expect(resolveFerroAudioLevels({ ...input, params: on }).bass).toBeGreaterThan(0.2);
  },
  "ferro.audio-source": () => {
    expect(optionValues(T.audioSource)).toEqual(["file", "mic", "beat"]);
    const input = {
      durationSeconds: 4,
      envelope: null,
      live: { bass: 0.9, level: 0.5, mids: 0.4 },
      progress: 0.5,
      timeSeconds: 2,
    };
    const mic = resolveFerroAudioLevels({ ...input, params: paramsWith({ [T.audioEnabled]: true, [T.audioSource]: "mic" }) });
    const file = resolveFerroAudioLevels({ ...input, params: paramsWith({ [T.audioEnabled]: true, [T.audioSource]: "file" }) });
    expect(mic.bass).toBeCloseTo(0.9);
    expect(file).toEqual(FERRO_SILENT);
  },
  "ferro.audio-file": () => {
    const envelope = analyzeFerroAudio(fakeAudioBuffer(2, 8_000));
    expect(envelope.bass.length).toBe(120);
    expect(sampleFerroEnvelope(envelope, 0.03).bass).toBeGreaterThan(sampleFerroEnvelope(envelope, 0.35).bass);
    const smoothed = smoothFerroEnvelope(envelope, 0.9);
    expect(smoothFerroEnvelope(envelope, 0.9)).toBe(smoothed);
    const levels = resolveFerroAudioLevels({
      durationSeconds: 4,
      envelope,
      live: null,
      params: paramsWith({ [T.audioEnabled]: true, [T.audioSource]: "file" }),
      progress: 0.01,
      timeSeconds: 0.04,
    });
    expect(levels.bass).toBeGreaterThan(0);
  },
  "ferro.crop-to-object": () => {
    expect(paramsWith({}).cropToObject).toBe(true);
    expect(canFerroCropToObject(paramsWith({ [T.cropToObject]: false }))).toBe(false);
    expect(canFerroCropToObject(paramsWith({ [T.mode]: "melt" }))).toBe(false);
    const full = { height: 1080, width: 1920, x: -960, y: -540 };
    for (const preset of ["preset.calm", "preset.full", "preset.pool", "preset.droplets"]) {
      const params = paramsWith({ ...(getFerroPresetValues(preset) ?? {}) });
      const rect = getFerroObjectRect(params, 0.25, FERRO_SILENT_LEVELS, full);
      // Tight: smaller than the full camera frame, never empty.
      expect(rect.width * rect.height).toBeLessThan(full.width * full.height * 0.8);
      expect(rect.width).toBeGreaterThan(50);
      expect(rect.height).toBeGreaterThan(50);
    }
    // Spikes reach further out than the calm body.
    const calm = getFerroObjectRect(paramsWith({ ...(getFerroPresetValues("preset.calm") ?? {}) }), 0, FERRO_SILENT_LEVELS, full);
    const spiky = getFerroObjectRect(
      paramsWith({ ...(getFerroPresetValues("preset.calm") ?? {}), [T.spikeAmount]: 1, [T.spikeHeight]: 1 }),
      0,
      FERRO_SILENT_LEVELS,
      full,
    );
    expect(spiky.width * spiky.height).toBeGreaterThan(calm.width * calm.height);
  },
  "ferro.auto-rotate": () => {
    expect(paramsWith({ [T.autoRotate]: true }).autoRotate).toBe(true);
    expect(paramsWith({}).autoRotate).toBe(false);
  },
  "ferro.quality": () => {
    expect(optionValues(T.quality)).toEqual(["draft", "balanced", "high"]);
    expect(getFerroPreviewBacking(1920, 1080, 2, FERRO_QUALITY.balanced.pixelScale)).toEqual({
      height: 1620,
      width: 2880,
    });
    expect(paramsWith({ [T.quality]: "high" }).quality).toBe("high");
  },
  "ferro.color": () => {
    expect(paramsWith({ [T.fluidColor]: { hex: "#1ed760" } }).fluidColor).toBe("#1ED760");
    expect(readFerroColor("nope", "#0A0A0C")).toBe("#0A0A0C");
  },
  "ferro.rim-color": () => {
    expect(paramsWith({ [T.rimColor]: "#FF0000" }).rimColor).toBe("#FF0000");
  },
  "ferro.wrap-subject": () => {
    const base = {
      assetKind: "image",
      fileName: "cut-out.png",
      id: "m1",
      layerId: "l1",
      lifecycle: "ready",
      mimeType: "image/png",
      resourceRef: "res-1",
      sourceTarget: T.wrapSubject,
    };
    const asset = getFerroSubjectAsset([base as never]);
    expect(describeFerroSubject(asset)).toBe("cut-out.png:r0");
    const turned = getFerroSubjectAsset([{ ...base, transform: { flipHorizontal: true, rotationDeg: 90 } } as never]);
    expect(describeFerroSubject(turned)).toBe("cut-out.png:r90:h");
    expect(asset && turned && getFerroSubjectKey(asset) !== getFerroSubjectKey(turned)).toBe(true);
    expect(getFerroSubjectSize(400, 1000, 90)).toEqual({ height: 400, width: 1000 });
    expect(getFerroSubjectSize(4000, 1000, 0).width).toBe(2048);
    expect(getFerroSubjectAsset([{ ...base, sourceTarget: T.audioFile } as never])).toBeNull();
    expect(describeFerroSubject(null)).toBe("none");
  },
  "ferro.wrap-layer": () => {
    expect(optionValues(T.wrapLayer)).toEqual(["all", "front", "back"]);
    expect(paramsWith({ [T.wrapLayer]: "front" }).wrapLayer).toBe("front");
    expect(paramsWith({ [T.wrapLayer]: "nope" }).wrapLayer).toBe("all");
  },
  "ferro.randomize": () => {
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const rolls = Array.from({ length: 40 }, () => getFerroRandomValues(rng));
    // Every roll stays inside the slider ranges and reads back unchanged.
    for (const roll of rolls) {
      const params = paramsWith(roll);
      expect(params.mode).toBe("blob");
      expect(params.wobble).toBe(roll[T.wobble]);
      expect(params.spikeCount).toBe(roll[T.spikeCount]);
      expect(params.pose.position).toEqual(roll[T.pose] && (roll[T.pose] as { position: number[] }).position);
      expect(roll[T.fluidColor]).toBeUndefined();
      expect(roll[T.background]).toBeUndefined();
    }
    expect(new Set(rolls.map((roll) => roll[T.baseShape])).size).toBeGreaterThan(3);
    expect(new Set(rolls.map((roll) => JSON.stringify(roll))).size).toBe(rolls.length);
    const commands: unknown[] = [];
    handleFerroPanelAction({
      action: { ...FERRO_RANDOMIZE_ACTION },
      dispatch: (command: unknown) => commands.push(command),
    } as unknown as Parameters<typeof handleFerroPanelAction>[0]);
    expect(commands).toEqual([expect.objectContaining({ label: "Randomize", type: "controls.apply" })]);
  },
  "ferro.base-shape": () => {
    expect(optionValues(T.baseShape)).toEqual(["sphere", "cube", "pyramid", "diamond", "pill", "star"]);
    expect(paramsWith({}).baseShape).toBe("sphere");
    expect(paramsWith({ [T.baseShape]: "nope" }).baseShape).toBe("sphere");
    const up: [number, number, number] = [0, 1, 0];
    const corner: [number, number, number] = [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)];
    expect(getFerroBaseShapeFactor(up, "sphere", 1, 0.35)).toBe(1);
    // Cube corners stick out further than face centres; blend 0 is the sphere.
    expect(getFerroBaseShapeFactor(corner, "cube", 1, 0)).toBeGreaterThan(getFerroBaseShapeFactor(up, "cube", 1, 0) * 1.5);
    expect(getFerroBaseShapeFactor(corner, "cube", 0, 0)).toBe(1);
    // Roundness pulls the corners in.
    expect(getFerroBaseShapeFactor(corner, "cube", 1, 1)).toBeLessThan(getFerroBaseShapeFactor(corner, "cube", 1, 0));
    for (const { value } of FERRO_BASE_SHAPES) {
      const shaped = paramsWith({ [T.baseShape]: value, [T.shapeRoundness]: 0 });
      expect(getFerroExtentRadius(shaped)).toBeGreaterThanOrEqual(getFerroExtentRadius(paramsWith({})) * 0.99);
      expect(getFerroBaseShapeMaxFactor(value, 1, 0)).toBeGreaterThanOrEqual(getFerroBaseShapeFactor(up, value, 1, 0));
    }
  },
  "ferro.backdrop": () => {
    expect(FERRO_BACKDROP_ACTIONS.map(({ value }) => getFerroBackdropColor(value))).toEqual([
      "#D7FB41",
      "#3772FF",
      "#F037A4",
      "#C5FFFD",
      "#FF4401",
      "#ADBDFF",
      "#01161E",
      "#FFFFFF",
    ]);
  },
  "ferro.loop-exports": () => {
    // One seamless loop: 4 s = 120 frames from 0 to 119/30, the end frame (= frame 0) left out.
    const times = getFerroLoopFrameTimes(4);
    expect(times).toHaveLength(120);
    expect(times[0]).toBe(0);
    expect(times.at(-1)).toBeCloseTo(119 / 30, 9);
    expect(getFerroLoopFrameTimes(4.05)).toHaveLength(122);
    expect(getFerroLoopFrameTimes(0)).toEqual([]);
    const transparent = getFerroLoopRecipe(FERRO_TRANSPARENT_LOOP_ACTION.value)!;
    expect(transparent).toMatchObject({ background: null, codec: "vp9", container: "webm", resolution: null });
    const flora = getFerroLoopRecipe(FERRO_FLORA_LOOP_ACTION.value)!;
    expect(flora).toMatchObject({ background: "#D7FB41", codec: "avc", container: "mp4", resolution: "4k" });
    expect(FERRO_FLORA_BACKGROUND).toBe(getFerroBackdropColor("backdrop.lime-yellow"));
    expect(getFerroLoopRecipe("preset.calm")).toBeNull();
    expect(getFerroLoopBitrate(16, 16, transparent)).toBe(2_500_000);
    expect(getFerroLoopBitrate(3840, 2160, transparent)).toBe(16_000_000);
    expect(getFerroLoopBitrate(7680, 4320, flora)).toBe(24_000_000);
    const date = new Date(2026, 10, 18, 9, 5, 7);
    expect(getFerroLoopFileName(transparent, date)).toBe("ferrofluid-transparent-20261118-090507.webm");
    expect(getFerroLoopFileName(flora, date)).toBe("ferrofluid-flora-4k-20261118-090507.mp4");
    // Both live in the sticky footer (panelActions) as outline buttons, so Export MP4 stays primary.
    const control = schemaControls.find((item) => item.target === T.loopExports) as
      | { actions?: { value: string; variant?: string }[]; type: string }
      | undefined;
    expect(control?.type).toBe("panelActions");
    // The runtime merges every footer action into one control: loop downloads first, then Export PNG/MP4.
    expect(control?.actions?.map(({ value }) => value)).toEqual([
      ...FERRO_LOOP_EXPORT_ACTIONS.map(({ value }) => value),
      "export.png",
      "export.video",
    ]);
    expect(control?.actions?.slice(0, 2).every(({ variant }) => variant === "outline")).toBe(true);
  },
  "stage.orbit": () => {
    expect(readFerroPose({ position: [1, 2, 3], up: [0, 1, 0] }).position).toEqual([1, 2, 3]);
    expect(readFerroPose({ position: [0, 0, 0], up: [0, 1, 0] }).position).toEqual([0, 0, 5]);
    const spiky = paramsWith({ [T.spikeAmount]: 1, [T.spikeHeight]: 0.9 });
    expect(getFerroExtentRadius(spiky)).toBeGreaterThan(getFerroExtentRadius(paramsWith({})));
    expect(getFerroFitDistance(1, Math.PI / 12)).toBeGreaterThan(4);
  },
  "output.background-inclusion": () => {
    expect(schemaControls.filter((control) => control.target === T.includeBackground)).toHaveLength(1);
  },
  "output.background-color": () => {
    expect(readFerroColor("#f4f4f2", "#000000")).toBe("#F4F4F2");
  },
  "output.image-format": () => {
    expect(optionValues("export.image.format")).toEqual(expect.arrayContaining(["png", "jpg"]));
  },
  "output.image-resolution": () => {
    expect(optionValues("export.image.resolution")).toEqual(expect.arrayContaining(["2k", "4k", "8k"]));
  },
  "output.image-export": () => {
    expect(getFerroExportSupersample(2048, 1152, 16384)).toBe(2);
    expect(getFerroExportSupersample(8192, 4608, 16384)).toBe(1);
    // A cropped 4K portrait stays inside the drawing-buffer budget.
    const ss = getFerroExportSupersample(3400, 4096, 16384);
    expect(3400 * ss * 4096 * ss).toBeLessThanOrEqual(FERRO_EXPORT_MAX_PIXELS + 1);
  },
  "output.video-format": () => {
    expect(optionValues("export.video.format")).toEqual(expect.arrayContaining(["mp4", "webm"]));
  },
  "output.video-resolution": () => {
    expect(optionValues("export.video.resolution")).toEqual(expect.arrayContaining(["current", "4k"]));
  },
  "output.video-export": () => {
    expect(getFerroBeatsPerLoop(4, 120)).toBe(8);
    expect(getFerroBeatLevels(0, 4, 120)).toEqual(getFerroBeatLevels(1, 4, 120));
  },
  "stage.timeline": () => {
    expect(getFerroLoopClock(4, 4).progress).toBe(0);
    expect(getFerroLoopClock(1, 4).progress).toBe(0.25);
    expect(getFerroLoopClock(3, 6).progress).toBe(0.5);
  },
  "stage.viewport": () => {
    const drag = ferroPipelineRegistration.interactionInvalidation.find(
      (entry) => entry.interaction === "viewport-drag",
    );
    expect(drag?.invalidates).toEqual([]);
  },
  "stage.viewport-zoom": () => {
    const zoom = ferroPipelineRegistration.interactionInvalidation.find(
      (entry) => entry.interaction === "viewport-zoom",
    );
    expect(zoom?.invalidates).toEqual([]);
  },
  "stage.infinity-mode": () => {
    expect(getFerroSceneRect(1920, 1080)).toEqual({ height: 1080, width: 1920, x: -960, y: -540 });
  },
  "output.infinity-export": () => {
    expect(getFerroSceneRect(1080, 1350)).toEqual({ height: 1350, width: 1080, x: -540, y: -675 });
  },
  "output.infinity-video-export": () => {
    const rect = getFerroSceneRect(1280, 720);
    expect(rect.x + rect.width / 2).toBe(0);
  },
};

for (const target of Object.keys(sliderKeys)) checks[`ferro.${target}`] = sliderCheck(target);

describe("ferrofluid product behaviour", () => {
  for (const row of appAcceptance) {
    if (row.id === "persistence.reload") continue;
    it(row.automatedTestName, () => {
      const check = checks[row.id];
      if (!check) throw new Error(`No product check for acceptance row ${row.id}.`);
      check();
    });
  }
});

describe("loop export actions", () => {
  it("routes to the alpha export and reports a readable error instead of throwing", async () => {
    const feedback: unknown[] = [];
    const result = handleFerroPanelAction({
      action: { ...FERRO_TRANSPARENT_LOOP_ACTION },
      dispatch: () => undefined,
      reportFeedback: (item: unknown) => feedback.push(item),
      reportProgress: () => undefined,
      rendererPipeline: null,
      state: { canvas: { size: { height: 1080, width: 1080 } }, timeline: { durationSeconds: 0 }, values: {} },
    } as unknown as Parameters<typeof handleFerroPanelAction>[0]);
    await result;
    expect(feedback).toEqual([expect.objectContaining({ code: "loop-export-failed" })]);
  });
});

describe("tight crop on base shapes", () => {
  const dense = Array.from({ length: 40_000 }, (_, i) => ferroFibonacciDirection(i, 40_000));
  const full = { height: 2304, width: 4096, x: -2048, y: -1152 };
  const rolls = (() => {
    let seed = 11;
    const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    return Array.from({ length: 24 }, () => getFerroRandomValues(rng));
  })();
  const sharp = FERRO_BASE_SHAPES.map(({ value }) => ({
    ...getFerroPresetValues("preset.calm"),
    [T.baseShape]: value,
    [T.shapeRoundness]: 0,
    [T.lobes]: 0,
    [T.wobble]: 0.05,
    [T.pose]: { position: [3, 2.2, 3.3], up: [0, 1, 0] },
  }));
  const cases = [...sharp, ...rolls];

  function overshoot(values: Record<string, unknown>, refine: boolean): number {
    const params = paramsWith(values);
    const truth = measureFerroObject(params, 0.3, FERRO_SILENT_LEVELS, full, { directions: dense, refine: false });
    const crop = measureFerroObject(params, 0.3, FERRO_SILENT_LEVELS, full, { refine });
    if (!truth || !crop) throw new Error("no bounds");
    const size = Math.max(truth.maxX - truth.minX, truth.maxY - truth.minY);
    return Math.max(crop.minX - truth.minX, truth.maxX - crop.maxX, crop.minY - truth.minY, truth.maxY - crop.maxY) / size;
  }

  it("reaches the dense outline on sharp corners, tips and random rolls", () => {
    // Without refinement the lattice misses corners by more than the 4% margin.
    expect(Math.max(...sharp.map((values) => overshoot(values, false)))).toBeGreaterThan(0.04);
    for (const values of cases) expect(overshoot(values, true)).toBeLessThan(0.004);
  });
});

describe("crop while playing", () => {
  it("covers every frame of the loop, droplets included", () => {
    const full = { height: 2304, width: 4096, x: -2048, y: -1152 };
    let seed = 5;
    const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const rolls = Array.from({ length: 6 }, () => ({ ...getFerroRandomValues(rng), [T.dropletCount]: 5, [T.dropletSpread]: 2.4 }));
    for (const values of rolls) {
      const params = paramsWith(values);
      const loop = getFerroLoopRectFor(() => params, () => FERRO_SILENT_LEVELS, 4, full);
      const frozen = getFerroObjectRect(params, 0, FERRO_SILENT_LEVELS, full);
      let escapesFrozen = false;
      for (let i = 0; i < 120; i += 1) {
        const at = getFerroObjectRect(params, i / 120, FERRO_SILENT_LEVELS, full);
        // Every per-frame crop (which already carries its own 4% margin) sits
        // inside the loop crop, up to one grid cell of rounding.
        const grid = 26;
        expect(at.x).toBeGreaterThanOrEqual(loop.x - grid);
        expect(at.y).toBeGreaterThanOrEqual(loop.y - grid);
        expect(at.x + at.width).toBeLessThanOrEqual(loop.x + loop.width + grid);
        expect(at.y + at.height).toBeLessThanOrEqual(loop.y + loop.height + grid);
        if (at.x < frozen.x || at.y < frozen.y || at.x + at.width > frozen.x + frozen.width || at.y + at.height > frozen.y + frozen.height) {
          escapesFrozen = true;
        }
      }
      // The old behaviour (crop frozen at the start frame) loses the droplets.
      expect(escapesFrozen).toBe(true);
    }
  });
});

describe("hidden finish and shape presets", () => {
  it("keeps Ferrofluid as the finish and the shape presets in code", () => {
    expect(paramsWith({}).finish).toBe("ferrofluid");
    expect(paramsWith({ [T.finish]: "chrome" }).finish).toBe("chrome");
    const states = FERRO_SHAPE_PRESET_ACTIONS.map(({ value }) => getFerroPresetValues(value));
    expect(states.map((state) => state?.[T.mode])).toEqual(["melt", "melt", "melt", "thorns", "thorns", "thorns", "wrap"]);
    expect(getFerroPresetValues("preset.wrapFerro")?.[T.finish]).toBeUndefined();
  });
});
