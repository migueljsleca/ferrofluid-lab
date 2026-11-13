import {
  getToolcraftTimelineLoopProgress,
  getToolcraftTimelineLoopTime,
} from "@/toolcraft/runtime";

/**
 * Default loop: 4 seconds = 8 beats at the default 120 BPM beat pulse, long
 * enough for one slow morph cycle and short enough for social motion loops.
 */
export const FERRO_LOOP_SECONDS = 4;

export type FerroLoopClock = Readonly<{
  durationSeconds: number;
  progress: number;
  timeSeconds: number;
}>;

/** Shared loop phase for preview and export (seamless, forward-only). */
export function getFerroLoopClock(
  currentTimeSeconds: number,
  durationSeconds: number,
): FerroLoopClock {
  const timeline = { currentTimeSeconds, durationSeconds };
  return {
    durationSeconds,
    progress: getToolcraftTimelineLoopProgress(timeline),
    timeSeconds: getToolcraftTimelineLoopTime(timeline),
  };
}
