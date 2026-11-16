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
import { getFerroObjectRect, getFerroViewWindow, type FerroViewWindow } from "./ferro-bounds";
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
  const clock = getFerroLoopClock(timeSeconds, state.timeline.durationSeconds);
  const rect = getFerroObjectRect(params, clock.progress, getFerroFrameAudio(state, params, timeSeconds), full);
  return { full, rect, view: getFerroViewWindow(full, rect) };
}
