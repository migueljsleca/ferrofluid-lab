import {
  registerToolcraftRendererPipeline,
  type ToolcraftRendererPipelinePassContract,
} from "@/toolcraft/runtime";

import type { FerroScene } from "./ferro-scene";
import { FERRO_TARGETS as T } from "./ferro-params";

type FerroPasses = {
  "export-render": ToolcraftRendererPipelinePassContract<void>;
  "export-scene": ToolcraftRendererPipelinePassContract<
    FerroScene,
    FerroScene,
    readonly [string]
  >;
  "preview-render": ToolcraftRendererPipelinePassContract<void>;
  "preview-scene": ToolcraftRendererPipelinePassContract<
    FerroScene,
    FerroScene,
    readonly [string]
  >;
};

/** Continuous product parameters edited by dragging (sliders, orbit gizmo). */
export const FERRO_DRAG_TARGETS = [
  T.baseShape,
  T.shapeBlend,
  T.shapeRoundness,
  T.size,
  T.wobble,
  T.frequency,
  T.detail,
  T.morph,
  T.lobes,
  T.dropletCount,
  T.dropletSize,
  T.dropletSpread,
  T.spikeAmount,
  T.spikeCount,
  T.spikeHeight,
  T.spikeSharpness,
  T.spikeSoftness,
  T.meltArms,
  T.meltArmLength,
  T.meltBulbs,
  T.meltDrips,
  T.meltHoles,
  T.meltHoleSize,
  T.meltThickness,
  T.meltIrregularity,
  T.meltPieces,
  T.meltSeed,
  T.thornStrokes,
  T.thornLength,
  T.thornCurl,
  T.thornThickness,
  T.thornSharpness,
  T.thornSideThorns,
  T.thornDroplets,
  T.thornWrap,
  T.thornScribble,
  T.thornSeed,
  T.wrapHeight,
  T.wrapRadius,
  T.wrapTiers,
  T.wrapTurns,
  T.wrapBarbs,
  T.wrapDrips,
  T.wrapDroplets,
  T.wrapThickness,
  T.wrapGap,
  T.wrapSeed,
  T.wrapSubjectSize,
  T.spikeCoverage,
  T.magnetAngle,
  T.spikeJitter,
  T.spikeMotion,
  T.bpm,
  T.sensitivity,
  T.smoothing,
  T.pose,
  T.distance,
  T.fov,
  T.spin,
  T.gloss,
  T.keyLight,
  T.rimLight,
  T.grain,
] as const;

/** Discrete product changes: selectors, switches, colours, presets, media. */
export const FERRO_CHANGE_TARGETS = [
  T.mode,
  T.presets,
  T.randomize,
  T.audioEnabled,
  T.audioSource,
  T.audioFile,
  T.wrapSubject,
  T.wrapLayer,
  T.autoRotate,
  T.cropToObject,
  T.quality,
  T.fluidColor,
  T.rimColor,
  T.backdrop,
  T.transparentLoop,
  T.includeBackground,
  T.background,
  "canvas.infinity",
  "canvas.aspectRatio",
  "canvas.size.width",
  "canvas.size.height",
] as const;

const previewBounds = {
  kind: "intrinsic",
  reason:
    "The perspective camera frustum defines the rendered frame: the product is the camera image of the 3D scene, so nothing exists outside the frame rectangle.",
} as const;

export const ferroPipelineRegistration =
  registerToolcraftRendererPipeline<FerroPasses>()({
    interactionInvalidation: [
      {
        interaction: "initial-render",
        invalidates: ["preview-scene", "preview-render"],
        targets: ["canvas.initial-render"],
      },
      {
        interaction: "control-drag",
        invalidates: ["preview-render"],
        mustNotInvalidate: ["preview-scene"],
        retainedAccesses: ["preview-scene"],
        targets: FERRO_DRAG_TARGETS,
      },
      {
        interaction: "control-change",
        invalidates: ["preview-render"],
        mustNotInvalidate: ["preview-scene"],
        retainedAccesses: ["preview-scene"],
        targets: FERRO_CHANGE_TARGETS,
      },
      {
        interaction: "timeline-playback",
        invalidates: ["preview-render"],
        mustNotInvalidate: ["preview-scene"],
        retainedAccesses: ["preview-scene"],
        targets: ["timeline.time"],
      },
      {
        interaction: "timeline-scrub",
        invalidates: ["preview-render"],
        mustNotInvalidate: ["preview-scene"],
        retainedAccesses: ["preview-scene"],
        targets: ["timeline.time"],
      },
      {
        interaction: "viewport-drag",
        invalidates: [],
        mustNotInvalidate: ["preview-scene", "preview-render"],
        targets: ["canvas.viewport.offset"],
      },
      {
        interaction: "viewport-zoom",
        invalidates: [],
        mustNotInvalidate: ["preview-scene", "preview-render"],
        targets: ["canvas.viewport.zoom"],
      },
      {
        interaction: "export",
        invalidates: ["export-render"],
        mustNotInvalidate: ["preview-scene"],
        retainedAccesses: ["export-scene"],
        targets: ["actions.output"],
      },
    ],
    passes: [
      {
        cacheKey: ["renderer.preview-scene"],
        cost: { dimensions: [], frequency: "once", relationship: "constant" },
        gpu: {
          resources: "sampled-textures",
          stage: "render",
          state: "stateless",
          surfaces: ["preview"],
        },
        id: "preview-scene",
        inputs: ["renderer.preview-scene"],
        invalidatedBy: ["renderer.preview-scene"],
        kind: "preprocess",
        lifecycle: { cache: "retained-resource", resourceScope: "renderer" },
        output: "intermediate",
        quality: "full",
        runsOn: "gpu",
        sceneBounds: previewBounds,
      },
      {
        cost: {
          dimensions: ["preview-pixels"],
          frequency: "frame",
          relationship: "linear",
        },
        gpu: {
          resources: "sampled-textures",
          stage: "render",
          state: "stateless",
          surfaces: ["preview"],
        },
        id: "preview-render",
        inputs: [
          "preview-scene",
          "product.values",
          "timeline.time",
          "canvas.backing.width",
          "canvas.backing.height",
        ],
        invalidatedBy: [
          "product.values",
          "timeline.time",
          "canvas.backing.width",
          "canvas.backing.height",
        ],
        kind: "composite",
        lifecycle: { cache: "none", resourceScope: "call" },
        output: "preview",
        quality: "retina",
        runsOn: "gpu",
        sceneBounds: previewBounds,
      },
      {
        cacheKey: ["renderer.export-scene"],
        cost: { dimensions: [], frequency: "once", relationship: "constant" },
        gpu: {
          resources: "sampled-textures",
          stage: "render",
          state: "stateless",
          surfaces: ["export"],
        },
        id: "export-scene",
        inputs: ["renderer.export-scene"],
        invalidatedBy: ["renderer.export-scene"],
        kind: "preprocess",
        lifecycle: { cache: "retained-resource", resourceScope: "renderer" },
        output: "intermediate",
        quality: "full",
        runsOn: "gpu",
        sceneBounds: previewBounds,
      },
      {
        cost: {
          dimensions: ["export-pixels"],
          frequency: "batch",
          relationship: "linear",
        },
        gpu: {
          resources: "sampled-textures",
          stage: "render",
          state: "stateless",
          surfaces: ["export"],
        },
        id: "export-render",
        inputs: ["export-scene", "product.values", "timeline.time", "export.frame"],
        invalidatedBy: ["product.values", "timeline.time", "export.frame"],
        kind: "export",
        lifecycle: { cache: "none", resourceScope: "call" },
        output: "export",
        quality: "export",
        runsOn: "gpu",
      },
    ],
    runtimeId: "ferrofluid-lab-three-v1",
  });

export const ferroPreviewScenePass = ferroPipelineRegistration.getPass("preview-scene");
export const ferroPreviewRenderPass = ferroPipelineRegistration.getPass("preview-render");
export const ferroExportScenePass = ferroPipelineRegistration.getPass("export-scene");
export const ferroExportRenderPass = ferroPipelineRegistration.getPass("export-render");
