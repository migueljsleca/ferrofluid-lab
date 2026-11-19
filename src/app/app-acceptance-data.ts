import type {
  ToolcraftComponentAcceptance,
  ToolcraftProductReadiness,
  ToolcraftTransferMode,
} from "./acceptance/types";
import { appSchema } from "./app-schema";
import { FERRO_TARGETS as T } from "./ferro/ferro-params";
import { FERRO_BACKDROP_ACTIONS } from "./ferro/ferro-presets";
import { FERRO_BASE_SHAPES } from "./ferro/ferro-base-shape";
import { FERRO_LOOP_EXPORT_ACTIONS } from "./ferro/ferro-loop-export";
import { FERRO_RANDOMIZE_ACTION } from "./ferro/ferro-randomize";
import { FERRO_LOOP_SECONDS } from "./ferro/ferro-timeline";

export { appControlSectionInventory } from "./app-control-inventory";

const persistenceSlices =
  appSchema.persistence.storage === "localStorage"
    ? appSchema.persistence.include
    : [];

const transcript =
  "~/.claude/projects/-Users-miguel-leca-Documents-Design-Work-Superside-AI--Real---Hybrid-Bootcamp--10-2026--Project-2/c90f06a0-5917-4040-a850-c71a6d95e60c.jsonl";

const motionMessageText =
  "Cool, I will keep the ferrofluid. I just want to ask some questions about like, for example, maybe we can have a weird shape around that doesn't have spikes. And then we can have some others where we have like some, some spikes that is like reactive and stuff. Like even in motion, probably we can animate some of that. But yeah, what do you think of these?";

export const appTransferMode: ToolcraftTransferMode = {
  animationIntent: {
    loopDuration: {
      evidence:
        "Four seconds hold eight beats of the default 120 BPM pulse and one slow morph cycle, a seamless social-loop length.",
      seconds: FERRO_LOOP_SECONDS,
      source: "product-derived",
    },
    mode: "timeline-playback",
  },
  mode: "new-toolcraft-app",
  referenceInputs: [],
};

export const appProductReadiness: ToolcraftProductReadiness = {
  exportIntent: {
    image: { mode: "toolcraft-default" },
    svg: { mode: "not-requested" },
    video: {
      evidence: {
        messageRef: `${transcript}#message-uuid=531204ce-6f2f-434e-8d22-34c8024210ac`,
        messageText: motionMessageText,
        quote: "Like even in motion, probably we can animate some of that.",
        source: "user-message",
      },
      mode: "user-requested",
    },
  },
  interactionOwnership: [
    {
      alternative: {
        reason: "Panel sliders for the view would duplicate the direct drag on the fluid and the runtime gizmo.",
        surface: "panel",
      },
      capability: "direct-spatial-edit",
      evidence: {
        detail: "The user asked for 3D control; dragging the object itself gives immediate spatial feedback.",
        source: "user-request",
      },
      id: "fluid-orbit",
      reason: "The canvas owns orbiting the ferrofluid through direct model drag and the orientation gizmo.",
      surface: "canvas",
      target: T.pose,
    },
    {
      alternative: {
        reason: "Canvas handles for numeric shape properties would clutter the output used for key visuals.",
        surface: "canvas",
      },
      capability: "property-edit",
      evidence: {
        detail: "The user asked for sliders to control the shape and spikes.",
        source: "user-request",
      },
      id: "fluid-properties",
      reason: "The controls panel owns every shape, spike, audio, camera-distance and look property.",
      selectionScope: { mode: "global" },
      surface: "panel",
      target: T.spikeAmount,
    },
    {
      alternative: {
        reason: "Panel buttons would separate panning from the spatial viewport it moves.",
        surface: "panel",
      },
      capability: "direct-spatial-edit",
      evidence: {
        detail: "Usability comparison selects Space-drag canvas panning for the artboard viewport.",
        source: "usability-analysis",
      },
      id: "viewport-pan",
      reason: "The canvas owns viewport panning.",
      surface: "canvas",
      target: "canvas.setOffset",
    },
    {
      alternative: {
        reason: "Panel zoom controls would duplicate the runtime toolbar and wheel zoom.",
        surface: "panel",
      },
      capability: "direct-spatial-edit",
      evidence: {
        detail: "Usability comparison selects wheel/pinch zoom on the canvas around the pointer.",
        source: "usability-analysis",
      },
      id: "viewport-zoom",
      reason: "The canvas owns viewport zoom.",
      surface: "canvas",
      target: "canvas.setViewport",
    },
  ],
  mode: "product",
  productName: "Ferrofluid Lab",
  productSummary:
    "A 3D glossy black ferrofluid designer: a calm morphing blob or puddle that grows rhythmic magnetic spikes, driven by sliders, presets, a beat pulse, an audio track or the microphone.",
  requestedBehavior:
    "Shape a smooth organic blob or a pool, raise neat spikes on one side or everywhere, make music move it, orbit it in 3D, and export transparent PNG stills and seamless video loops.",
  viewInteraction: {
    mode: "orbit",
    orientationTargets: [T.pose],
  },
};

const spec = "e2e/product-ferro.spec.ts" as const;

/** Every sticky footer action: the loop downloads plus runtime Export PNG/MP4 share one merged control. */
const FERRO_FOOTER_ACTIONS = [...FERRO_LOOP_EXPORT_ACTIONS.map(({ value }) => value), "export.png", "export.video"];

function controlRow(
  id: string,
  target: string,
  componentType: string,
  expectedObservable: string,
  extra: Partial<ToolcraftComponentAcceptance> = {},
): ToolcraftComponentAcceptance {
  return {
    automated: true,
    automatedTestName: `ferro control maps ${target} into the rendered fluid`,
    browser: {
      budget: "standard",
      file: spec,
      testName: `browser acceptance: ${id}`,
    },
    componentType,
    evidence: "rendered-pixels",
    expectedObservable,
    fixture: "paused default calm blob at render scale 2",
    id,
    kind: "control",
    target,
    userAction: `Change ${componentType} ${target} through the real control and compare the canvas before and after.`,
    ...extra,
  };
}

const sliderRows: readonly [string, string, string][] = [
  [T.shapeBlend, "Shape blend", "The blob morphs between the sphere and the chosen base shape."],
  [T.shapeRoundness, "Roundness", "The corners of the base shape soften or sharpen."],
  [T.size, "Size", "The blob grows or shrinks in the frame."],
  [T.wobble, "Wobble", "The surface lumps deepen or flatten."],
  [T.frequency, "Noise scale", "The lumps become smaller or larger."],
  [T.detail, "Detail", "Additional noise octaves change the surface ripples."],
  [T.morph, "Morph speed", "The paused frame shows a different morph phase."],
  [T.lobes, "Lobes", "Metaball bumps appear or disappear on the blob."],
  [T.dropletCount, "Droplet count", "Satellite droplets appear around the blob."],
  [T.dropletSize, "Droplet size", "The satellite droplets change size."],
  [T.dropletSpread, "Droplet spread", "The satellite droplets move further out."],
  [T.spikeAmount, "Spike amount", "Spikes rise out of the smooth surface."],
  [T.spikeCount, "Spike density", "The spike lattice becomes denser."],
  [T.spikeHeight, "Spike height", "Spikes become taller."],
  [T.spikeSharpness, "Spike sharpness", "Spikes rise steeper and more pointed."],
  [T.spikeSoftness, "Spike softness", "Tips round off and spike bases merge into smoother liquid fillets."],
  [T.spikeCoverage, "Spike coverage", "Spikes cover more or less of the surface."],
  [T.magnetAngle, "Magnet angle", "The spiky side rotates around the blob."],
  [T.spikeJitter, "Spike jitter", "Spike heights become irregular."],
  [T.spikeMotion, "Spike motion", "Individual spikes rise and fall differently."],
  [T.bpm, "BPM", "The beat pulse lands at a different phase in the paused frame."],
  [T.sensitivity, "Sensitivity", "The beat pulse raises the spikes more."],
  [T.smoothing, "Smoothing", "The analysed track envelope settles differently."],
  [T.distance, "Camera distance", "The camera moves closer or further."],
  [T.fov, "Field of view", "The perspective widens or narrows."],
  [T.spin, "Turns per loop", "The paused frame shows a different rotation."],
  [T.gloss, "Gloss", "Reflections become blurrier or crisper."],
  [T.keyLight, "Softbox", "Softbox reflections brighten or dim."],
  [T.rimLight, "Rim intensity", "The rim light reflection changes brightness."],
  [T.grain, "Film grain", "Grain noise appears on the fluid."],
];

const ferroAcceptance: readonly ToolcraftComponentAcceptance[] = [
  {
    automated: true,
    automatedTestName: "declares production reload coverage for the ferrofluid workspace",
    browser: {
      budget: "extended-io",
      file: "e2e/app-persistence.spec.ts",
      testName: "browser: app restores exact canvas, values, and panel workspace slices after reload",
    },
    componentType: "persistence",
    evidence: "persistence-state",
    expectedObservable:
      "Canvas size and zoom, fluid values and the moved and collapsed Controls workspace restore after a real reload.",
    fixture: "ferrofluid persisted workspace",
    id: "persistence.reload",
    kind: "runtime",
    persistenceCoverage: "reload",
    persistenceSlices,
    target: "canvas.size.width",
    userAction: "Edit Canvas width and zoom, move and collapse Controls, wait for persistence, and reload.",
  },
  controlRow("ferro.randomize", T.randomize, "actions", "Randomize rolls a new base shape, surface, spikes and camera angle.", {
    actionCoverage: [FERRO_RANDOMIZE_ACTION.value],
    evidence: "rendered-pixels",
  }),
  controlRow("ferro.presets", T.presets, "actions", "Each preset changes the rendered fluid state.", {
    actionCoverage: ["preset.calm", "preset.droplets", "preset.half", "preset.full", "preset.pool"],
    evidence: "rendered-pixels",
  }),
  ...sliderRows.map(([target, label, observable]) =>
    controlRow(
      `ferro.${target}`,
      target,
      "slider",
      `${label}: ${observable}`,
      target === T.spikeAmount ? { interactionId: "fluid-properties" } : {},
    ),
  ),
  controlRow("ferro.audio-enabled", T.audioEnabled, "switch", "Turning Reactive on with the beat source raises the spikes on the beat."),
  controlRow("ferro.audio-source", T.audioSource, "segmented", "Changing the source changes which levels drive the spikes.", {
    optionCoverage: ["file", "mic", "beat"],
  }),
  controlRow("ferro.audio-file", T.audioFile, "fileDrop", "Uploading a track drives the spikes from its analysed bass envelope; removing it restores the calm surface.", {
    evidence: "media-lifecycle",
    mediaLifecycleCoverage: ["upload", "remove", "reset"],
  }),
  controlRow("ferro.crop-to-object", T.cropToObject, "switch", "Turning Crop to object off restores the full camera frame instead of the tight frame around the object."),
  controlRow("ferro.auto-rotate", T.autoRotate, "switch", "Auto-rotate turns the object at the paused loop phase."),
  controlRow("ferro.color", T.fluidColor, "color", "The fluid takes the selected colour."),
  controlRow("ferro.rim-color", T.rimColor, "color", "The rim reflection takes the selected colour."),
  controlRow("ferro.backdrop", T.backdrop, "actions", "Each backdrop preset turns Background on and changes its colour behind the fluid.", {
    actionCoverage: FERRO_BACKDROP_ACTIONS.map(({ value }) => value),
  }),
  controlRow("ferro.loop-exports", T.loopExports, "panelActions", "Transparent WebM downloads the seamless loop as VP9 WebM with alpha; MP4 for Flora downloads it as a 4K MP4 on Lime Yellow.", {
    actionCoverage: FERRO_FOOTER_ACTIONS,
    automatedTestName: "ferro loop exports download transparent WebM and Flora MP4",
    evidence: "exported-bytes",
    fixture: "calm blob, Background on",
    userAction: "Click Transparent WebM and MP4 for Flora in the sticky footer and inspect the downloaded videos.",
  }),
  {
    automated: true,
    automatedTestName: "ferro orbit gizmo shares the camera pose with preview and export",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: stage.orbit" },
    canvasHandle: {
      outputObservable: "The ferrofluid is seen from the new orbit angle in preview and export.",
      testId: "toolcraft-orientation-gizmo",
      writesTarget: T.pose,
    },
    componentType: "orientationGizmo",
    evidence: "rendered-pixels",
    expectedObservable: "Dragging the gizmo or the fluid orbits the camera; snaps, undo and reset restore poses.",
    fixture: "paused calm blob",
    id: "stage.orbit",
    interactionId: "fluid-orbit",
    kind: "canvas-handle",
    orientationGizmoCoverage: "all-required-orientation-gizmo-behavior",
    target: T.pose,
    userAction: "Drag the gizmo, snap an axis, drag the fluid, Space-drag the canvas, undo and reset.",
  },
  controlRow("ferro.base-shape", T.baseShape, "select", "The blob takes the selected base shape (cube, pyramid, diamond, pill or star) under its liquid surface.", {
    optionCoverage: FERRO_BASE_SHAPES.map(({ value }) => value),
  }),
  controlRow("ferro.quality", T.quality, "segmented", "Draft, Balanced and High change preview sharpness and mesh density.", {
    optionCoverage: ["draft", "balanced", "high"],
  }),
  {
    automated: true,
    automatedTestName: "ferro background inclusion controls preview and PNG transparency",
    backgroundOutputCoverage: "all-required-background-output",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: export.includeBackground" },
    componentType: "switch",
    evidence: "rendered-pixels",
    expectedObservable:
      "Background off removes the preview fill and exports a transparent PNG while video keeps the background.",
    fixture: "calm blob on #F2EEEA",
    id: "output.background-inclusion",
    kind: "control",
    target: T.includeBackground,
    userAction: "Toggle Background and compare preview, Infinity viewport, PNG alpha and video background.",
  },
  {
    automated: true,
    automatedTestName: "ferro background colour reaches export",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: appearance.background" },
    componentType: "color",
    evidence: "exported-bytes",
    expectedObservable: "The selected Background colour fills the exported PNG corners.",
    fixture: "calm blob",
    id: "output.background-color",
    kind: "control",
    target: T.background,
    userAction: "Change Background colour and inspect decoded export corners.",
  },
  {
    automated: true,
    automatedTestName: "ferro image format options remain selectable",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: export.image.format" },
    componentType: "select",
    evidence: "product-output",
    expectedObservable: "PNG and JPG remain available image formats.",
    fixture: "image export settings",
    id: "output.image-format",
    kind: "control",
    optionCoverage: ["png", "jpg"],
    target: "export.image.format",
    userAction: "Select PNG and JPG.",
  },
  {
    automated: true,
    automatedTestName: "ferro image resolution options remain selectable",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: export.image.resolution" },
    componentType: "select",
    evidence: "product-output",
    expectedObservable: "2K, 4K and 8K remain available image resolutions.",
    fixture: "image export settings",
    id: "output.image-resolution",
    kind: "control",
    optionCoverage: ["2k", "4k", "8k"],
    target: "export.image.resolution",
    userAction: "Select 2K, 4K and 8K.",
  },
  {
    actionCoverage: FERRO_FOOTER_ACTIONS,
    automated: true,
    automatedTestName: "ferro image export renders the fluid at the selected resolution",
    browser: { budget: "extended-io", file: spec, testName: "browser acceptance: export image" },
    componentType: "panelActions",
    evidence: "exported-bytes",
    exportArtifactCoverage: "all-required-image-export-behavior",
    expectedObservable: "PNG and JPG exports decode at the selected size with the black fluid in the centre.",
    fixture: "calm blob export",
    id: "output.image-export",
    kind: "control",
    // The runtime footer control takes the first footer control's target (the loop exports).
    target: T.loopExports,
    userAction: "Export PNG and JPG at 2K and inspect decoded pixels.",
  },
  {
    automated: true,
    automatedTestName: "ferro video format options remain selectable",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: export.video.format" },
    componentType: "select",
    evidence: "product-output",
    expectedObservable: "MP4 and WebM remain available video formats.",
    fixture: "video export settings",
    id: "output.video-format",
    kind: "control",
    optionCoverage: ["mp4", "webm"],
    target: "export.video.format",
    userAction: "Select MP4 and WebM.",
  },
  {
    automated: true,
    automatedTestName: "ferro video resolution options remain selectable",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: export.video.resolution" },
    componentType: "select",
    evidence: "product-output",
    expectedObservable: "Current and 4K remain available video resolutions.",
    fixture: "video export settings",
    id: "output.video-resolution",
    kind: "control",
    optionCoverage: ["current", "4k"],
    target: "export.video.resolution",
    userAction: "Select Current and 4K.",
  },
  {
    actionCoverage: FERRO_FOOTER_ACTIONS,
    automated: true,
    automatedTestName: "ferro video export encodes the seamless loop",
    browser: { budget: "extended-io", file: spec, testName: "browser acceptance: export video" },
    componentType: "panelActions",
    evidence: "exported-bytes",
    exportArtifactCoverage: "all-required-video-export-behavior",
    expectedObservable: "MP4/WebM loops decode with the timeline duration at 30 FPS and changing fluid frames.",
    fixture: "beat-driven spiky blob loop",
    id: "output.video-export",
    kind: "control",
    // The runtime footer control takes the first footer control's target (the loop exports).
    target: T.loopExports,
    userAction: "Export a short loop in both formats and inspect packets and decoded frames.",
  },
  {
    automated: true,
    automatedTestName: "ferro timeline loop is seamless and forward-only",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: timeline" },
    componentType: "timeline",
    evidence: "timeline-output",
    expectedObservable:
      "Scrubbing changes the fluid, the end frame matches the start frame, and the seam holds after a duration edit.",
    fixture: "4 second morphing loop",
    id: "stage.timeline",
    kind: "runtime",
    target: "timeline.playback",
    timelineCoverage: "playback",
    timelineLoopProof: {
      direction: "forward-only",
      durationChange: "reproved-after-edit",
      reversePlayback: "forbidden",
      seam: "first-last-match",
    },
    timelinePlaybackCoverage: "all-playback-behavior",
    userAction: "Scrub, play, pause, resume and edit the duration.",
  },
  {
    automated: true,
    automatedTestName: "ferro preview coalesces work during viewport pan",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: viewport pan" },
    componentType: "canvas viewport",
    evidence: "viewport-side-effect",
    expectedObservable: "Panning moves the artboard without re-rendering and resumes playback rendering afterwards.",
    fixture: "playing calm blob",
    id: "stage.viewport",
    interactionId: "viewport-pan",
    kind: "runtime",
    target: "canvas.setOffset",
    userAction: "Space-drag the canvas while playing.",
  },
  {
    automated: true,
    automatedTestName: "ferro preview coalesces work during viewport zoom",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: viewport zoom" },
    componentType: "canvas viewport",
    evidence: "viewport-side-effect",
    expectedObservable: "Zooming scales the artboard and playback rendering resumes.",
    fixture: "playing calm blob",
    id: "stage.viewport-zoom",
    interactionId: "viewport-zoom",
    kind: "runtime",
    target: "canvas.setViewport",
    userAction: "Ctrl+wheel zoom the canvas while playing.",
  },
  {
    automated: true,
    automatedTestName: "ferro scene keeps renderer identity across Infinity",
    browser: { budget: "standard", file: spec, testName: "browser acceptance: canvas.infinity" },
    componentType: "canvas",
    evidence: "viewport-side-effect",
    expectedObservable: "Infinity removes only the artboard clip; the fluid frame, renderer and backing stay continuous.",
    fixture: "calm blob",
    id: "stage.infinity-mode",
    infinityCanvasCoverage: "mode-continuity-and-restoration",
    kind: "runtime",
    target: "canvas.infinity",
    userAction: "Toggle Infinity canvas on and off.",
  },
  {
    automated: true,
    automatedTestName: "ferro export keeps the camera frame across Infinity",
    browser: { budget: "extended-io", file: spec, testName: "browser acceptance: infinity export" },
    componentType: "canvas",
    evidence: "exported-bytes",
    expectedObservable: "Infinity PNG export keeps the camera frame dimensions and pixels.",
    fixture: "calm blob",
    id: "output.infinity-export",
    infinityCanvasCoverage: "scene-bounds-image-export",
    kind: "runtime",
    target: "canvas.infinity",
    userAction: "Export PNG in finite and Infinity modes and compare.",
  },
  {
    automated: true,
    automatedTestName: "ferro video export keeps the saved artboard across Infinity",
    browser: { budget: "extended-io", file: spec, testName: "browser acceptance: infinity video export" },
    componentType: "canvas",
    evidence: "exported-bytes",
    expectedObservable: "Infinity video export keeps the saved artboard dimensions, duration and decoded frames.",
    fixture: "beat-driven blob loop",
    id: "output.infinity-video-export",
    infinityCanvasCoverage: "scene-bounds-video-export",
    kind: "runtime",
    target: "canvas.infinity",
    userAction: "Export video in finite and Infinity modes and compare.",
  },
];

function specFileFor(id: string): `e2e/${string}.spec.ts` {
  if (id.startsWith("stage.")) return "e2e/product-stage.spec.ts";
  if (id.startsWith("output.")) return "e2e/product-output.spec.ts";
  return spec;
}

export const appAcceptance: readonly ToolcraftComponentAcceptance[] = ferroAcceptance.map((row) =>
  row.browser && row.browser.file === spec
    ? { ...row, browser: { ...row.browser, file: specFileFor(row.id) } }
    : row,
);
