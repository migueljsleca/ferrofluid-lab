import {
  evaluateToolcraftTimelineValues,
  type ToolcraftProductExportRenderer,
} from "@/toolcraft/runtime";

import {
  getFerroLastLiveLevels,
  getReadyFerroEnvelope,
  resolveFerroAudioLevels,
} from "./ferro-audio";
import { getFerroAudioAsset, getFerroSubjectAsset } from "./ferro-media";
import { getReadyFerroSubject } from "./ferro-subject";
import { readFerroParams } from "./ferro-params";
import { ferroExportRenderPass, ferroExportScenePass } from "./ferro-pipeline";
import { FerroScene } from "./ferro-scene";
import { getFerroLoopClock } from "./ferro-timeline";

/** Supersample small exports 2x (antialiasing without MSAA memory at 8K). */
export function getFerroExportSupersample(
  pixelWidth: number,
  pixelHeight: number,
  maxRenderbuffer: number,
): number {
  const longEdge = Math.max(pixelWidth, pixelHeight);
  return longEdge * 2 <= Math.min(8192, maxRenderbuffer) ? 2 : 1;
}

export const ferroExportRenderer: ToolcraftProductExportRenderer = {
  baseFileName: "ferrofluid",
  async renderFrame({ context, frame, pixelRatio, rendererPipeline, signal, state, timeSeconds }) {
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
      scene.render(pixelWidth * supersample, pixelHeight * supersample);
      context.save();
      try {
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(scene.canvas, frame.x, frame.y, frame.width, frame.height);
      } finally {
        context.restore();
      }
    });
  },
};
