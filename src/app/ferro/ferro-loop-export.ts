import {
  getToolcraftVideoExportSize,
  toolcraftVideoExportResolutionTarget,
  validateToolcraftArtifactSize,
} from "@/toolcraft/runtime";
import type { ToolcraftPanelActionContext } from "@/toolcraft/runtime/react";

import { renderFerroExportFrame } from "./ferro-export";

/**
 * Fixed-recipe loop downloads in the sticky footer, next to Export PNG/MP4.
 *
 * The runtime video export always paints the current Background and follows
 * the Video Export settings. These product actions render the same frames with
 * the same export renderer but with a fixed recipe:
 * - Transparent WebM: VP9 with an alpha channel, no background.
 * - MP4 for Flora: H.264 MP4 at 4K on Lime Yellow, whatever the panel says.
 *
 * Framing and frame times match Export Video: the full artboard, 30 fps over
 * [0, duration) so the loop seam has no duplicate frame.
 */
export const FERRO_TRANSPARENT_LOOP_ACTION = {
  label: "Transparent WebM",
  value: "loop.transparent-webm",
  variant: "outline",
} as const;

export const FERRO_FLORA_LOOP_ACTION = {
  label: "MP4 for Flora",
  value: "loop.flora-mp4",
  variant: "outline",
} as const;

export const FERRO_LOOP_EXPORT_ACTIONS = [FERRO_TRANSPARENT_LOOP_ACTION, FERRO_FLORA_LOOP_ACTION] as const;

/** Flux V2 Lime Yellow, the Flora backdrop. */
export const FERRO_FLORA_BACKGROUND = "#D7FB41";

export const FERRO_LOOP_FPS = 30;
const MAX_BYTES = 96 * 1024 * 1024;

export type FerroLoopRecipe = Readonly<{
  /** null keeps the frame transparent. */
  background: string | null;
  codec: "avc" | "vp9";
  container: "mp4" | "webm";
  fileStem: string;
  maxBitrate: number;
  /** null follows the Video Export resolution setting. */
  resolution: "4k" | "current" | null;
}>;

export const FERRO_LOOP_RECIPES: Readonly<Record<string, FerroLoopRecipe>> = {
  [FERRO_TRANSPARENT_LOOP_ACTION.value]: {
    background: null,
    codec: "vp9",
    container: "webm",
    fileStem: "ferrofluid-transparent",
    maxBitrate: 16_000_000,
    resolution: null,
  },
  [FERRO_FLORA_LOOP_ACTION.value]: {
    background: FERRO_FLORA_BACKGROUND,
    codec: "avc",
    container: "mp4",
    fileStem: "ferrofluid-flora-4k",
    maxBitrate: 24_000_000,
    resolution: "4k",
  },
};

export function getFerroLoopRecipe(actionValue: string): FerroLoopRecipe | null {
  return FERRO_LOOP_RECIPES[actionValue] ?? null;
}

/** Frame start times for one seamless loop (end excluded). */
export function getFerroLoopFrameTimes(durationSeconds: number): number[] {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return [];
  const raw = durationSeconds * FERRO_LOOP_FPS;
  const count = Math.abs(raw - Math.round(raw)) <= 1e-9 ? Math.round(raw) : Math.ceil(raw);
  return Array.from({ length: count }, (_, index) => index / FERRO_LOOP_FPS);
}

export function getFerroLoopBitrate(width: number, height: number, recipe: FerroLoopRecipe): number {
  return Math.max(2_500_000, Math.min(recipe.maxBitrate, Math.round(width * height * FERRO_LOOP_FPS * 0.07)));
}

export function getFerroLoopFileName(recipe: FerroLoopRecipe, date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${recipe.fileStem}-${stamp}.${recipe.container}`;
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

let running = false;

export async function exportFerroLoop(
  context: Pick<ToolcraftPanelActionContext, "rendererPipeline" | "reportFeedback" | "reportProgress" | "state">,
  recipe: FerroLoopRecipe,
): Promise<void> {
  const { rendererPipeline, reportFeedback, reportProgress, state } = context;
  if (running) {
    reportFeedback({ code: "export-busy", message: "A loop export is already running." });
    return;
  }
  running = true;
  const controller = new AbortController();
  const signal = controller.signal;
  try {
    const times = getFerroLoopFrameTimes(state.timeline.durationSeconds);
    if (times.length === 0) throw new Error("The timeline needs a positive duration.");
    const frame = { height: state.canvas.size.height, width: state.canvas.size.width, x: 0, y: 0 };
    const resolution =
      recipe.resolution ?? (state.values[toolcraftVideoExportResolutionTarget] === "4k" ? "4k" : "current");
    const size = getToolcraftVideoExportSize({ frame, resolution, state });
    const valid = validateToolcraftArtifactSize(size);
    if (!valid.ok) throw new Error(valid.message);

    const mediabunny = await import("mediabunny");
    const bitrate = getFerroLoopBitrate(size.width, size.height, recipe);
    const alpha = recipe.background === null ? "keep" : "discard";
    const supported = await mediabunny.canEncodeVideo(recipe.codec, {
      alpha,
      bitrate,
      height: size.height,
      width: size.width,
    });
    if (!supported) {
      throw new Error(
        recipe.background === null
          ? "This browser can't encode transparent video. Use Chrome or Edge."
          : `This browser can't encode ${size.width}x${size.height} MP4. Use Chrome or Edge.`,
      );
    }

    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context2d = canvas.getContext("2d", { alpha: recipe.background === null });
    if (!context2d) throw new Error("Couldn't create the export canvas.");

    const target = new mediabunny.BufferTarget();
    const format = recipe.container === "mp4" ? new mediabunny.Mp4OutputFormat() : new mediabunny.WebMOutputFormat();
    const output = new mediabunny.Output({ format, target });
    const source = new mediabunny.CanvasSource(canvas, { alpha, bitrate, codec: recipe.codec, keyFrameInterval: 2 });
    output.addVideoTrack(source, { frameRate: FERRO_LOOP_FPS });
    await output.start();
    try {
      for (const [index, timeSeconds] of times.entries()) {
        context2d.setTransform(1, 0, 0, 1, 0, 0);
        if (recipe.background === null) {
          context2d.clearRect(0, 0, canvas.width, canvas.height);
        } else {
          context2d.fillStyle = recipe.background;
          context2d.fillRect(0, 0, canvas.width, canvas.height);
        }
        context2d.setTransform(size.pixelRatio, 0, 0, size.pixelRatio, 0, 0);
        await renderFerroExportFrame({
          context: context2d,
          frame,
          pixelRatio: size.pixelRatio,
          rendererPipeline: rendererPipeline ?? null,
          signal,
          state,
          timelineProgress: timeSeconds / state.timeline.durationSeconds,
          timeSeconds,
          // Full camera frame on the artboard, like Export Video.
          view: null,
        });
        const end = Math.min(state.timeline.durationSeconds, (index + 1) / FERRO_LOOP_FPS);
        await source.add(timeSeconds, end - timeSeconds, { keyFrame: index % 60 === 0 });
        reportProgress(((index + 1) / times.length) * 0.95);
        await yieldToBrowser();
      }
      source.close();
      await output.finalize();
    } catch (error) {
      await output.cancel().catch(() => undefined);
      throw error;
    }
    if (!target.buffer || target.buffer.byteLength === 0) throw new Error("The encoder produced no video.");
    if (target.buffer.byteLength > MAX_BYTES) throw new Error("The video is over 96 MB. Use a shorter loop.");
    reportProgress(1);
    downloadBlob(
      new Blob([target.buffer], { type: recipe.container === "mp4" ? "video/mp4" : "video/webm" }),
      getFerroLoopFileName(recipe),
    );
  } catch (error) {
    controller.abort();
    reportFeedback({
      code: "loop-export-failed",
      message: error instanceof Error ? error.message : "Loop export failed.",
    });
  } finally {
    running = false;
  }
}
