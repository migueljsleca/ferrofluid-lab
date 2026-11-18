import {
  evaluateToolcraftTimelineValues,
  type ToolcraftProductExportFrameContext,
  type ToolcraftProductExportRenderer,
} from "@/toolcraft/runtime";

import {
  getFerroLastLiveLevels,
  getReadyFerroEnvelope,
  resolveFerroAudioLevels,
} from "./ferro-audio";
import type { FerroViewWindow } from "./ferro-bounds";
import { getFerroAudioAsset, getFerroSubjectAsset } from "./ferro-media";
import { getFerroProductFrame } from "./ferro-frame";
import { getReadyFerroSubject } from "./ferro-subject";
import { readFerroParams } from "./ferro-params";
import { ferroExportRenderPass, ferroExportScenePass } from "./ferro-pipeline";
import { FerroScene } from "./ferro-scene";
import { getFerroLoopClock } from "./ferro-timeline";

/**
 * Largest WebGL drawing buffer the export asks for. Browsers silently clamp a
 * larger buffer (observed ~33 MP in Chrome) while the renderer keeps the
 * requested viewport, which shifts and scales the image.
 */
export const FERRO_EXPORT_MAX_PIXELS = 30_000_000;

/** Supersample exports up to 2x (antialiasing without MSAA memory) within the edge and area budget. */
export function getFerroExportSupersample(
  pixelWidth: number,
  pixelHeight: number,
  maxRenderbuffer: number,
): number {
  const longEdge = Math.max(pixelWidth, pixelHeight, 1);
  const byEdge = Math.min(8192, maxRenderbuffer) / longEdge;
  const byArea = Math.sqrt(FERRO_EXPORT_MAX_PIXELS / Math.max(1, pixelWidth * pixelHeight));
  const factor = Math.min(2, byEdge, byArea);
  return factor >= 1 ? factor : 1;
}

type FerroFrameRenderOptions = ToolcraftProductExportFrameContext & {
  /** Camera window to draw (null = the full camera frame). Defaults to the product crop. */
  view?: FerroViewWindow | null;
};

/**
 * Draws one ferrofluid frame onto a 2D context with a transparent clear, so
 * the caller decides the background. Shared by the PNG/video export renderer
 * and the transparent WebM loop.
 */
export async function renderFerroExportFrame({
  context,
  frame,
  pixelRatio,
  rendererPipeline,
  signal,
  state,
  timeSeconds,
  view,
}: FerroFrameRenderOptions): Promise<void> {
  signal.throwIfAborted();
  if (!rendererPipeline) {
    throw new Error("Ferrofluid export requires its registered renderer pipeline.");
  }
  const values = evaluateToolcraftTimelineValues(state, timeSeconds);
  const params = readFerroParams(values);
  const clock = getFerroLoopClock(timeSeconds, state.timeline.durationSeconds);
  const asset = getFerroAudioAsset(state.mediaAssets);
  const audio = resolveFerroAudioLevels({
    durationSeconds: clock.durationSeconds,
    envelope: getReadyFerroEnvelope(asset?.resourceRef ?? null),
    live: getFerroLastLiveLevels(),
    params,
    progress: clock.progress,
    timeSeconds: clock.timeSeconds,
  });
  const pixelWidth = Math.max(1, Math.round(frame.width * pixelRatio));
  const pixelHeight = Math.max(1, Math.round(frame.height * pixelRatio));

  await rendererPipeline.runPass(ferroExportRenderPass, undefined, async () => {
    const scene = await rendererPipeline.runPass(
      ferroExportScenePass,
      { "renderer.export-scene": "ferrofluid-export" },
      (passContext) =>
        passContext.getOrCreateResource(
          ["ferrofluid-export"],
          () =>
            new FerroScene({
              antialias: false,
              canvas: new OffscreenCanvas(1, 1),
            }),
          (owned) => owned.dispose(),
        ),
    );
    signal.throwIfAborted();
    const maxRenderbuffer = scene.maxTextureSize;
    const supersample = getFerroExportSupersample(pixelWidth, pixelHeight, maxRenderbuffer);
    scene.setSubject(getReadyFerroSubject(getFerroSubjectAsset(state.mediaAssets)));
    scene.update(params, { audio, progress: clock.progress });
    // Same window of the full camera frame as the product rect the runtime
    // resolved for this state (tight object crop or full frame).
    const window = view === undefined ? getFerroProductFrame(state, timeSeconds).view : view;
    scene.render(pixelWidth * supersample, pixelHeight * supersample, window);
    context.save();
    try {
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(scene.canvas, frame.x, frame.y, frame.width, frame.height);
    } finally {
      context.restore();
    }
  });
}

export const ferroExportRenderer: ToolcraftProductExportRenderer = {
  baseFileName: "ferrofluid",
  renderFrame: (options) => renderFerroExportFrame(options),
};
