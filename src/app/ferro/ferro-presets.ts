import { FERRO_DEFAULTS, FERRO_DEFAULT_POSE, FERRO_TARGETS as T } from "./ferro-params";

/**
 * Presets are one undoable `controls.apply` batch over shape, spikes and camera.
 * They intentionally leave audio, material and background untouched so a look
 * survives switching between calm and reactive states.
 */
export type FerroPresetId =
  | "calm"
  | "droplets"
  | "half"
  | "full"
  | "pool"
  | "melt"
  | "meltScatter"
  | "drip"
  | "thorns"
  | "thornSwirl"
  | "thornScribble"
  | "wrapFerro";

export const FERRO_PRESET_ACTIONS = [
  { label: "Calm Blob", value: "preset.calm" },
  { label: "Droplets", value: "preset.droplets" },
  { label: "Half Spikes", value: "preset.half" },
  { label: "Full Spikes", value: "preset.full" },
  { label: "Spiky Pool", value: "preset.pool" },
] as const;

/** Shape families from the user's references 11 (melt) and 12 (thorns). */
export const FERRO_SHAPE_PRESET_ACTIONS = [
  { label: "Melt Piece", value: "preset.melt" },
  { label: "Melt Scatter", value: "preset.meltScatter" },
  { label: "Drip", value: "preset.drip" },
  { label: "Thorn Burst", value: "preset.thorns" },
  { label: "Thorn Swirl", value: "preset.thornSwirl" },
  { label: "Thorn Scribble", value: "preset.thornScribble" },
  { label: "Wrap", value: "preset.wrapFerro" },
] as const;

const shared = {
  [T.size]: FERRO_DEFAULTS.size,
  [T.frequency]: FERRO_DEFAULTS.frequency,
  [T.detail]: FERRO_DEFAULTS.detail,
  [T.morph]: FERRO_DEFAULTS.morph,
  [T.spikeJitter]: FERRO_DEFAULTS.spikeJitter,
  [T.spikeMotion]: FERRO_DEFAULTS.spikeMotion,
  [T.magnetAngle]: 0,
  [T.fov]: FERRO_DEFAULTS.fov,
} as const;

const pose = (
  position: readonly [number, number, number],
): { position: [number, number, number]; up: [number, number, number] } => ({
  position: [...position],
  up: [...FERRO_DEFAULT_POSE.up],
});

export const FERRO_PRESETS: Readonly<
  Record<FerroPresetId, Readonly<Record<string, unknown>>>
> = {
  calm: {
    ...shared,
    [T.mode]: "blob",
    [T.wobble]: FERRO_DEFAULTS.wobble,
    [T.lobes]: FERRO_DEFAULTS.lobes,
    [T.dropletCount]: 0,
    [T.spikeAmount]: 0,
    [T.spikeCoverage]: 100,
    [T.pose]: pose(FERRO_DEFAULT_POSE.position),
    [T.distance]: FERRO_DEFAULTS.distance,
  },
  droplets: {
    ...shared,
    [T.mode]: "blob",
    [T.wobble]: 0.5,
    [T.lobes]: 7,
    [T.morph]: 1,
    [T.dropletCount]: 4,
    [T.dropletSize]: 0.13,
    [T.dropletSpread]: 2.1,
    [T.spikeAmount]: 0,
    [T.spikeCoverage]: 100,
    [T.pose]: pose(FERRO_DEFAULT_POSE.position),
    [T.distance]: 1,
  },
  // Half Spikes and Full Spikes: the user's own tuned shapes (exported settings
  // "halfspikes.json" and "full spikes.json", 2026-11-13).
  half: {
    ...shared,
    [T.mode]: "blob",
    [T.size]: 1,
    [T.wobble]: 0.14,
    [T.frequency]: 2.07,
    [T.detail]: 1,
    [T.morph]: 1,
    [T.lobes]: 0,
    [T.dropletCount]: 0,
    [T.spikeAmount]: 1,
    [T.spikeCount]: 300,
    [T.spikeHeight]: 0.38,
    [T.spikeSharpness]: 0.5,
    [T.spikeSoftness]: 0.4,
    [T.spikeCoverage]: 42,
    [T.magnetAngle]: 0,
    [T.spikeJitter]: 0.08,
    [T.spikeMotion]: 0.25,
    [T.pose]: pose([0, 0, 5]),
    [T.distance]: 1,
    [T.fov]: 30,
  },
  full: {
    ...shared,
    [T.mode]: "blob",
    [T.size]: 0.93,
    [T.wobble]: 0.51,
    [T.frequency]: 2.1,
    [T.detail]: 1,
    [T.morph]: 1,
    [T.lobes]: 4,
    [T.dropletCount]: 0,
    [T.spikeAmount]: 1,
    [T.spikeCount]: 40,
    [T.spikeHeight]: 0.9,
    [T.spikeSharpness]: 1,
    [T.spikeSoftness]: 0.32,
    [T.spikeCoverage]: 100,
    [T.magnetAngle]: 0,
    [T.spikeJitter]: 0.15,
    [T.spikeMotion]: 0.25,
    [T.pose]: pose([0, 0, -5]),
    [T.distance]: 1,
    [T.fov]: 30,
  },
  pool: {
    ...shared,
    [T.mode]: "pool",
    [T.wobble]: 0.35,
    [T.spikeAmount]: 1,
    [T.spikeCount]: 70,
    [T.spikeHeight]: 0.58,
    [T.spikeSharpness]: 0.4,
    [T.spikeSoftness]: 0.65,
    [T.spikeCoverage]: 92,
    [T.spikeJitter]: 0.35,
    [T.pose]: pose([0.6, 0.55, 5]),
    [T.distance]: 1,
    [T.fov]: 36,
  },
  melt: {
    ...shared,
    [T.mode]: "melt",
    [T.wobble]: 0.25,
    [T.meltArms]: 3,
    [T.meltArmLength]: 0.75,
    [T.meltBulbs]: 0.65,
    [T.meltDrips]: 1,
    [T.meltThickness]: 0.85,
    [T.meltIrregularity]: 0.5,
    [T.meltHoles]: 0,
    [T.meltPieces]: 1,
    [T.meltSeed]: 7,
    [T.pose]: pose(FERRO_DEFAULT_POSE.position),
    [T.distance]: 1,
  },
  meltScatter: {
    ...shared,
    [T.mode]: "melt",
    [T.wobble]: 0.25,
    [T.meltArms]: 3,
    [T.meltArmLength]: 0.7,
    [T.meltBulbs]: 0.6,
    [T.meltDrips]: 2,
    [T.meltThickness]: 0.85,
    [T.meltIrregularity]: 0.6,
    [T.meltHoles]: 0,
    [T.meltPieces]: 12,
    [T.meltSeed]: 11,
    [T.pose]: pose(FERRO_DEFAULT_POSE.position),
    [T.distance]: 1,
  },
  drip: {
    ...shared,
    [T.mode]: "melt",
    [T.wobble]: 0.2,
    [T.meltArms]: 0,
    [T.meltArmLength]: 0.95,
    [T.meltBulbs]: 0.75,
    [T.meltDrips]: 3,
    [T.meltThickness]: 0.85,
    [T.meltIrregularity]: 0.45,
    [T.meltHoles]: 0,
    [T.meltPieces]: 1,
    [T.meltSeed]: 4,
    [T.pose]: pose(FERRO_DEFAULT_POSE.position),
    [T.distance]: 1,
  },
  thorns: {
    ...shared,
    [T.mode]: "thorns",
    [T.wobble]: 0.2,
    [T.thornStrokes]: 5,
    [T.thornLength]: 1,
    [T.thornCurl]: 0.6,
    [T.thornThickness]: 0.2,
    [T.thornSharpness]: 0.6,
    [T.thornSideThorns]: 0.7,
    [T.thornDroplets]: 5,
    [T.thornWrap]: 0,
    [T.thornScribble]: 0,
    [T.thornSeed]: 3,
    [T.pose]: pose(FERRO_DEFAULT_POSE.position),
    [T.distance]: 1,
  },
  thornSwirl: {
    ...shared,
    [T.mode]: "thorns",
    [T.wobble]: 0.2,
    [T.thornStrokes]: 4,
    [T.thornLength]: 1,
    [T.thornCurl]: 0.5,
    [T.thornThickness]: 0.2,
    [T.thornSharpness]: 0.65,
    [T.thornSideThorns]: 0.6,
    [T.thornDroplets]: 6,
    [T.thornWrap]: 1,
    [T.thornScribble]: 0,
    [T.thornSeed]: 5,
    [T.pose]: pose([0, 0.35, 5]),
    [T.distance]: 1,
  },
  thornScribble: {
    ...shared,
    [T.mode]: "thorns",
    [T.wobble]: 0.2,
    [T.thornStrokes]: 4,
    [T.thornLength]: 1,
    [T.thornCurl]: 0.5,
    [T.thornThickness]: 0.2,
    [T.thornSharpness]: 0.65,
    [T.thornSideThorns]: 0.6,
    [T.thornDroplets]: 6,
    [T.thornWrap]: 1,
    [T.thornScribble]: 1,
    [T.thornSeed]: 5,
    [T.pose]: pose([0, 0.35, 5]),
    [T.distance]: 1,
  },
  wrapFerro: {
    ...shared,
    [T.mode]: "wrap",
    [T.wobble]: 0.15,
    [T.wrapHeight]: 5.4,
    [T.wrapRadius]: 1.25,
    [T.wrapTiers]: 5,
    [T.wrapTurns]: 1.05,
    [T.wrapBarbs]: 0.75,
    [T.wrapDrips]: 3,
    [T.wrapDroplets]: 6,
    [T.wrapThickness]: 0.3,
    [T.wrapGap]: 0.75,
    [T.wrapSeed]: 7,
    [T.wrapLayer]: "all",
    [T.pose]: pose([0, 0.6, 5]),
    [T.distance]: 1,
  },
};

export function getFerroPresetValues(
  actionValue: string,
): Readonly<Record<string, unknown>> | null {
  const id = actionValue.startsWith("preset.")
    ? (actionValue.slice("preset.".length) as FerroPresetId)
    : null;
  return id && id in FERRO_PRESETS ? FERRO_PRESETS[id] : null;
}

// Flux V2 palette. Clicking one also turns Background on so the colour shows
// in preview, PNG and video. Eight keeps it a 4x2 button grid (more becomes a
// dropdown).
export const FERRO_BACKDROP_ACTIONS = [
  { label: "Lime Yellow", value: "backdrop.lime-yellow", color: "#D7FB41" },
  { label: "Crayola Blue", value: "backdrop.crayola-blue", color: "#3772FF" },
  { label: "Brilliant Rose", value: "backdrop.brilliant-rose", color: "#F037A4" },
  { label: "Icy Aqua", value: "backdrop.icy-aqua", color: "#C5FFFD" },
  { label: "Crimson Carrot", value: "backdrop.crimson-carrot", color: "#FF4401" },
  { label: "Periwinkle", value: "backdrop.periwinkle", color: "#ADBDFF" },
  { label: "Ink Black", value: "backdrop.ink-black", color: "#01161E" },
  { label: "White", value: "backdrop.white", color: "#FFFFFF" },
] as const;

export function getFerroBackdropColor(actionValue: string): string | null {
  return (
    FERRO_BACKDROP_ACTIONS.find((action) => action.value === actionValue)
      ?.color ?? null
  );
}
