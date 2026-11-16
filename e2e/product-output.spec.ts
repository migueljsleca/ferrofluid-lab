import type { Download, Locator, Page } from "@playwright/test";

import { appAcceptance } from "../src/app/app-acceptance-data";
import { FERRO_TARGETS as T } from "../src/app/ferro/ferro-params";
import {
  expectToolcraftImageExportArtifact,
  expectToolcraftVideoExportArtifact,
} from "./browser-media-export-evidence";
import {
  expectToolcraftBackgroundOutputSemantics,
  type ToolcraftBackgroundPreviewObservation,
} from "./browser-background-output-evidence";
import {
  expectToolcraftInfinityCanvasBackgroundEvidence,
  expectToolcraftInfinityCanvasImageExportEvidence,
  expectToolcraftInfinityCanvasModeEvidence,
  expectToolcraftInfinityCanvasVideoExportEvidence,
  observeInfinityCanvas,
  observeInfinityCanvasBackground,
} from "./browser-infinity-canvas-evidence";
import {
  expectToolcraftOrientationAxisDrag,
  expectToolcraftOrientationAxisSnap,
  expectToolcraftOrientationCanvasMissPan,
  expectToolcraftOrientationModelDrag,
  expectToolcraftOrientationUndoReset,
  type ToolcraftOrientationBrowserObservation,
} from "./browser-orientation-gizmo-evidence-helpers";
import {
  createToolcraftBrowserProofSession,
  readToolcraftBrowserObservation,
} from "./browser-proof-session";
import { expectExportExcludesCanvasHandles } from "./canvas-handle-helpers";
import { expectToolcraftStandardTimelinePlayback } from "./browser-standard-timeline-evidence";
import { inspectToolcraftImageDownload } from "./image-artifact-inspection";
import { inspectToolcraftVideoDownload } from "./video-artifact-inspection";
import {
  expectToolcraftMediaLifecycle,
  expectToolcraftViewportSideEffect,
  type ToolcraftMediaLifecycleObservation,
  type ToolcraftViewportObservation,
} from "./browser-state-evidence-helpers";
import { expectToolcraftProductObservableToChange } from "./product-observable-helpers";
import {
  backgroundRgba,
  chooseSegment,
  clickSwitch,
  controlByTarget,
  createKickWav,
  exportStill,
  exportVideo,
  FERRO_CANVAS,
  openFerro,
  openForVideo,
  scrubTo,
  selectExportOption,
  setColor,
  setDuration,
  setInfinity,
  setSliderToEnd,
  waitForFreshFrame,
} from "./product-ferro-support";
import { expect, test } from "./toolcraft-product-test";

async function expectStillExport(
  page: Page,
  format: "PNG" | "JPG",
  extraRequirements: readonly { requirementId: string; target: string }[] = [],
): Promise<void> {
  await selectExportOption(page, "export.image.format", format);
  const label = format === "PNG" ? "Export PNG" : "Export JPG";
  const probe = await inspectToolcraftImageDownload({
    backgroundRgba,
    download: await exportStill(page, label),
    page,
  });
  const bounds = probe.inspection.nonBackgroundBounds;
  if (!bounds) throw new Error("Probe export contained no fluid pixels.");
  const size = Math.round(Math.sqrt(probe.observation.normalizedPixels.length / 4));
  const cx = Math.min(size - 1, Math.floor((bounds.x + bounds.width / 2) * size));
  const cy = Math.min(size - 1, Math.floor((bounds.y + bounds.height / 2) * size));
  const offset = (cy * size + cx) * 4;
  const center = Array.from(probe.observation.normalizedPixels.subarray(offset, offset + 4)) as [
    number,
    number,
    number,
    number,
  ];
  const session = await createToolcraftBrowserProofSession(page);
  await expectToolcraftImageExportArtifact(
    session.targetAction("actions.output", (actionPage) => exportStill(actionPage, label)),
    {
      additionalArtifactRequirements: extraRequirements,
      backgroundRgba,
      expectedBounds: bounds,
      expectedHeight: probe.inspection.height,
      expectedMediaType: format === "PNG" ? "image/png" : "image/jpeg",
      expectedPixels: [
        { rgba: center, xRatio: (cx + 0.5) / size, yRatio: (cy + 0.5) / size },
        { rgba: backgroundRgba, xRatio: 0.02, yRatio: 0.02 },
      ],
      expectedWidth: probe.inspection.width,
      page,
      requirementId: "output.image-export",
    },
  );
  expect(Math.max(probe.inspection.width, probe.inspection.height)).toBe(2048);
}

test("browser acceptance: export image", async ({ page }) => {
  await openFerro(page);
  await selectExportOption(page, "export.image.resolution", "2K");
  await expectStillExport(page, "PNG", [
    { requirementId: "output.image-format", target: "export.image.format" },
    { requirementId: "output.image-resolution", target: "export.image.resolution" },
  ]);
});

test("browser acceptance: export.image.format", async ({ page }) => {
  await openFerro(page);
  await selectExportOption(page, "export.image.resolution", "2K");
  await selectExportOption(page, "export.image.format", "JPG");
  await expect(page.getByRole("button", { name: "Export JPG" })).toBeVisible();
  await expectStillExport(page, "PNG", [
    { requirementId: "output.image-format", target: "export.image.format" },
  ]);
});

test("browser acceptance: export.image.resolution", async ({ page }) => {
  await openFerro(page);
  for (const option of ["8K", "4K", "2K"]) {
    await selectExportOption(page, "export.image.resolution", option);
  }
  await expectStillExport(page, "PNG", [
    { requirementId: "output.image-resolution", target: "export.image.resolution" },
  ]);
});

async function expectVideo(
  page: Page,
  format: "MP4" | "WebM",
  extraRequirements: readonly { requirementId: string; target: string }[],
): Promise<void> {
  await selectExportOption(page, "export.video.format", format);
  const label = `Export ${format}`;
  const durationSeconds = 1;
  const frames = Math.round(durationSeconds * 30);
  const schedule = Array.from({ length: frames }, (_, index) => ({
    durationSeconds: 1 / 30,
    index,
    timeSeconds: index / 30,
  }));
  const probe = await inspectToolcraftVideoDownload({
    backgroundRgba,
    download: await exportVideo(page, label),
    page,
    schedule,
  });
  const samples = probe.sampleTimes.map((timeSeconds, index) => {
    const observation = probe.observations[index];
    if (!observation?.nonBackgroundBounds) throw new Error("Video sample contained no fluid.");
    const bounds = observation.nonBackgroundBounds;
    const size = Math.round(Math.sqrt(observation.normalizedPixels.length / 4));
    const cx = Math.min(size - 1, Math.floor((bounds.x + bounds.width / 2) * size));
    const cy = Math.min(size - 1, Math.floor((bounds.y + bounds.height / 2) * size));
    const offset = (cy * size + cx) * 4;
    const rgba = Array.from(observation.normalizedPixels.subarray(offset, offset + 4)) as [
      number,
      number,
      number,
      number,
    ];
    return { pixels: [{ rgba, xRatio: (cx + 0.5) / size, yRatio: (cy + 0.5) / size }], timeSeconds };
  });
  const session = await createToolcraftBrowserProofSession(page);
  await expectToolcraftVideoExportArtifact(
    session.targetAction("actions.output", (actionPage) => exportVideo(actionPage, label)),
    {
      additionalArtifactRequirements: extraRequirements,
      animated: true,
      backgroundRgba,
      expectedDurationSeconds: durationSeconds,
      expectedHeight: probe.inspection.height,
      expectedMediaType: format === "MP4" ? "video/mp4" : "video/webm",
      expectedSamples: samples,
      expectedWidth: probe.inspection.width,
      page,
      requirementId: "output.video-export",
      schedule,
    },
  );
}

test("browser acceptance: export video", async ({ page }) => {
  await openForVideo(page);
  await expectVideo(page, "MP4", [
    { requirementId: "output.video-format", target: "export.video.format" },
    { requirementId: "output.video-resolution", target: "export.video.resolution" },
  ]);
});

test("browser acceptance: export.video.format", async ({ page }) => {
  await openForVideo(page);
  await selectExportOption(page, "export.video.format", "WebM");
  await expect(page.getByRole("button", { name: "Export WebM" })).toBeVisible();
  await selectExportOption(page, "export.video.format", "MP4");
  await expect(page.getByRole("button", { name: "Export MP4" })).toBeVisible();
});

test("browser acceptance: export.video.resolution", async ({ page }) => {
  await openForVideo(page);
  await selectExportOption(page, "export.video.resolution", "4K");
  await selectExportOption(page, "export.video.resolution", "Current");
});

/* ---------------- Background ---------------- */

test("browser acceptance: appearance.background", async ({ page }) => {
  await openFerro(page);
  await selectExportOption(page, "export.image.resolution", "2K");
  await setColor(controlByTarget(page, T.background), "#1ED760");
  const green = [30, 215, 96, 255] as const;
  const probe = await inspectToolcraftImageDownload({
    backgroundRgba: green,
    download: await exportStill(page, "Export PNG"),
    page,
  });
  const bounds = probe.inspection.nonBackgroundBounds;
  if (!bounds) throw new Error("No fluid pixels in export.");
  const size = Math.round(Math.sqrt(probe.observation.normalizedPixels.length / 4));
  const cx = Math.min(size - 1, Math.floor((bounds.x + bounds.width / 2) * size));
  const cy = Math.min(size - 1, Math.floor((bounds.y + bounds.height / 2) * size));
  const offset = (cy * size + cx) * 4;
  const center = Array.from(probe.observation.normalizedPixels.subarray(offset, offset + 4)) as [number, number, number, number];
  const session = await createToolcraftBrowserProofSession(page);
  await expectToolcraftImageExportArtifact(
    session.targetAction("actions.output", (actionPage) => exportStill(actionPage, "Export PNG")),
    {
      backgroundRgba: green,
      expectedBounds: bounds,
      expectedHeight: probe.inspection.height,
      expectedMediaType: "image/png",
      expectedPixels: [
        { rgba: center, xRatio: (cx + 0.5) / size, yRatio: (cy + 0.5) / size },
        { rgba: green, xRatio: 0.02, yRatio: 0.02 },
      ],
      expectedWidth: probe.inspection.width,
      page,
      requirementId: "output.background-color",
    },
  );
});

test("browser acceptance: export.includeBackground", async ({ page }) => {
  await openFerro(page);
  await selectExportOption(page, "export.image.resolution", "2K");
  await setDuration(page, 1);
  await chooseSegment(controlByTarget(page, T.quality), "Draft");
  // Background defaults to off (ferro-024); the recipe starts from included.
  await clickSwitch(controlByTarget(page, T.includeBackground));
  const infinite = await observeInfinityCanvasBackground(page);
  const session = await createToolcraftBrowserProofSession(page);
  const preview = session.observe<ToolcraftBackgroundPreviewObservation>((root) => {
    const toggle = root.querySelector('[data-toolcraft-control-target="export.includeBackground"] [role="switch"]');
    const checked = toggle?.getAttribute("aria-checked") === "true";
    return { backgroundVisible: checked, outputSignature: checked ? "background-fill" : "background-clear" };
  });
  const schedule = Array.from({ length: 30 }, (_, index) => ({
    durationSeconds: 1 / 30,
    index,
    timeSeconds: index / 30,
  }));
  await expectToolcraftBackgroundOutputSemantics(
    preview,
    session.controlAction(T.includeBackground, (control) => clickSwitch(control)),
    { backgroundVisible: false, outputSignature: "background-clear" },
    session.targetAction("actions.output", (actionPage) => exportStill(actionPage, "Export PNG")),
    async (download) => {
      const inspected = await inspectToolcraftImageDownload({
        backgroundRgba: [0, 0, 0, 0],
        download,
        page,
      });
      return {
        ...inspected.inspection,
        backgroundAlpha: inspected.observation.normalizedPixels[3] ?? 255,
      };
    },
    {
      requirementId: "output.background-inclusion",
      video: {
        exportArtifact: session.targetAction("actions.output", (actionPage) => exportVideo(actionPage, "Export MP4")),
        inspectArtifact: async (download) => {
          const inspected = await inspectToolcraftVideoDownload({
            backgroundRgba,
            download,
            page,
            schedule,
          });
          const first = inspected.observations[0]?.normalizedPixels;
          const corner = first ? Array.from(first.subarray(0, 4)) : [0, 0, 0, 0];
          const distance = Math.hypot(corner[0] - 244, corner[1] - 244, corner[2] - 242);
          return { ...inspected.inspection, backgroundIncluded: distance < 24 };
        },
      },
    },
  );
  const excluded = await observeInfinityCanvasBackground(page);
  await clickSwitch(controlByTarget(page, T.includeBackground));
  const restored = await observeInfinityCanvasBackground(page);
  await expectToolcraftInfinityCanvasBackgroundEvidence(
    { backgroundExcluded: excluded, backgroundRestored: restored, infinite },
    {
      expectedBackgroundColor: "#F2EEEA",
      requirementId: "output.background-inclusion",
      target: T.includeBackground,
    },
  );
});

test("browser acceptance: infinity export", async ({ page }) => {
  await openFerro(page);
  await selectExportOption(page, "export.image.resolution", "2K");
  await setInfinity(page, false);
  const finite = await inspectToolcraftImageDownload({ backgroundRgba, download: await exportStill(page, "Export PNG"), page });
  await setInfinity(page, true);
  // Crop to object: Infinity exports the tight product rect at the 2K long edge.
  const rect = (await observeInfinityCanvas(page)).productScene.worldRect;
  if (!rect) throw new Error("Infinity product rect is unavailable.");
  const longEdge = Math.max(rect.width, rect.height);
  const infiniteSize = {
    height: rect.height >= rect.width ? 2048 : Math.round((rect.height * 2048) / longEdge),
    width: rect.width > rect.height ? 2048 : Math.round((rect.width * 2048) / longEdge),
  };
  const infinite = await inspectToolcraftImageDownload({ backgroundRgba, download: await exportStill(page, "Export PNG"), page });
  await expectToolcraftInfinityCanvasImageExportEvidence(
    { finite: finite.inspection, infinite: infinite.inspection },
    {
      expectedSize: { finite: { height: 1152, width: 2048 }, infinite: infiniteSize },
      requirementId: "output.infinity-export",
      target: "canvas.infinity",
    },
  );
});

test("browser acceptance: infinity video export", async ({ page }) => {
  await openForVideo(page);
  const schedule = Array.from({ length: 30 }, (_, index) => ({ durationSeconds: 1 / 30, index, timeSeconds: index / 30 }));
  await setInfinity(page, false);
  const finite = await inspectToolcraftVideoDownload({ backgroundRgba, download: await exportVideo(page, "Export MP4"), page, schedule });
  await setInfinity(page, true);
  const infinite = await inspectToolcraftVideoDownload({ backgroundRgba, download: await exportVideo(page, "Export MP4"), page, schedule });
  await expectToolcraftInfinityCanvasVideoExportEvidence(
    { finite: finite.inspection, infinite: infinite.inspection },
    {
      expectedSize: { height: finite.inspection.height, width: finite.inspection.width },
      requirementId: "output.infinity-video-export",
      target: "canvas.infinity",
    },
  );
});

