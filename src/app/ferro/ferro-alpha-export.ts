import {
  getToolcraftVideoExportSize,
  toolcraftVideoExportResolutionTarget,
  validateToolcraftArtifactSize,
} from "@/toolcraft/runtime";
import type { ToolcraftPanelActionContext } from "@/toolcraft/runtime/react";

import { renderFerroExportFrame } from "./ferro-export";

/**
 * Transparent loop: the timeline loop as a VP9 WebM with an alpha channel.
 *
 * The runtime video export always paints the Background colour (MP4 has no
 * alpha), so this product action renders the same frames with the same
 * export renderer onto a transparent canvas and encodes them with alpha.
 * Framing, frame times and resolution match Export Video: the full artboard,
 * 30 fps over [0, duration) so the loop seam has no duplicate frame, and the
 * Video Export resolution setting (Current or 4K).
 */
export const FERRO_TRANSPARENT_LOOP_ACTION = {
  label: "Export transparent WebM",
  value: "loop.transparent-webm",
} as const;

export const FERRO_ALPHA_FPS = 30;
const MAX_BYTES = 96 * 1024 * 1024;

/** Frame start times for one seamless loop (end excluded). */
export function getFerroLoopFrameTimes(durationSeconds: number): number[] {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return [];
  const raw = durationSeconds * FERRO_ALPHA_FPS;
  const count = Math.abs(raw - Math.round(raw)) <= 1e-9 ? Math.round(raw) : Math.ceil(raw);
  return Array.from({ length: count }, (_, index) => index / FERRO_ALPHA_FPS);
}

/** Alpha travels as a second VP9 stream, so allow a bit more than opaque video. */
export function getFerroAlphaBitrate(width: number, height: number): number {
  return Math.max(2_500_000, Math.min(16_000_000, Math.round(width * height * FERRO_ALPHA_FPS * 0.07)));
}

export function getFerroTransparentFileName(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `ferrofluid-transparent-${stamp}.webm`;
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

export async function exportFerroTransparentLoop(
  context: Pick<ToolcraftPanelActionContext, "rendererPipeline" | "reportFeedback" | "reportProgress" | "state">,
): Promise<void> {
  const { rendererPipeline, reportFeedback, reportProgress, state } = context;
  if (running) {
    reportFeedback({ code: "export-busy", message: "A transparent export is already running." });
    return;
  }
  running = true;
  const controller = new AbortController();
  const signal = controller.signal;
  try {
    const times = getFerroLoopFrameTimes(state.timeline.durationSeconds);
    if (times.length === 0) throw new Error("The timeline needs a positive duration.");
    const frame = { height: state.canvas.size.height, width: state.canvas.size.width, x: 0, y: 0 };
    const resolution = state.values[toolcraftVideoExportResolutionTarget] === "4k" ? "4k" : "current";
    const size = getToolcraftVideoExportSize({ frame, resolution, state });
    const valid = validateToolcraftArtifactSize(size);
    if (!valid.ok) throw new Error(valid.message);

    const mediabunny = await import("mediabunny");
    const bitrate = getFerroAlphaBitrate(size.width, size.height);
    const supported = await mediabunny.canEncodeVideo("vp9", {
      alpha: "keep",
      bitrate,
      height: size.height,
      width: size.width,
    });
    if (!supported) {
      throw new Error("This browser can't encode transparent video. Use Chrome or Edge.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context2d = canvas.getContext("2d", { alpha: true });
    if (!context2d) throw new Error("Couldn't create the export canvas.");

    const target = new mediabunny.BufferTarget();
    const output = new mediabunny.Output({ format: new mediabunny.WebMOutputFormat(), target });
    const source = new mediabunny.CanvasSource(canvas, {
      alpha: "keep",
      bitrate,
      codec: "vp9",
      keyFrameInterval: 2,
    });
    output.addVideoTrack(source, { frameRate: FERRO_ALPHA_FPS });
    await output.start();
    try {
      for (const [index, timeSeconds] of times.entries()) {
        context2d.setTransform(1, 0, 0, 1, 0, 0);
        context2d.clearRect(0, 0, canvas.width, canvas.height);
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
        const end = Math.min(state.timeline.durationSeconds, (index + 1) / FERRO_ALPHA_FPS);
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
    if (target.buffer.byteLength > MAX_BYTES) throw new Error("The transparent video is over 96 MB. Use Current resolution or a shorter loop.");
    reportProgress(1);
    downloadBlob(new Blob([target.buffer], { type: "video/webm" }), getFerroTransparentFileName());
  } catch (error) {
    controller.abort();
    reportFeedback({
      code: "transparent-export-failed",
      message: error instanceof Error ? error.message : "Transparent export failed.",
    });
  } finally {
    running = false;
  }
}
