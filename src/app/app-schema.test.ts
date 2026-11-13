import { describe, expect, it } from "vitest";

import {
  appAcceptance,
  validateProductAcceptanceCoverage,
} from "./app-acceptance";
import { appPerformance } from "./app-performance";
import { appSchema } from "./app-schema";
import { FERRO_TARGETS } from "./ferro/ferro-params";

describe("appSchema", () => {
  it("assembles Ferrofluid Lab with timeline, image and video export", () => {
    expect(appSchema.canvas.sizing).toEqual({ defaultMode: "infinite", mode: "editable-output" });
    expect(appSchema.panels.controls?.sections[1]?.title).toBe("Settings");
    expect(appSchema.panels.layers).toBeUndefined();
    expect(appSchema.assembly.capabilities).toContain("timeline.playback");
    const moduleIds = appSchema.modulePlan.modules.map(({ id }) => id);
    expect(moduleIds).toEqual(
      expect.arrayContaining(["image-export", "video-export", "timeline", "spatial-view"]),
    );
    const titles = appSchema.panels.controls?.sections.map((section) => section.title) ?? [];
    expect(titles).toEqual(
      expect.arrayContaining(["Ferrofluid", "Shape", "Droplets", "Spikes", "Audio", "Camera", "Look"]),
    );
  });

  it("declares a custom WebGL renderer workload", () => {
    expect(appPerformance.usesCustomRenderer).toBe(true);
    expect(appPerformance.workloadEnvelope.dimensions.map(({ id }) => id)).toEqual([
      "preview-pixels",
      "export-long-edge",
      "export-pixels",
    ]);
    expect(appPerformance.scenarios.length).toBeGreaterThan(0);
  });

  it("declares production reload coverage for the ferrofluid workspace", () => {
    expect(appSchema.persistence.storage).toBe("localStorage");
    if (appSchema.persistence.storage !== "localStorage") {
      throw new Error("Ferrofluid Lab must persist its workspace in localStorage.");
    }
    expect(appSchema.persistence.include).toEqual(
      expect.arrayContaining(["canvas", "values", "panels", "timeline", "media"]),
    );
    expect(appAcceptance.find((entry) => entry.id === "persistence.reload")).toMatchObject({
      evidence: "persistence-state",
      persistenceCoverage: "reload",
      persistenceSlices: appSchema.persistence.include,
    });
    expect(validateProductAcceptanceCoverage()).toEqual([]);
    expect(FERRO_TARGETS.pose).toBe("view.orbit");
  });
});
