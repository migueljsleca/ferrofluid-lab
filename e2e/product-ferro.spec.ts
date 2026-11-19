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

type Step = (page: Page) => Promise<void>;

const slider = (target: string, key: "End" | "Home" = "End"): Step => async (page) =>
  setSliderToEnd(controlByTarget(page, target), key);
const toggle = (target: string): Step => async (page) => clickSwitch(controlByTarget(page, target));
const segment = (target: string, label: string): Step => async (page) =>
  chooseSegment(controlByTarget(page, target), label);


async function uploadKick(page: Page): Promise<void> {
  const control = controlByTarget(page, T.audioFile);
  await control.locator('input[type="file"]').setInputFiles({
    buffer: createKickWav(),
    mimeType: "audio/wav",
    name: "kick-loop.wav",
  });
  await expect(page.locator("[data-ferro-track]")).toHaveAttribute(
    "data-ferro-track",
    "kick-loop.wav:analysed",
    { timeout: 15_000 },
  );
}

async function setCoverageHalf(page: Page): Promise<void> {
  const coverage = controlByTarget(page, T.spikeCoverage).getByRole("slider");
  await coverage.focus();
  await coverage.press("Home");
  for (let i = 0; i < 5; i += 1) await coverage.press("PageUp");
}

type ControlCase = {
  act: Step;
  prepare?: Step[];
  selector?: string;
};

const spikesUp = slider(T.spikeAmount);
const reactiveOn = toggle(T.audioEnabled);
const pick = (target: string, label: string): Step => async (page) => selectExportOption(page, target, label);
const toMelt = pick(T.mode, "Melt");
const toThorns = pick(T.mode, "Thorns");
const toWrap = pick(T.mode, "Wrap");

/** A small transparent PNG cut-out (asymmetric so rotate/flip are visible). */
async function subjectPng(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 192;
    const context = canvas.getContext("2d");
    if (!context) return "";
    context.fillStyle = "#d94848";
    context.fillRect(20, 30, 56, 150);
    context.fillStyle = "#2a6fdb";
    context.fillRect(20, 30, 56, 40);
    return canvas.toDataURL("image/png");
  });
  return Buffer.from(dataUrl.split(",")[1] ?? "", "base64");
}

async function uploadSubject(page: Page): Promise<void> {
  await controlByTarget(page, T.wrapSubject).locator('input[type="file"]').setInputFiles({
    buffer: await subjectPng(page),
    mimeType: "image/png",
    name: "cut-out.png",
  });
  await expect(page.locator("[data-ferro-subject]")).toHaveAttribute("data-ferro-subject", "cut-out.png:r0", {
    timeout: 15_000,
  });
}

const controlCases: Record<string, ControlCase> = {
  "ferro.mode": { act: pick(T.mode, "Pool") },
  [`ferro.${T.wrapHeight}`]: { act: slider(T.wrapHeight), prepare: [toWrap] },
  [`ferro.${T.wrapRadius}`]: { act: slider(T.wrapRadius), prepare: [toWrap] },
  [`ferro.${T.wrapTiers}`]: { act: slider(T.wrapTiers), prepare: [toWrap] },
  [`ferro.${T.wrapTurns}`]: { act: slider(T.wrapTurns), prepare: [toWrap] },
  [`ferro.${T.wrapBarbs}`]: { act: slider(T.wrapBarbs), prepare: [toWrap] },
  [`ferro.${T.wrapDrips}`]: { act: slider(T.wrapDrips), prepare: [toWrap] },
  [`ferro.${T.wrapDroplets}`]: { act: slider(T.wrapDroplets), prepare: [toWrap] },
  [`ferro.${T.wrapThickness}`]: { act: slider(T.wrapThickness), prepare: [toWrap] },
  [`ferro.${T.wrapGap}`]: { act: slider(T.wrapGap, "Home"), prepare: [toWrap] },
  [`ferro.${T.wrapSeed}`]: { act: slider(T.wrapSeed), prepare: [toWrap] },
  [`ferro.${T.wrapSubjectSize}`]: { act: slider(T.wrapSubjectSize), prepare: [toWrap, uploadSubject] },
  "ferro.wrap-layer": { act: segment(T.wrapLayer, "Front"), prepare: [toWrap] },
  [`ferro.${T.size}`]: { act: slider(T.size, "Home") },
  [`ferro.${T.wobble}`]: { act: slider(T.wobble) },
  [`ferro.${T.frequency}`]: { act: slider(T.frequency) },
  [`ferro.${T.detail}`]: { act: slider(T.detail) },
  [`ferro.${T.morph}`]: { act: slider(T.morph) },
  [`ferro.${T.lobes}`]: { act: slider(T.lobes) },
  [`ferro.${T.dropletCount}`]: { act: slider(T.dropletCount) },
  [`ferro.${T.dropletSize}`]: { act: slider(T.dropletSize), prepare: [slider(T.dropletCount)] },
  [`ferro.${T.dropletSpread}`]: { act: slider(T.dropletSpread), prepare: [slider(T.dropletCount)] },
  [`ferro.${T.spikeAmount}`]: { act: spikesUp },
  [`ferro.${T.spikeCount}`]: { act: slider(T.spikeCount), prepare: [spikesUp] },
  [`ferro.${T.spikeHeight}`]: { act: slider(T.spikeHeight), prepare: [spikesUp] },
  [`ferro.${T.spikeSharpness}`]: { act: slider(T.spikeSharpness), prepare: [spikesUp] },
  [`ferro.${T.spikeSoftness}`]: { act: slider(T.spikeSoftness), prepare: [spikesUp] },
  [`ferro.${T.spikeCoverage}`]: { act: slider(T.spikeCoverage, "Home"), prepare: [spikesUp] },
  [`ferro.${T.magnetAngle}`]: { act: slider(T.magnetAngle), prepare: [spikesUp, setCoverageHalf] },
  [`ferro.${T.spikeJitter}`]: { act: slider(T.spikeJitter), prepare: [spikesUp] },
  [`ferro.${T.spikeMotion}`]: { act: slider(T.spikeMotion), prepare: [spikesUp] },
  [`ferro.${T.bpm}`]: { act: slider(T.bpm, "Home"), prepare: [reactiveOn] },
  [`ferro.${T.sensitivity}`]: { act: slider(T.sensitivity), prepare: [reactiveOn] },
  [`ferro.${T.smoothing}`]: {
    act: slider(T.smoothing),
    prepare: [reactiveOn, segment(T.audioSource, "File"), uploadKick],
  },
  [`ferro.${T.distance}`]: { act: slider(T.distance) },
  [`ferro.${T.fov}`]: { act: slider(T.fov) },
  [`ferro.${T.spin}`]: { act: slider(T.spin), prepare: [toggle(T.autoRotate)] },
  [`ferro.${T.gloss}`]: { act: slider(T.gloss, "Home") },
  [`ferro.${T.keyLight}`]: { act: slider(T.keyLight) },
  [`ferro.${T.rimLight}`]: { act: slider(T.rimLight) },
  [`ferro.${T.grain}`]: { act: slider(T.grain) },
  [`ferro.${T.meltArms}`]: { act: slider(T.meltArms), prepare: [toMelt] },
  [`ferro.${T.meltArmLength}`]: { act: slider(T.meltArmLength), prepare: [toMelt] },
  [`ferro.${T.meltBulbs}`]: { act: slider(T.meltBulbs), prepare: [toMelt] },
  [`ferro.${T.meltDrips}`]: { act: slider(T.meltDrips), prepare: [toMelt] },
  [`ferro.${T.meltHoles}`]: { act: slider(T.meltHoles), prepare: [toMelt] },
  [`ferro.${T.meltHoleSize}`]: { act: slider(T.meltHoleSize), prepare: [toMelt] },
  [`ferro.${T.meltThickness}`]: { act: slider(T.meltThickness), prepare: [toMelt] },
  [`ferro.${T.meltIrregularity}`]: { act: slider(T.meltIrregularity), prepare: [toMelt] },
  [`ferro.${T.meltPieces}`]: { act: slider(T.meltPieces), prepare: [toMelt] },
  [`ferro.${T.meltSeed}`]: { act: slider(T.meltSeed), prepare: [toMelt] },
  [`ferro.${T.thornStrokes}`]: { act: slider(T.thornStrokes), prepare: [toThorns] },
  [`ferro.${T.thornLength}`]: { act: slider(T.thornLength), prepare: [toThorns] },
  [`ferro.${T.thornCurl}`]: { act: slider(T.thornCurl), prepare: [toThorns] },
  [`ferro.${T.thornThickness}`]: { act: slider(T.thornThickness), prepare: [toThorns] },
  [`ferro.${T.thornSharpness}`]: { act: slider(T.thornSharpness), prepare: [toThorns] },
  [`ferro.${T.thornSideThorns}`]: { act: slider(T.thornSideThorns), prepare: [toThorns] },
  [`ferro.${T.thornDroplets}`]: { act: slider(T.thornDroplets), prepare: [toThorns] },
  [`ferro.${T.thornWrap}`]: { act: slider(T.thornWrap), prepare: [toThorns] },
  [`ferro.${T.thornScribble}`]: {
    act: slider(T.thornScribble),
    prepare: [toThorns, slider(T.thornWrap)],
  },
  [`ferro.${T.thornSeed}`]: { act: slider(T.thornSeed), prepare: [toThorns] },
  "ferro.audio-enabled": { act: reactiveOn },
  "ferro.audio-source": { act: segment(T.audioSource, "Mic"), prepare: [reactiveOn] },
  "ferro.crop-to-object": { act: toggle(T.cropToObject) },
  "ferro.auto-rotate": { act: toggle(T.autoRotate) },
  "ferro.quality": { act: segment(T.quality, "Draft") },
  "ferro.color": { act: async (page) => setColor(controlByTarget(page, T.fluidColor), "#1ED760") },
  "ferro.rim-color": { act: async (page) => setColor(controlByTarget(page, T.rimColor), "#FF2200") },
  "ferro.presets": {
    act: async (page) => page.getByRole("button", { name: "Half Spikes", exact: true }).click(),
    prepare: [
      async (page) => page.getByRole("button", { name: "Droplets", exact: true }).click(),
      async (page) => page.getByRole("button", { name: "Calm Blob", exact: true }).click(),
    ],
  },
  "ferro.randomize": { act: async (page) => page.getByRole("button", { name: "Randomize", exact: true }).click() },
  "ferro.base-shape": { act: pick(T.baseShape, "Cube") },
  [`ferro.${T.shapeBlend}`]: { act: slider(T.shapeBlend, "Home"), prepare: [pick(T.baseShape, "Cube")] },
  [`ferro.${T.shapeRoundness}`]: { act: slider(T.shapeRoundness, "Home"), prepare: [pick(T.baseShape, "Cube")] },
  "ferro.backdrop": {
    act: async (page) => page.getByRole("button", { name: "Crayola Blue", exact: true }).click(),
    selector: '[aria-label="Canvas viewport"]',
  },
};

for (const [id, testCase] of Object.entries(controlCases)) {
  const row = appAcceptance.find((entry) => entry.id === id);
  // Steps for controls hidden from the panel (ferro-020/021) stay for later
  // but have no acceptance row; skip them instead of failing the whole file.
  if (!row) continue;
  if (!row.browser || !row.target) throw new Error(`Acceptance row ${id} has no browser target.`);
  const target = row.target;
  test(row.browser.testName, async ({ page }) => {
    await openFerro(page);
    await scrubTo(page, 3);
    for (const step of testCase.prepare ?? []) {
      await step(page);
      await waitForFreshFrame(page);
    }
    await page.waitForTimeout(250);
    const session = await createToolcraftBrowserProofSession(page);
    await expectToolcraftProductObservableToChange(
      session,
      session.controlAction(target, async (_control: Locator, actionPage: Page) => {
        await testCase.act(actionPage);
      }),
      {
        requirementId: id,
        selector: testCase.selector ?? FERRO_CANVAS,
        timeoutMs: 10_000,
      },
    );
  });
}

test("browser acceptance: ferro.loop-exports", async ({ page }) => {
  await openFerro(page);
  const read = async (name: string) => {
    const downloadPromise = page.waitForEvent("download", { timeout: 180_000 });
    await page.getByRole("button", { name, exact: true }).click();
    const download = await downloadPromise;
    const bytes = await import("node:fs/promises").then(async (fs) => fs.readFile(await download.path()));
    return { bytes, name: download.suggestedFilename() };
  };
  const webm = await read("Transparent WebM");
  expect(webm.name).toMatch(/^ferrofluid-transparent-.*\.webm$/);
  // VP9 track with alpha carried in BlockAdditional elements (Matroska ID 0x75A1).
  expect(webm.bytes.includes(Buffer.from("V_VP9"))).toBe(true);
  expect(webm.bytes.includes(Buffer.from([0x75, 0xa1]))).toBe(true);
  const flora = await read("MP4 for Flora");
  expect(flora.name).toMatch(/^ferrofluid-flora-4k-.*\.mp4$/);
  expect(flora.bytes.includes(Buffer.from("avc1"))).toBe(true);
});

test("browser acceptance: ferro.audio-file", async ({ page }) => {
  await openFerro(page);
  await scrubTo(page, 3);
  await clickSwitch(controlByTarget(page, T.audioEnabled));
  await chooseSegment(controlByTarget(page, T.audioSource), "File");
  const session = await createToolcraftBrowserProofSession(page);
  const lifecycle = session.observe<ToolcraftMediaLifecycleObservation>((root) => {
    const control = root.querySelector(`[data-toolcraft-control-target="audio.file"]`);
    const names = [...(control?.querySelectorAll("*") ?? [])]
      .filter((element) => element.children.length === 0)
      .map((element) => element.textContent?.trim() ?? "")
      .filter((text) => text.endsWith(".wav"));
    const track = root.querySelector("[data-ferro-track]")?.getAttribute("data-ferro-track") ?? "none";
    return { itemIds: [...new Set(names)], outputSignature: `track:${track}` };
  });
  await expectToolcraftMediaLifecycle(
    lifecycle,
    session.controlAction(T.audioFile, async (control) => {
      await control.locator('input[type="file"]').setInputFiles({
        buffer: createKickWav(),
        mimeType: "audio/wav",
        name: "kick-loop.wav",
      });
    }),
    { itemIds: ["kick-loop.wav"], outputSignature: "track:kick-loop.wav:analysed" },
    { requirementId: "ferro.audio-file" },
  );
  await page.getByRole("button", { name: /remove/i }).first().click();
  await expect(page.locator("[data-ferro-track]")).toHaveAttribute("data-ferro-track", "none");
});


test("browser acceptance: ferro.wrap-subject", async ({ page }) => {
  await openFerro(page);
  await scrubTo(page, 3);
  await toWrap(page);
  await waitForFreshFrame(page);
  const session = await createToolcraftBrowserProofSession(page);
  const lifecycle = session.observe<ToolcraftMediaLifecycleObservation>((root) => {
    const control = root.querySelector(`[data-toolcraft-control-target="wrap.subject"]`);
    const names = [...(control?.querySelectorAll("img") ?? [])].map((image) => image.getAttribute("alt") ?? "image");
    const subject = root.querySelector("[data-ferro-subject]")?.getAttribute("data-ferro-subject") ?? "none";
    return { itemIds: names.length > 0 ? ["cut-out.png"] : [], outputSignature: `subject:${subject}` };
  });
  const buffer = await subjectPng(page);
  await expectToolcraftMediaLifecycle(
    lifecycle,
    session.controlAction(T.wrapSubject, async (control) => {
      await control.locator('input[type="file"]').setInputFiles({ buffer, mimeType: "image/png", name: "cut-out.png" });
    }),
    { itemIds: ["cut-out.png"], outputSignature: "subject:cut-out.png:r0" },
    { requirementId: "ferro.wrap-subject" },
  );
  const subject = page.locator("[data-ferro-subject]");
  // Rotate and flip update the runtime media transform, and the preview consumes it.
  await page.getByRole("button", { name: "90° Right", exact: true }).click();
  await expect(subject).toHaveAttribute("data-ferro-subject", "cut-out.png:r90", { timeout: 10_000 });
  await page.getByRole("button", { name: "Flip horizontal", exact: true }).click();
  await expect(subject).toHaveAttribute("data-ferro-subject", "cut-out.png:r90:h", { timeout: 10_000 });
  await page.getByRole("button", { name: "Remove cut-out.png", exact: true }).click();
  await expect(subject).toHaveAttribute("data-ferro-subject", "none", { timeout: 10_000 });
});
