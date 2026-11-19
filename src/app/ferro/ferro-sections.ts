import type { ToolcraftControlSchema } from "@/toolcraft/runtime";

import {
  FERRO_DEFAULTS as D,
  FERRO_DEFAULT_POSE,
  FERRO_RANGES as R,
  FERRO_TARGETS as T,
} from "./ferro-params";
import {
  FERRO_BACKDROP_ACTIONS,
  FERRO_PRESET_ACTIONS,
  FERRO_SHAPE_PRESET_ACTIONS,
} from "./ferro-presets";
import { FERRO_BASE_SHAPES } from "./ferro-base-shape";
import { FERRO_LOOP_EXPORT_ACTIONS } from "./ferro-loop-export";
import { FERRO_RANDOMIZE_ACTION } from "./ferro-randomize";

type Section = {
  controls: Record<string, ToolcraftControlSchema>;
  description?: string;
  id: string;
  layoutGroups?: readonly {
    columns: 2;
    controls: readonly string[];
    layout: "inline";
  }[];
  title: string;
};

const always = { mode: "always" } as const;
// Form is no longer a panel control (presets pick Blob/Pool), so blob/pool
// controls are always shown; Pool simply ignores droplets, lobes and magnet.
const blobOnly = always;
const spikeModes = always;
const shapedOnly = {
  all: [{ notEquals: "sphere", target: T.baseShape }],
  mode: "conditional",
} as const;
const roundedShapes = {
  all: [{ notOneOf: ["sphere", "pill"], target: T.baseShape }],
  mode: "conditional",
} as const;
const meltOnly = {
  all: [{ equals: "melt", target: T.mode }],
  mode: "conditional",
} as const;
const thornsOnly = {
  all: [{ equals: "thorns", target: T.mode }],
  mode: "conditional",
} as const;
const wrapOnly = {
  all: [{ equals: "wrap", target: T.mode }],
  mode: "conditional",
} as const;
const shapeRebuild =
  "Changing this rebuilds the CPU shape mesh once (cached by value); the camera and materials are reused.";
const live =
  "The renderer updates displacement uniforms only; the retained mesh, materials and environment are reused.";

function slider(
  target: string,
  label: string,
  range: { min: number; max: number },
  defaultValue: number,
  step: number,
  extra: Partial<Extract<ToolcraftControlSchema, { type: "slider" }>> = {},
): ToolcraftControlSchema {
  return {
    applicability: always,
    defaultValue,
    label,
    max: range.max,
    min: range.min,
    performanceReason: live,
    performanceRole: "responsiveness",
    sliderValueKind: "continuous",
    step,
    target,
    type: "slider",
    ...extra,
  } as ToolcraftControlSchema;
}

export const ferroFormSection: Section = {
  controls: {
    presets: {
      actions: FERRO_PRESET_ACTIONS.map((action) => ({ ...action })),
      applicability: always,
      label: "Presets",
      performanceReason: "A preset applies one batch of uniform values to the retained scene.",
      performanceRole: "responsiveness",
      target: T.presets,
      type: "actions",
    },
    randomize: {
      actions: [{ ...FERRO_RANDOMIZE_ACTION }],
      applicability: always,
      description: "Rolls a new base shape, surface, spikes, droplets and camera angle. Colour, finish, background and audio stay. Undo steps back.",
      label: false,
      performanceReason: "Applies one batch of uniform values to the retained scene.",
      performanceRole: "responsiveness",
      target: T.randomize,
      type: "actions",
    },
  },
  id: "ferrofluid",
  title: "Ferrofluid",
};

export const ferroShapeSection: Section = {
  controls: {
    baseShape: {
      applicability: always,
      defaultValue: D.baseShape,
      description: "The form the liquid starts from. Wobble, lobes and spikes still sit on top.",
      keyframeable: false,
      label: "Base",
      options: FERRO_BASE_SHAPES.map(({ label, value }) => ({ label, value })),
      performanceReason: live,
      performanceRole: "responsiveness",
      target: T.baseShape,
      type: "select",
    },
    shapeBlend: slider(T.shapeBlend, "Shape blend", R.shapeBlend, D.shapeBlend, 0.01, {
      applicability: shapedOnly,
      description: "0 is the sphere, 1 the full shape; in between gives half-melted forms.",
    }),
    shapeRoundness: slider(T.shapeRoundness, "Roundness", R.shapeRoundness, D.shapeRoundness, 0.01, {
      applicability: roundedShapes,
      description: "Softens the corners and edges of the base shape.",
    }),
    size: slider(T.size, "Size", R.size, D.size, 0.01),
    wobble: slider(T.wobble, "Wobble", R.wobble, D.wobble, 0.01, {
      description: "How far the organic noise pushes the surface in and out.",
    }),
    frequency: slider(T.frequency, "Noise scale", R.frequency, D.frequency, 0.01, {
      description: "Higher values make smaller, busier lumps.",
    }),
    detail: slider(T.detail, "Detail", R.detail, D.detail, 1, {
      description: "Noise octaves layered on the surface.",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
    morph: slider(T.morph, "Morph speed", R.morph, D.morph, 1, {
      description:
        "Morph cycles per timeline loop. Whole cycles keep exported loops seamless; 0 freezes the shape.",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
    lobes: slider(T.lobes, "Lobes", R.lobes, D.lobes, 1, {
      applicability: blobOnly,
      description: "Metaball-like bumps that wander over the blob.",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
  },
  id: "shape",
  title: "Shape",
};

export const ferroMeltSection: Section = {
  controls: {
    meltArms: slider(T.meltArms, "Arms", R.meltArms, D.meltArms, 1, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
      description: "Branches growing out of the main body, each ending in a round bulb.",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
    meltArmLength: slider(T.meltArmLength, "Arm length", R.meltArmLength, D.meltArmLength, 0.01, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
    }),
    meltBulbs: slider(T.meltBulbs, "Bulbiness", R.meltBulbs, D.meltBulbs, 0.01, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
      description: "Size of the round blobs at the ends of arms and drips.",
    }),
    meltDrips: slider(T.meltDrips, "Drips", R.meltDrips, D.meltDrips, 1, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
      description: "Drops melting downward from the body.",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
    meltThickness: slider(T.meltThickness, "Puffiness", R.meltThickness, D.meltThickness, 0.01, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
      description: "How inflated and pillowy the shapes are.",
    }),
    meltIrregularity: slider(T.meltIrregularity, "Irregularity", R.meltIrregularity, D.meltIrregularity, 0.01, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
      description: "Uneven thickness along the body and arms.",
    }),
    meltHoles: slider(T.meltHoles, "Holes", R.meltHoles, D.meltHoles, 1, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
      description: "Optional holes through the main shape (0 for solid stickers).",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
    meltHoleSize: slider(T.meltHoleSize, "Hole size", R.meltHoleSize, D.meltHoleSize, 0.01, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
    }),
    meltPieces: slider(T.meltPieces, "Pieces", R.meltPieces, D.meltPieces, 1, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
      description: "Separate abstract pieces scattered over the frame, each a different shape (bean, comma, boomerang, drip, splat, squiggle, pebble, droplet).",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
    meltSeed: slider(T.meltSeed, "Seed", R.meltSeed, D.meltSeed, 1, {
      applicability: meltOnly,
      performanceReason: shapeRebuild,
      description: "Picks a different random arrangement.",
      sliderValueKind: "discrete",
    }),
  },
  id: "melt",
  title: "Melt",
};

export const ferroThornsSection: Section = {
  controls: {
    thornStrokes: slider(T.thornStrokes, "Strokes", R.thornStrokes, D.thornStrokes, 1, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
      description: "Number of main swirling tendrils.",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
    thornLength: slider(T.thornLength, "Length", R.thornLength, D.thornLength, 0.01, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
    }),
    thornCurl: slider(T.thornCurl, "Curl", R.thornCurl, D.thornCurl, 0.01, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
      description: "How strongly each stroke curls into S-curves and hooks.",
    }),
    thornThickness: slider(T.thornThickness, "Thickness", R.thornThickness, D.thornThickness, 0.01, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
    }),
    thornSharpness: slider(T.thornSharpness, "Taper", R.thornSharpness, D.thornSharpness, 0.01, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
      description: "How quickly strokes taper to sharp thorn tips.",
    }),
    thornSideThorns: slider(T.thornSideThorns, "Side thorns", R.thornSideThorns, D.thornSideThorns, 0.01, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
      description: "Smaller thorns branching off the main strokes.",
    }),
    thornDroplets: slider(T.thornDroplets, "Droplets", R.thornDroplets, D.thornDroplets, 1, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
      description: "Small droplets floating near the tips. 0 hides them.",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
    thornWrap: slider(T.thornWrap, "Wrap", R.thornWrap, D.thornWrap, 0.01, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
      description: "0 floats free-form strokes; 1 wraps them around an open vertical column (room for a person).",
    }),
    thornScribble: slider(T.thornScribble, "Scribble", R.thornScribble, D.thornScribble, 0.01, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
      description: "Wrapped strokes only: 0 keeps thick loops around the open centre; 1 turns them into thin tilted scribbles with short swells and more barbs.",
    }),
    thornSeed: slider(T.thornSeed, "Seed", R.thornSeed, D.thornSeed, 1, {
      applicability: thornsOnly,
      performanceReason: shapeRebuild,
      description: "Picks a different random arrangement.",
      sliderValueKind: "discrete",
    }),
  },
  id: "thorns",
  title: "Thorns",
};

export const ferroDropletsSection: Section = {
  controls: {
    count: slider(T.dropletCount, "Count", R.dropletCount, D.dropletCount, 1, {
      applicability: blobOnly,
      description: "Satellite droplets drifting around the blob. 0 hides them.",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
    size: slider(T.dropletSize, "Droplet size", R.dropletSize, D.dropletSize, 0.01, {
      applicability: blobOnly,
    }),
    spread: slider(T.dropletSpread, "Spread", R.dropletSpread, D.dropletSpread, 0.01, {
      applicability: blobOnly,
      description: "Orbit distance of the droplets from the blob centre.",
    }),
  },
  id: "droplets",
  title: "Droplets",
};

export const ferroSpikesSection: Section = {
  controls: {
    amount: slider(T.spikeAmount, "Amount", R.spikeAmount, D.spikeAmount, 0.01, {
      applicability: spikeModes,
      description: "How far the spikes have risen. 0 is a pure smooth blob.",
    }),
    density: slider(T.spikeCount, "Density", R.spikeCount, D.spikeCount, 10, {
      applicability: spikeModes,
      description: "Number of evenly spaced spikes (Fibonacci lattice on the blob, hex grid on the pool).",
      sliderValueKind: "discrete",
    }),
    height: slider(T.spikeHeight, "Height", R.spikeHeight, D.spikeHeight, 0.01, { applicability: spikeModes }),
    sharpness: slider(T.spikeSharpness, "Sharpness", R.spikeSharpness, D.spikeSharpness, 0.01, {
      applicability: spikeModes,
      description: "How steep and pointed each spike rises; 0 gives low rounded mounds.",
    }),
    softness: slider(T.spikeSoftness, "Softness", R.spikeSoftness, D.spikeSoftness, 0.01, {
      applicability: spikeModes,
      description: "Rounds the tips, widens the liquid fillets between spikes and softens their reflections: 0 is sharp and glossy, 1 is soft satin.",
    }),
    coverage: slider(T.spikeCoverage, "Coverage", R.spikeCoverage, D.spikeCoverage, 1, {
      applicability: spikeModes,
      description:
        "Share of the surface that grows spikes. On the blob it starts from the magnet side; on the pool from the centre.",
      unit: "%",
    }),
    magnet: slider(T.magnetAngle, "Magnet angle", R.magnetAngle, D.magnetAngle, 1, {
      applicability: blobOnly,
      description: "Direction of the magnet around the blob; spikes grow on that side first.",
      unit: "°",
    }),
    jitter: slider(T.spikeJitter, "Jitter", R.spikeJitter, D.spikeJitter, 0.01, {
      applicability: spikeModes,
      description: "Random variation of spike height, width and position.",
    }),
    motion: slider(T.spikeMotion, "Motion", R.spikeMotion, D.spikeMotion, 0.01, {
      applicability: spikeModes,
      description: "Subtle rhythmic rise and fall of individual spikes.",
    }),
  },
  id: "spikes",
  title: "Spikes",
};

const audioOn = { equals: true, target: T.audioEnabled } as const;

export const ferroAudioSection: Section = {
  controls: {
    enabled: {
      applicability: always,
      defaultValue: D.audioEnabled,
      description: "Bass raises the spikes, mids add wobble and overall level pulses the size.",
      label: "Reactive",
      performanceReason: "Toggles audio drive of existing uniforms.",
      performanceRole: "responsiveness",
      target: T.audioEnabled,
      type: "switch",
    },
    source: {
      applicability: { all: [audioOn], mode: "conditional" },
      defaultValue: D.audioSource,
      description:
        "File is analysed offline so exports match the preview. Mic reacts live in the preview. Beat pulses at a fixed tempo.",
      keyframeable: false,
      label: "Source",
      options: [
        { label: "File", value: "file" },
        { label: "Mic", value: "mic" },
        { label: "Beat", value: "beat" },
      ],
      performanceReason: "Changes which level source feeds the uniforms.",
      performanceRole: "responsiveness",
      target: T.audioSource,
      type: "segmented",
    },
    file: {
      accept: "audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac",
      applicability: {
        all: [audioOn, { equals: "file", target: T.audioSource }],
        mode: "conditional",
      },
      assetKind: "file",
      label: "Track",
      multiple: false,
      performanceReason: "Decoding and analysis run once per uploaded track and are cached.",
      performanceRole: "responsiveness",
      target: T.audioFile,
      type: "fileDrop",
    },
    bpm: slider(T.bpm, "BPM", R.bpm, D.bpm, 1, {
      applicability: {
        all: [audioOn, { equals: "beat", target: T.audioSource }],
        mode: "conditional",
      },
      description: "Tempo of the beat pulse, rounded to whole beats per timeline loop.",
      sliderValueKind: "discrete",
    }),
    sensitivity: slider(T.sensitivity, "Sensitivity", R.sensitivity, D.sensitivity, 0.01, {
      applicability: { all: [audioOn], mode: "conditional" },
    }),
    smoothing: slider(T.smoothing, "Smoothing", R.smoothing, D.smoothing, 0.01, {
      applicability: {
        all: [audioOn, { oneOf: ["file", "mic"], target: T.audioSource }],
        mode: "conditional",
      },
      description: "Higher values make the fluid settle more slowly after a hit.",
    }),
  },
  id: "audio",
  title: "Audio",
};

export const ferroCameraSection: Section = {
  controls: {
    orbit: {
      applicability: always,
      defaultValue: {
        position: [...FERRO_DEFAULT_POSE.position],
        up: [...FERRO_DEFAULT_POSE.up],
      },
      keyframeable: false,
      label: false,
      performanceReason: "Orbit only moves the camera; geometry and environment are retained.",
      performanceRole: "responsiveness",
      target: T.pose,
      type: "orientationGizmo",
    },
    distance: slider(T.distance, "Distance", R.distance, D.distance, 0.01, {
      description:
        "Framing relative to the auto-fit. 1 fits the whole object (spikes and droplets included) without cropping; lower moves closer, higher moves away.",
    }),
    fov: slider(T.fov, "Field of view", R.fov, D.fov, 1, { unit: "°" }),
    quality: {
      applicability: always,
      defaultValue: D.quality,
      description:
        "Preview resolution and mesh density. Balanced keeps a laptop cool; exports always render at full quality.",
      keyframeable: false,
      label: "Preview quality",
      options: [
        { label: "Draft", value: "draft" },
        { label: "Balanced", value: "balanced" },
        { label: "High", value: "high" },
      ],
      performanceReason: "Scales preview backing pixels and rebuilds the displaced mesh density.",
      performanceRole: "responsiveness",
      target: T.quality,
      type: "segmented",
    },
    cropToObject: {
      applicability: always,
      defaultValue: D.cropToObject,
      description:
        "Fits the product frame tightly around the object (spike tips and droplets included, small even margin), so a PNG export in Infinity canvas is the object filling the image. Off keeps the full camera frame.",
      label: "Crop to object",
      performanceReason: "Changes only the product frame rect; the camera framing and scene are reused.",
      performanceRole: "responsiveness",
      target: T.cropToObject,
      type: "switch",
    },
    autoRotate: {
      applicability: always,
      defaultValue: D.autoRotate,
      label: "Auto-rotate",
      performanceReason: "Adds a per-frame object rotation only.",
      performanceRole: "responsiveness",
      target: T.autoRotate,
      type: "switch",
    },
    spin: slider(T.spin, "Turns per loop", R.spin, D.spin, 1, {
      applicability: {
        all: [{ equals: true, target: T.autoRotate }],
        mode: "conditional",
      },
      description: "Whole turns per timeline loop; negative spins the other way.",
      sliderValueKind: "discrete",
      variant: "discrete",
    }),
  },
  id: "camera",
  title: "Camera",
};

export const ferroLookSection: Section = {
  controls: {
    color: {
      applicability: always,
      defaultValue: D.fluidColor,
      label: "Fluid",
      performanceReason: "Material colour uniform.",
      performanceRole: "responsiveness",
      semanticGroup: "fluid",
      target: T.fluidColor,
      type: "color",
    },
    gloss: slider(T.gloss, "Gloss", R.gloss, D.gloss, 0.01, {
      description: "Clearcoat and surface roughness together; high gloss gives crisp softbox reflections.",
    }),
    key: slider(T.keyLight, "Softbox", R.keyLight, D.keyLight, 0.01, {
      description: "Brightness of the studio softboxes reflected in the fluid.",
      performanceReason: "Rebuilds the small prefiltered studio environment once per value.",
    }),
    rimColor: {
      applicability: always,
      defaultValue: D.rimColor,
      label: "Rim light",
      performanceReason: "Rebuilds the small prefiltered studio environment once per value.",
      performanceRole: "responsiveness",
      semanticGroup: "rim",
      target: T.rimColor,
      type: "color",
    },
    rim: slider(T.rimLight, "Rim intensity", R.rimLight, D.rimLight, 0.01, {
      performanceReason: "Rebuilds the small prefiltered studio environment once per value.",
    }),
    grain: slider(T.grain, "Film grain", R.grain, D.grain, 0.01),
  },
  id: "look",
  title: "Look",
};

export const ferroBackgroundSection: Section = {
  controls: {
    includeBackground: {
      applicability: always,
      defaultValue: D.includeBackground,
      description: "Turn off for a transparent PNG to composite around people.",
      label: "Include",
      performanceReason: "Runtime background fill only.",
      performanceRole: "responsiveness",
      target: T.includeBackground,
      type: "switch",
    },
    background: {
      applicability: always,
      defaultValue: D.background,
      label: false,
      performanceReason: "Runtime background fill only.",
      performanceRole: "responsiveness",
      target: T.background,
      type: "color",
    },
  },
  id: "background",
  layoutGroups: [
    { columns: 2, controls: ["includeBackground", "background"], layout: "inline" },
  ],
  title: "Background",
};

// Its own section: the runtime folds the Background section into Setup only
// while it holds just the switch and colour, so the swatches live here.
export const ferroBackdropSection: Section = {
  controls: {
    backdrop: {
      actions: FERRO_BACKDROP_ACTIONS.map(({ label, value }) => ({ label, value })),
      applicability: always,
      description: "Flux V2 colours. Clicking one also turns Background on.",
      label: "Presets",
      performanceReason: "A backdrop preset only changes the runtime background fill.",
      performanceRole: "responsiveness",
      target: T.backdrop,
      type: "actions",
    },
  },
  id: "backdrop",
  title: "Backdrop",
};

/**
 * Fixed-recipe loop downloads. The runtime moves panelActions into the sticky
 * footer next to Export PNG/MP4; sharing its `actions.output` target keeps the
 * merged footer control on the runtime's target.
 */
export const ferroLoopExportSection: Section = {
  controls: {
    loopExports: {
      actions: FERRO_LOOP_EXPORT_ACTIONS.map((action) => ({ ...action })),
      applicability: always,
      description: "Fixed-recipe loop downloads: Transparent WebM (VP9 alpha, Video Export resolution) and MP4 for Flora (4K on Lime Yellow). Both ignore Background.",
      label: false,
      performanceReason: "Offline render of every loop frame plus a video encode; runs only on click.",
      performanceRole: "responsiveness",
      target: T.loopExports,
      type: "panelActions",
    },
  },
  id: "loop-export",
  title: "Loop export",
};

const wrapSlider = (
  target: string,
  label: string,
  key: keyof typeof R & keyof typeof D,
  step: number,
  description: string,
  discrete = false,
): ToolcraftControlSchema =>
  slider(target, label, R[key], D[key] as number, step, {
    applicability: wrapOnly,
    description,
    performanceReason: shapeRebuild,
    ...(discrete ? { sliderValueKind: "discrete" as const, variant: "discrete" as const } : {}),
  });

export const ferroWrapSection: Section = {
  controls: {
    wrapHeight: wrapSlider(T.wrapHeight, "Height", "wrapHeight", 0.01, "Height of the tendril column."),
    wrapRadius: wrapSlider(T.wrapRadius, "Width", "wrapRadius", 0.01, "Radius the strokes sweep around the centre."),
    wrapTiers: wrapSlider(T.wrapTiers, "Tiers", "wrapTiers", 1, "Number of strokes stacked bottom to top.", true),
    wrapTurns: wrapSlider(T.wrapTurns, "Turns", "wrapTurns", 0.01, "How far each stroke sweeps around the axis (1 = a full turn)."),
    wrapBarbs: wrapSlider(T.wrapBarbs, "Barbs", "wrapBarbs", 0.01, "Amount and length of the curved tribal barbs."),
    wrapDrips: wrapSlider(T.wrapDrips, "Drips", "wrapDrips", 1, "Drips with round drop ends hanging from the strokes.", true),
    wrapDroplets: {
      ...wrapSlider(T.wrapDroplets, "Droplets", "wrapDroplets", 1, "Floating droplets near the tips. 0 hides them.", true),
      performanceReason: live,
    } as ToolcraftControlSchema,
    wrapThickness: wrapSlider(T.wrapThickness, "Thickness", "wrapThickness", 0.005, "Body thickness of the ribbons."),
    wrapGap: wrapSlider(T.wrapGap, "Gap", "wrapGap", 0.01, "Open centre: higher keeps the strokes further from the axis."),
    wrapSeed: {
      ...wrapSlider(T.wrapSeed, "Seed", "wrapSeed", 1, "Picks a different random arrangement."),
      sliderValueKind: "discrete",
    } as ToolcraftControlSchema,
  },
  id: "wrap",
  title: "Wrap",
};

export const ferroSubjectSection: Section = {
  controls: {
    subject: {
      accept: "image/png,image/webp,image/*",
      applicability: wrapOnly,
      assetKind: "image",
      description: "A cut-out image (PNG with transparency) placed at the centre of the wrap; front strokes pass over it, back strokes behind it.",
      label: "Cut-out image",
      multiple: false,
      performanceReason: "Decoded once per image and transform, then reused as one texture.",
      performanceRole: "responsiveness",
      target: T.wrapSubject,
      type: "fileDrop",
    },
  },
  id: "subject",
  title: "Subject",
};

export const ferroCompositeSection: Section = {
  controls: {
    subjectSize: slider(T.wrapSubjectSize, "Subject size", R.wrapSubjectSize, D.wrapSubjectSize, 0.01, {
      applicability: wrapOnly,
      description: "Subject height as a share of the wrap height.",
    }),
    layer: {
      applicability: wrapOnly,
      defaultValue: D.wrapLayer,
      description: "All renders the full composite; Front keeps only the strokes in front of the centre and Back only those behind it (no subject), for sandwiching your own photo in another tool. PNG and video export follow this.",
      keyframeable: false,
      label: "Layer",
      options: [
        { label: "All", value: "all" },
        { label: "Front", value: "front" },
        { label: "Back", value: "back" },
      ],
      performanceReason: "Toggles one clipping plane and the subject plane.",
      performanceRole: "responsiveness",
      target: T.wrapLayer,
      type: "segmented",
    },
  },
  id: "composite",
  title: "Composite",
};
