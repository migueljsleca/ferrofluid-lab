import type { ToolcraftControlSectionInventoryEntry } from "./acceptance/types";
import { FERRO_TARGETS as T } from "./ferro/ferro-params";

export const appControlSectionInventory: readonly ToolcraftControlSectionInventoryEntry[] = [
  {
    entity: "Ferrofluid form",
    entityId: "ferrofluid-form",
    finiteSelectors: [],
    groupingReason:
      "The five state presets choose which ferrofluid object is on stage (Blob or Pool).",
    id: "ferrofluid",
    splitReason:
      "Choosing the form and applying presets is the first task; each form's own shape settings follow in their stage sections.",
    targets: [T.presets, T.randomize],
    workflowStage: "form-choice",
    title: "Ferrofluid",
  },
  {
    entity: "Fluid surface shape",
    entityId: "fluid-shape",
    finiteSelectors: [
      { reason: "Base shape picks the starting form; blend and roundness apply only to non-sphere shapes.", role: "branch", target: T.baseShape, affectedTargets: [] },
      { reason: "Detail changes only the number of noise octaves on the surface.", role: "parameter", target: T.detail },
      { reason: "Morph speed changes only how many morph cycles fit in one loop.", role: "parameter", target: T.morph },
      { reason: "Lobes changes only how many metaball bumps the blob carries.", role: "parameter", target: T.lobes },
    ],
    groupingReason:
      "Base shape, blend, roundness, size, noise wobble, noise scale, detail, morph speed and lobes together define the smooth calm surface before spikes.",
    id: "shape",
    targets: [T.baseShape, T.shapeBlend, T.shapeRoundness, T.size, T.wobble, T.frequency, T.detail, T.morph, T.lobes],
    title: "Shape",
  },
  {
    entity: "Satellite droplets",
    entityId: "satellite-droplets",
    finiteSelectors: [
      { reason: "Count changes only how many droplets orbit the blob.", role: "parameter", target: T.dropletCount },
    ],
    groupingReason: "Count, size and spread jointly define the small drops drifting around the blob.",
    id: "droplets",
    targets: [T.dropletCount, T.dropletSize, T.dropletSpread],
    title: "Droplets",
  },
  {
    entity: "Magnetic spikes",
    entityId: "magnetic-spikes",
    finiteSelectors: [],
    groupingReason:
      "Amount, density, height, sharpness, softness, coverage, magnet angle, jitter and motion all shape one spike field and reset together.",
    id: "spikes",
    targets: [
      T.spikeAmount,
      T.spikeCount,
      T.spikeHeight,
      T.spikeSharpness,
      T.spikeSoftness,
      T.spikeCoverage,
      T.magnetAngle,
      T.spikeJitter,
      T.spikeMotion,
    ],
    title: "Spikes",
  },
  {
    entity: "Audio reactivity",
    entityId: "audio-reactivity",
    finiteSelectors: [
      {
        affectedTargets: [],
        reason: "Reactive reveals the audio source and its response settings.",
        role: "branch",
        target: T.audioEnabled,
      },
      {
        affectedTargets: [],
        reason: "Source selects the track upload, live microphone or beat tempo settings.",
        role: "branch",
        target: T.audioSource,
      },
    ],
    groupingReason:
      "The reactive switch, source, track, tempo, sensitivity and smoothing define how music moves the fluid.",
    id: "audio",
    targets: [T.audioEnabled, T.audioSource, T.audioFile, T.bpm, T.sensitivity, T.smoothing],
    title: "Audio",
  },
  {
    entity: "Camera view",
    entityId: "camera-view",
    finiteSelectors: [
      {
        affectedTargets: [],
        reason: "Auto-rotate reveals the whole-turns-per-loop spin.",
        role: "branch",
        target: T.autoRotate,
      },
      { reason: "Turns per loop changes only the spin of the rotating object.", role: "parameter", target: T.spin },
      { reason: "Preview quality changes only preview resolution and mesh density.", role: "parameter", target: T.quality },
      { reason: "Crop to object changes only the product frame rect around the object.", role: "parameter", target: T.cropToObject },
    ],
    groupingReason:
      "Orbit pose, distance, field of view, crop to object and auto-rotation together frame the object.",
    id: "camera",
    targets: [T.pose, T.distance, T.fov, T.quality, T.cropToObject, T.autoRotate, T.spin],
    title: "Camera",
  },
  {
    entity: "Fluid material and studio light",
    entityId: "fluid-look",
    finiteSelectors: [],
    groupingReason:
      "Fluid colour, gloss, softbox, rim light and grain define the photographic look.",
    id: "look",
    targets: [T.fluidColor, T.gloss, T.keyLight, T.rimColor, T.rimLight, T.grain],
    title: "Look",
  },
  {
    entity: "Output background",
    entityId: "output-background",
    finiteSelectors: [
      {
        affectedTargets: [T.background],
        reason: "Background inclusion decides whether the colour fills preview and PNG output.",
        role: "branch",
        target: T.includeBackground,
      },
    ],
    groupingReason: "Inclusion and colour jointly define the backdrop behind the fluid.",
    id: "background",
    targets: [T.includeBackground, T.background],
    title: "Background",
  },
  {
    entity: "Backdrop colour presets",
    entityId: "backdrop-presets",
    finiteSelectors: [],
    groupingReason: "One-click Flux V2 colours that switch Background on and set its colour, plus the transparent (no backdrop) loop download.",
    id: "backdrop",
    targets: [T.backdrop, T.transparentLoop],
    title: "Backdrop",
  },
  {
    entity: "Image delivery",
    entityId: "image-delivery",
    finiteSelectors: [
      { reason: "Image format changes its own exported encoding.", role: "parameter", target: "export.image.format" },
      { reason: "Image resolution changes its own exported dimensions.", role: "parameter", target: "export.image.resolution" },
    ],
    groupingReason: "Format and resolution jointly configure the exported still.",
    id: "runtime.image-export",
    targets: ["export.image.format", "export.image.resolution"],
    title: "Image Export",
  },
  {
    entity: "Video delivery",
    entityId: "video-delivery",
    finiteSelectors: [
      { reason: "Video format changes its own container and codec.", role: "parameter", target: "export.video.format" },
      { reason: "Video resolution changes its own exported dimensions.", role: "parameter", target: "export.video.resolution" },
    ],
    groupingReason: "Format and resolution jointly configure the exported loop.",
    id: "runtime.video-export",
    targets: ["export.video.format", "export.video.resolution"],
    title: "Video Export",
  },
];
