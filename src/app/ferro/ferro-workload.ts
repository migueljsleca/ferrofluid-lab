import {
  defineToolcraft,
  defineToolcraftDiscreteFixtureAdapter,
  defineToolcraftFixtureAdapter,
  deriveToolcraftPerformancePaths,
  type ToolcraftEnvelopePerformanceConfig,
  type ToolcraftPerformanceScenario,
} from "@/toolcraft/runtime";

import { appIdentity } from "../app-identity";

/** Default: 1920x1080 frame x DPR 1 x Balanced quality (0.75). */
export const FERRO_DEFAULT_PREVIEW_PIXELS = 1_166_400;
/** Enforced preview ceiling (8192² backing, the runtime artifact limit). */
export const FERRO_MAX_INTERACTIVE_PIXELS = 67_108_864;
/** 8K long edge at 16:9 = 8192 x 4608. */
export const FERRO_MAX_EXPORT_PIXELS = 37_748_736;

export type FerroPreviewPixelFixture = Readonly<{
  backingHeight: number;
  backingWidth: number;
  canvasHeight: number;
  canvasWidth: number;
  renderScale: 2;
}>;

function createPreviewPixelFixture(value: number): FerroPreviewPixelFixture {
  const whole = Math.round(value);
  if (!Number.isSafeInteger(whole) || Math.abs(whole - value) > 1e-6 || whole <= 0) {
    throw new Error(`Preview pixels must be a positive whole count, received ${value}.`);
  }
  for (let backingWidth = 8_192; backingWidth >= 2; backingWidth -= 2) {
    const backingHeight = whole / backingWidth;
    if (
      Number.isSafeInteger(backingHeight) &&
      backingHeight >= 2 &&
      backingHeight <= 8_192 &&
      backingHeight % 2 === 0
    ) {
      return Object.freeze({
        backingHeight,
        backingWidth,
        canvasHeight: backingHeight / 2,
        canvasWidth: backingWidth / 2,
        renderScale: 2,
      });
    }
  }
  throw new Error(`Preview pixel count ${value} has no exact render-scale-2 canvas fixture.`);
}

const previewPixelFixture = defineToolcraftFixtureAdapter<FerroPreviewPixelFixture>({
  apply: createPreviewPixelFixture,
  dimensionId: "preview-pixels",
  observe: ({ backingHeight, backingWidth }) => backingHeight * backingWidth,
});

const exportLongEdgeFixture = defineToolcraftDiscreteFixtureAdapter({
  dimensionId: "export-long-edge",
  domain: {
    kind: "schema-options",
    optionValues: ["2k", "4k", "8k"],
    target: "export.image.resolution",
  },
  entries: [
    { appliedValue: "2k", value: 2_048 },
    { appliedValue: "4k", value: 4_096 },
    { appliedValue: "8k", value: 8_192 },
  ],
});

const exportPixelFixture = defineToolcraftDiscreteFixtureAdapter({
  dimensionId: "export-pixels",
  domain: {
    attestation:
      "The three image resolutions on the default 16:9 camera frame exhaust the reachable exported pixel counts.",
    inputs: ["export-long-edge"],
    kind: "derived",
  },
  entries: [
    { appliedValue: "2k", value: 2_359_296 },
    { appliedValue: "4k", value: 9_437_184 },
    { appliedValue: "8k", value: FERRO_MAX_EXPORT_PIXELS },
  ],
});

export const ferroFixtureAdapters = {
  dimensions: {
    "export-long-edge": exportLongEdgeFixture,
    "export-pixels": exportPixelFixture,
    "preview-pixels": previewPixelFixture,
  },
};

export const ferroWorkloadEnvelope = {
  dimensions: [
    {
      defaultValue: FERRO_DEFAULT_PREVIEW_PIXELS,
      id: "preview-pixels",
      interactiveMax: FERRO_MAX_INTERACTIVE_PIXELS,
      mapping: "direct",
      source: {
        kind: "runtime-state",
        path: "canvas.previewBackingPixels",
      },
      unit: "pixels",
    },
    {
      batchMax: 8_192,
      customMappingReason: "The image resolution option maps to its exact numeric long edge.",
      defaultValue: 4_096,
      id: "export-long-edge",
      mapping: "custom",
      source: { kind: "schema-target", target: "export.image.resolution" },
      unit: "pixels",
    },
    {
      batchMax: FERRO_MAX_EXPORT_PIXELS,
      defaultValue: 9_437_184,
      id: "export-pixels",
      mapping: "direct",
      source: { inputs: ["export-long-edge"], kind: "derived" },
      unit: "pixels",
    },
  ],
} satisfies ToolcraftEnvelopePerformanceConfig["workloadEnvelope"];

const rendererPathSchema = defineToolcraft({
  base: {
    canvas: { enabled: true },
    identity: appIdentity,
    panels: { controls: { sections: [], title: "Controls" } },
  },
  modules: [],
});

export function deriveFerroPerformancePaths(performance: ToolcraftEnvelopePerformanceConfig) {
  return deriveToolcraftPerformancePaths(rendererPathSchema, performance);
}

function getFerroScenarioLocator(
  path: Readonly<{ interaction: string; targets: readonly string[] }>,
): Readonly<Record<string, string>> {
  if (path.interaction === "control-drag") return { controlLabel: "Size" };
  if (path.interaction === "control-change") {
    return { uiSelector: '[data-toolcraft-control-target="fluid.mode"]' };
  }
  if (path.interaction === "timeline-playback" || path.interaction === "timeline-scrub") {
    return { uiSelector: '[aria-label="Playback position"]' };
  }
  return {};
}

export function createFerroPerformanceScenarios(
  performance: ToolcraftEnvelopePerformanceConfig,
): ToolcraftPerformanceScenario[] {
  return deriveFerroPerformancePaths(performance).map((path): ToolcraftPerformanceScenario => {
    const common = {
      automated: true,
      automatedTestName: `perf: ferro ${path.id}`,
      browser: true,
      browserTestName: `browser perf: ferro ${path.id}`,
      coversTargets: path.targets,
      expectedObservable: `The ${path.interaction} path keeps the full-quality ferrofluid preview live.`,
      fixture: "ferrofluid performance fixture",
      id: `ferro-${path.id}`,
      pathId: path.id,
      ...(path.targets.length === 1 ? { target: path.targets[0] } : {}),
    };
    if (path.interaction === "export") {
      return {
        ...common,
        actionValue: "export.png",
        completionEvidence: "download",
        controlLabel: "Export PNG",
        interaction: "export",
      };
    }
    return { ...common, ...getFerroScenarioLocator(path), interaction: path.interaction };
  });
}
