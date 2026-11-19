import {
  defineToolcraft,
  imageExportModule,
  mediaSourceModule,
  spatialViewModule,
  timelineModule,
  videoExportModule,
} from "@/toolcraft/runtime";

import appDefaults from "./app-defaults.json" with { type: "json" };
import { appIdentity } from "./app-identity";
import { FERRO_TARGETS } from "./ferro/ferro-params";
import { FERRO_LOOP_SECONDS } from "./ferro/ferro-timeline";
import {
  ferroAudioSection,
  ferroBackdropSection,
  ferroBackgroundSection,
  ferroCameraSection,
  ferroDropletsSection,
  ferroFormSection,
  ferroLookSection,
  ferroLoopExportSection,
  ferroShapeSection,
  ferroSpikesSection,
} from "./ferro/ferro-sections";

export const appSchema = defineToolcraft({
  defaults: appDefaults,
  base: {
    canvas: {
      enabled: true,
      sizing: { defaultMode: "infinite", mode: "editable-output" },
      upload: false,
    },
    identity: appIdentity,
    // Form is not a panel control any more: presets write it, so it persists
    // and transfers as product-owned state (Melt/Thorns/Wrap stay in code).
    persistence: { additionalValueTargets: [FERRO_TARGETS.mode], storage: "localStorage" },
    settingsTransfer: { additionalValueTargets: [FERRO_TARGETS.mode], enabled: "auto" },
    panels: {
      controls: {
        sections: [
          ferroBackdropSection,
          ferroFormSection,
          ferroLookSection,
          ferroShapeSection,
          ferroDropletsSection,
          ferroSpikesSection,
          ferroAudioSection,
          ferroCameraSection,
          ferroBackgroundSection,
          ferroLoopExportSection,
        ],
        title: "Ferrofluid Lab",
      },
    },
    toolbar: {
      history: true,
      radar: true,
      theme: true,
      zoom: true,
    },
  },
  modules: [
    mediaSourceModule(),
    spatialViewModule(),
    timelineModule({ defaultDurationSeconds: FERRO_LOOP_SECONDS, mode: "playback" }),
    imageExportModule(),
    videoExportModule(),
  ],
});
