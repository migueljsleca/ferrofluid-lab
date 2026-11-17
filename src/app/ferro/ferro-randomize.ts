import { FERRO_BASE_SHAPES } from "./ferro-base-shape";
import { FERRO_DEFAULT_POSE, FERRO_TARGETS as T } from "./ferro-params";

/**
 * Randomize: one undoable `controls.apply` over base shape, surface, spikes,
 * droplets and a gentle camera angle. Like the presets it leaves colour,
 * material, background and audio alone so the tuned look survives.
 *
 * Ranges are curated rather than the full slider ranges, so every roll is a
 * usable composition instead of noise.
 */
export const FERRO_RANDOMIZE_ACTION = { label: "Randomize", value: "random.all" } as const;

type Rng = () => number;

const pick = <T,>(rng: Rng, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
const between = (rng: Rng, min: number, max: number, step = 0.01): number =>
  Math.round((min + (max - min) * rng()) / step) * step;
const int = (rng: Rng, min: number, max: number): number => Math.floor(min + (max - min + 1) * rng());

export function getFerroRandomValues(rng: Rng = Math.random): Record<string, unknown> {
  const baseShape = pick(rng, FERRO_BASE_SHAPES).value;
  const shaped = baseShape !== "sphere";
  // Lobes and heavy wobble hide a base shape, so shaped rolls stay calmer.
  const wobble = shaped ? between(rng, 0.05, 0.35) : between(rng, 0.2, 0.7);
  const lobes = shaped ? int(rng, 0, 2) : int(rng, 2, 7);
  const spiky = rng() < 0.7;
  const droplets = rng() < 0.3 ? int(rng, 1, 6) : 0;
  const azimuth = between(rng, -35, 35, 1) * (Math.PI / 180);
  const elevation = between(rng, -20, 30, 1) * (Math.PI / 180);
  const radius = Math.hypot(...FERRO_DEFAULT_POSE.position);
  return {
    [T.mode]: "blob",
    [T.baseShape]: baseShape,
    [T.shapeBlend]: shaped ? between(rng, 0.55, 1) : 1,
    [T.shapeRoundness]: between(rng, 0.15, 0.7),
    [T.size]: between(rng, 0.85, 1.1),
    [T.wobble]: wobble,
    [T.frequency]: between(rng, 0.4, 2.2),
    [T.lobes]: lobes,
    [T.dropletCount]: droplets,
    [T.dropletSize]: between(rng, 0.08, 0.2),
    [T.dropletSpread]: between(rng, 1.6, 2.4),
    [T.spikeAmount]: spiky ? between(rng, 0.6, 1) : 0,
    [T.spikeCount]: int(rng, 40, 500),
    [T.spikeHeight]: between(rng, 0.2, 0.8),
    [T.spikeSharpness]: between(rng, 0.3, 1),
    [T.spikeSoftness]: between(rng, 0.2, 0.6),
    [T.spikeCoverage]: rng() < 0.5 ? 100 : int(rng, 30, 90),
    [T.magnetAngle]: int(rng, 0, 359),
    [T.spikeJitter]: between(rng, 0, 0.4),
    [T.pose]: {
      position: [
        radius * Math.cos(elevation) * Math.sin(azimuth),
        radius * Math.sin(elevation),
        radius * Math.cos(elevation) * Math.cos(azimuth),
      ],
      up: [...FERRO_DEFAULT_POSE.up],
    },
    [T.distance]: 1,
  };
}
