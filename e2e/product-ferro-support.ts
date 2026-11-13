import { expect, type Download, type Locator, type Page } from "@playwright/test";

import { FERRO_TARGETS as T } from "../src/app/ferro/ferro-params";

export const FERRO_CANVAS = "canvas[data-ferro-canvas]";

export function controlByTarget(page: Page, target: string): Locator {
  return page.locator(`[data-toolcraft-control-target="${target}"]`).first();
}

export async function frameCount(page: Page): Promise<number> {
  return Number(
    (await page.locator(FERRO_CANVAS).getAttribute("data-ferro-frame-count")) ?? "0",
  );
}

/** Waits until the preview has drawn at least one more frame. */
export async function waitForFreshFrame(page: Page): Promise<void> {
  const before = await frameCount(page);
  await page.waitForFunction(
    ({ selector, count }) =>
      Number(document.querySelector(selector)?.getAttribute("data-ferro-frame-count") ?? 0) > count,
    { count: before, selector: FERRO_CANVAS },
    { timeout: 2_000 },
  ).catch(() => undefined);
}

export async function pausePlayback(page: Page): Promise<void> {
  const pause = page.getByRole("button", { name: "Pause playback" });
  if (await pause.isVisible().catch(() => false)) await pause.click();
}

/** Fresh workspace, a mid-loop paused frame, and a rendered calm blob. */
export async function openFerro(page: Page, { playMs = 300 } = {}): Promise<void> {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator(FERRO_CANVAS).waitFor();
  await page.waitForFunction(
    (selector) =>
      Number(document.querySelector(selector)?.getAttribute("data-ferro-frame-count") ?? 0) > 0,
    FERRO_CANVAS,
    { timeout: 20_000 },
  );
  const play = page.getByRole("button", { name: "Play playback" });
  if (await play.isVisible().catch(() => false)) await play.click();
  await page.waitForTimeout(playMs);
  await pausePlayback(page);
  await waitForFreshFrame(page);
}

export async function setSliderToEnd(control: Locator, key: "End" | "Home" = "End"): Promise<void> {
  const slider = control.getByRole("slider").first();
  await slider.scrollIntoViewIfNeeded();
  await slider.focus();
  await slider.press(key);
}

export async function clickSwitch(control: Locator): Promise<void> {
  const toggle = control.getByRole("switch").first();
  await toggle.scrollIntoViewIfNeeded();
  await toggle.click();
}

export async function chooseSegment(control: Locator, label: string): Promise<void> {
  await control.scrollIntoViewIfNeeded();
  const radio = control.getByRole("radio", { name: label });
  if ((await radio.count()) > 0) {
    await radio.first().click();
    return;
  }
  await control.getByText(label, { exact: true }).first().click();
}

export async function setColor(control: Locator, hex: string): Promise<void> {
  const input = control.getByRole("textbox").first();
  await input.scrollIntoViewIfNeeded();
  await input.fill(hex);
  await input.press("Enter");
}

/** A short deterministic WAV: a 60 Hz kick every half second over a quiet tone. */
export function createKickWav(seconds = 2, sampleRate = 22_050): Buffer {
  const length = Math.floor(seconds * sampleRate);
  const data = Buffer.alloc(44 + length * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + length * 2, 4);
  data.write("WAVE", 8);
  data.write("fmt ", 12);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(sampleRate, 24);
  data.writeUInt32LE(sampleRate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(length * 2, 40);
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const local = t % 0.5;
    const kick = local < 0.15 ? Math.sin(2 * Math.PI * 60 * t) * Math.exp(-local * 18) : 0;
    const value = Math.max(-1, Math.min(1, kick * 0.9 + 0.05 * Math.sin(2 * Math.PI * 880 * t)));
    data.writeInt16LE(Math.round(value * 32_000), 44 + i * 2);
  }
  return data;
}

/* ---------------- Shared flows ---------------- */

export async function scrubTo(page: Page, steps: number): Promise<void> {
  const scrubber = page.getByRole("slider", { name: "Playback position" });
  if (!(await scrubber.isVisible().catch(() => false))) {
    await clickSwitch(controlByTarget(page, "panels.timeline.extended"));
  }
  await scrubber.focus();
  await scrubber.press("Home");
  for (let i = 0; i < steps; i += 1) await scrubber.press("ArrowRight");
}

export async function selectExportOption(page: Page, target: string, optionName: string): Promise<void> {
  const trigger = controlByTarget(page, target).getByRole("combobox");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  await page.locator('[data-slot="select-item"]').filter({ hasText: optionName }).first().click();
  await expect(trigger).toContainText(optionName);
}

export async function exportStill(page: Page, label: "Export PNG" | "Export JPG"): Promise<Download> {
  const download = page.waitForEvent("download", { timeout: 60_000 });
  await page.getByRole("button", { name: label }).click();
  return download;
}

export const backgroundRgba = [244, 244, 242, 255] as const;

export async function exportVideo(page: Page, label: string): Promise<Download> {
  const download = page.waitForEvent("download", { timeout: 110_000 });
  await page.getByRole("button", { name: label }).click();
  return download;
}

export async function setDuration(page: Page, seconds: number): Promise<void> {
  const scrubber = page.getByRole("slider", { name: "Playback position" });
  if (!(await scrubber.isVisible().catch(() => false))) {
    await clickSwitch(controlByTarget(page, "panels.timeline.extended"));
  }
  await page.getByRole("button", { name: "Edit timeline duration" }).click();
  const editor = page.getByRole("textbox", { name: "timeline duration" });
  await editor.fill(`${seconds}s`);
  await editor.press("Enter");
  await expect(scrubber).toHaveAttribute("aria-valuemax", String(seconds));
}

export async function openForVideo(page: Page): Promise<void> {
  await openFerro(page);
  await page.getByRole("button", { name: "Full Spikes", exact: true }).click();
  await clickSwitch(controlByTarget(page, T.audioEnabled));
  await setDuration(page, 1);
  await chooseSegment(controlByTarget(page, T.quality), "Draft");
}

export async function setInfinity(page: Page, on: boolean): Promise<void> {
  const toggle = controlByTarget(page, "canvas.infinity").getByRole("switch");
  await toggle.scrollIntoViewIfNeeded();
  if ((await toggle.getAttribute("aria-checked")) !== String(on)) await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", String(on));
}
