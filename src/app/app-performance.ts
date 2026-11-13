import {
  defineToolcraftPerformance,
  type ToolcraftEnvelopePerformanceConfig,
} from "@/toolcraft/runtime";

import { ferroPipelineRegistration } from "./ferro/ferro-pipeline";
import {
  createFerroPerformanceScenarios,
  deriveFerroPerformancePaths,
  ferroFixtureAdapters,
  ferroWorkloadEnvelope,
} from "./ferro/ferro-workload";

const threeSurface = { backend: "webgl", provider: "three" } as const;

const basePerformance = defineToolcraftPerformance({
  fixtureAdapters: ferroFixtureAdapters,
  rendererPipeline: ferroPipelineRegistration,
  rendererStrategy: "webgl",
  rendererTechnique: {
    exportRenderer: "webgl",
    fidelityRisks: [
      "Spike sharpness is limited by the fixed vertex density of the displaced sphere and disc meshes.",
      "Microphone input is live-only; exports use the last live levels, beat or analysed-file envelopes.",
    ],
    gpu: { export: threeSurface, preview: threeSurface },
    intentionalRasterizationReason:
      "The product is a physically shaded 3D render; glossy reflections only exist as raster output.",
    layers: [
      {
        content: ["shader"],
        exportMode: "included",
        id: "ferrofluid",
        kind: "product-foreground",
        primitiveCount: "high",
        renderer: "webgl",
        uiSelector: "canvas[data-ferro-canvas]",
      },
    ],
    performanceRisks: [
      "Retina backing at Resolution scale 2 multiplies fragment shading of the clearcoat material.",
      "Finite-difference normals evaluate the displacement three times per vertex.",
    ],
    previewExportDifferenceReason:
      "Preview renders into the live canvas; export renders the same scene and shader into a retained offscreen Three renderer at the artifact size (2x supersampled up to 4K) and draws it into the runtime context.",
    previewRenderer: "webgl",
    productRepresentation: "pixel",
    rendererStrategy: "webgl",
    sourceRepresentation: "procedural-data",
    whyNotAlternativeStrategies: [
      "Canvas 2D cannot shade a displaced glossy 3D surface.",
      "SVG cannot represent physically based reflections.",
      "WebGPU/VGPU is not needed: every pass is a stateless render pass with no compute, storage or feedback.",
    ],
  },
  scenarios: [],
  usesCustomRenderer: true,
  workloadEnvelope: ferroWorkloadEnvelope,
} satisfies ToolcraftEnvelopePerformanceConfig);

export const appPerformance = defineToolcraftPerformance({
  ...basePerformance,
  scenarios: createFerroPerformanceScenarios(basePerformance),
});

export const appPerformancePaths = deriveFerroPerformancePaths(appPerformance);
export { ferroPipelineRegistration as appRendererPipelineRegistration };
