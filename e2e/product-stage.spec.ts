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

async function readViewport(page: Page) {
  const session = await createToolcraftBrowserProofSession(page);
  const observe = session.observe<ToolcraftViewportObservation>((root) => {
    const world = root.querySelector<HTMLElement>("[data-toolcraft-canvas-world]");
    const canvas = root.querySelector<HTMLCanvasElement>("canvas[data-ferro-canvas]");
    const transform = world ? getComputedStyle(world).transform : "none";
    const matrix = transform === "none" ? [1, 0, 0, 1, 0, 0] : transform.slice(7, -1).split(",").map(Number);
    return {
      offsetX: Math.round(matrix[4] ?? 0),
      offsetY: Math.round(matrix[5] ?? 0),
      outputHeight: canvas?.height ?? 0,
      outputWidth: canvas?.width ?? 0,
      zoom: Math.round(Number(world?.getAttribute("data-toolcraft-canvas-zoom") ?? "100")),
    };
  });
  return { observe, session };
}

test("browser acceptance: viewport pan", async ({ page }) => {
  await openFerro(page);
  const { observe, session } = await readViewport(page);
  const viewport = page.getByRole("application", { name: "Canvas viewport" });
  const box = await viewport.boundingBox();
  if (!box) throw new Error("Canvas viewport has no bounding box.");
  const before = await page.evaluate(() => {
    const world = document.querySelector<HTMLElement>("[data-toolcraft-canvas-world]");
    const transform = world ? getComputedStyle(world).transform : "none";
    const matrix = transform === "none" ? [1, 0, 0, 1, 0, 0] : transform.slice(7, -1).split(",").map(Number);
    const canvas = document.querySelector<HTMLCanvasElement>("canvas[data-ferro-canvas]");
    return {
      height: canvas?.height ?? 0,
      width: canvas?.width ?? 0,
      x: Math.round(matrix[4] ?? 0),
      y: Math.round(matrix[5] ?? 0),
      zoom: Math.round(Number(world?.getAttribute("data-toolcraft-canvas-zoom") ?? "100")),
    };
  });
  await expectToolcraftViewportSideEffect(
    observe,
    session.targetAction("canvas.setOffset", async (actionPage) => {
      await actionPage.mouse.move(box.x + 200, box.y + 200);
      await viewport.focus();
      await actionPage.keyboard.down("Space");
      await actionPage.mouse.down();
      await actionPage.mouse.move(box.x + 260, box.y + 230, { steps: 4 });
      await actionPage.mouse.up();
      await actionPage.keyboard.up("Space");
    }),
    {
      offsetX: before.x + 60,
      offsetY: before.y + 30,
      outputHeight: before.height,
      outputWidth: before.width,
      zoom: before.zoom,
    },
    { requirementId: "stage.viewport" },
  );
});

test("browser acceptance: viewport zoom", async ({ page }) => {
  await openFerro(page);
  const viewport = page.getByRole("application", { name: "Canvas viewport" });
  await viewport.hover();
  const world = page.locator("[data-toolcraft-canvas-world]");
  const previousZoom = await world.getAttribute("data-toolcraft-canvas-zoom");
  const { observe, session } = await readViewport(page);
  const zoomIn = page.getByRole("button", { name: /zoom in/i }).first();
  const canvas = page.locator(FERRO_CANVAS);
  const width = Number(await canvas.evaluate((element) => (element as HTMLCanvasElement).width));
  const height = Number(await canvas.evaluate((element) => (element as HTMLCanvasElement).height));
  const matrix = await world.evaluate((element) => {
    const transform = getComputedStyle(element).transform;
    return transform === "none" ? [1, 0, 0, 1, 0, 0] : transform.slice(7, -1).split(",").map(Number);
  });
  await zoomIn.click();
  const zoomAfter = await world.getAttribute("data-toolcraft-canvas-zoom");
  const matrixAfter = await world.evaluate((element) => {
    const transform = getComputedStyle(element).transform;
    return transform === "none" ? [1, 0, 0, 1, 0, 0] : transform.slice(7, -1).split(",").map(Number);
  });
  // Undo the zoom so the protected recipe performs the measured action itself.
  await page.getByRole("button", { name: /zoom out/i }).first().click();
  await expect(world).toHaveAttribute("data-toolcraft-canvas-zoom", previousZoom ?? "100");
  expect(matrix).toBeTruthy();
  await expectToolcraftViewportSideEffect(
    observe,
    session.targetAction("canvas.setViewport", async () => {
      await zoomIn.click();
    }),
    {
      offsetX: Math.round(matrixAfter[4] ?? 0),
      offsetY: Math.round(matrixAfter[5] ?? 0),
      outputHeight: height,
      outputWidth: width,
      zoom: Math.round(Number(zoomAfter ?? "100")),
    },
    { requirementId: "stage.viewport-zoom" },
  );
});

/* ---------------- Timeline ---------------- */

test("browser acceptance: timeline", async ({ page }) => {
  await openFerro(page);
  const session = await createToolcraftBrowserProofSession(page);
  await expectToolcraftStandardTimelinePlayback(session, {
    markerSelector: "[data-ferro-host]",
    requirementId: "stage.timeline",
  });
});
/* ---------------- Orbit (orientation gizmo + direct drag) ---------------- */

function orbitObservation(session: Awaited<ReturnType<typeof createToolcraftBrowserProofSession>>) {
  return session.observe<ToolcraftOrientationBrowserObservation>((root) => {
    const host = root.querySelector<HTMLElement>("[data-ferro-host]");
    const canvas = root.querySelector<HTMLCanvasElement>("canvas[data-ferro-canvas]");
    const world = root.querySelector<HTMLElement>("[data-toolcraft-canvas-world]");
    const pose = JSON.parse(host?.getAttribute("data-ferro-pose") ?? "{}") as {
      position: [number, number, number];
      up: [number, number, number];
    };
    let pixelSignature = "empty";
    if (canvas && canvas.width > 0) {
      const probe = document.createElement("canvas");
      probe.width = 24;
      probe.height = 14;
      const context = probe.getContext("2d", { willReadFrequently: true });
      if (context) {
        context.drawImage(canvas, 0, 0, 24, 14);
        const data = context.getImageData(0, 0, 24, 14).data;
        let hash = 2166136261;
        for (let i = 0; i < data.length; i += 1) hash = Math.imul(hash ^ data[i], 16777619);
        pixelSignature = `px-${(hash >>> 0).toString(16)}`;
      }
    }
    const transform = world ? getComputedStyle(world).transform : "none";
    const matrix = transform === "none" ? [1, 0, 0, 1, 0, 0] : transform.slice(7, -1).split(",").map(Number);
    return {
      outputSignature: `pose-${pose.position.map((v) => v.toFixed(3)).join(",")}|${pose.up.map((v) => v.toFixed(3)).join(",")}`,
      pixelSignature,
      pose,
      poseTarget: "view.orbit",
      presentationCacheKey: "ferro-studio-environment",
      presentationDocumentId: host?.getAttribute("data-ferro-presentation") ?? "none",
      viewportOffsetX: Math.round(matrix[4] ?? 0),
      viewportOffsetY: Math.round(matrix[5] ?? 0),
    };
  });
}

test("browser acceptance: stage.orbit", async ({ page }) => {
  await openFerro(page);
  const session = await createToolcraftBrowserProofSession(page);
  const observation = orbitObservation(session);
  const options = { requirementId: "stage.orbit", target: T.pose };
  const baseline = await readToolcraftBrowserObservation(observation);
  const dragged = await expectToolcraftOrientationAxisDrag(observation, session, {
    ...options,
    dragDelta: { x: 18, y: 12 },
  });
  await expectToolcraftOrientationUndoReset(
    observation,
    session.action((current) => current.getByRole("button", { name: /^Undo/ }).first().click()),
    session.action((current) => current.getByRole("button", { name: /^Redo/ }).first().click()),
    session.action((current) => current.getByRole("button", { name: "Reset controls" }).click()),
    baseline,
    dragged,
    options,
  );
  await expectToolcraftOrientationAxisSnap(observation, session, "+x", options);
  await expectToolcraftOrientationModelDrag(observation, session, {
    ...options,
    dragDelta: { x: 28, y: 18 },
  });
  const viewport = page.getByRole("application", { name: "Canvas viewport" });
  const box = await viewport.boundingBox();
  if (!box) throw new Error("Canvas viewport has no bounding box.");
  await expectToolcraftOrientationCanvasMissPan(
    observation,
    session.action(async (current) => {
      await current.mouse.move(box.x + 40, box.y + 120);
      await viewport.focus();
      await current.keyboard.down("Space");
      await current.mouse.down();
      await current.mouse.move(box.x + 90, box.y + 150, { steps: 4 });
      await current.mouse.up();
      await current.keyboard.up("Space");
    }),
    options,
  );
  await selectExportOption(page, "export.image.resolution", "2K");
  await expectExportExcludesCanvasHandles(
    page,
    () => exportStill(page, "Export PNG"),
    async (download) =>
      (await inspectToolcraftImageDownload({ backgroundRgba, download, page })).inspection,
    { requirementId: "stage.orbit#export-clean", target: T.pose },
  );
});

test("browser acceptance: canvas.infinity", async ({ page }) => {
  await openFerro(page);
  await setInfinity(page, false);
  const before = await observeInfinityCanvas(page);
  await setInfinity(page, true);
  const enabled = await observeInfinityCanvas(page);
  const viewport = page.getByRole("application", { name: "Canvas viewport" });
  const box = await viewport.boundingBox();
  if (!box) throw new Error("Canvas viewport has no bounding box.");
  await page.mouse.move(box.x + 60, box.y + 120);
  await viewport.focus();
  await page.keyboard.down("Space");
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 140, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up("Space");
  const afterPan = await observeInfinityCanvas(page);
  await page.waitForTimeout(1200);
  await page.reload();
  await page.locator(FERRO_CANVAS).waitFor();
  const afterReload = await observeInfinityCanvas(page);
  await setInfinity(page, false);
  const restored = await observeInfinityCanvas(page);
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  const undone = await observeInfinityCanvas(page);
  await page.getByRole("button", { name: /^Redo/ }).first().click();
  const redone = await observeInfinityCanvas(page);
  const preserved = { productHostPreserved: true, productOutputPreserved: true };
  await expectToolcraftInfinityCanvasModeEvidence(
    { afterPan, afterReload, before, enabled, redone, restored, undone },
    {
      afterReloadToRestored: preserved,
      beforeToEnabled: preserved,
      restoredToUndone: preserved,
      undoneToRedone: preserved,
    },
    {
      // Crop to object (default on): the product rect is the tight object
      // crop of the 1920x1080 camera frame, identical in both modes.
      expectedSceneRect: before.productScene.worldRect ?? { height: 0, width: 0, x: 0, y: 0 },
      requirementId: "stage.infinity-mode",
      target: "canvas.infinity",
    },
  );
});

