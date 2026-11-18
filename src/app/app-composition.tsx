import {
  composeToolcraftApp,
  type ToolcraftPanelActionContext,
} from "@/toolcraft/runtime/react";

import { appSchema } from "./app-schema";
import { exportFerroTransparentLoop, FERRO_TRANSPARENT_LOOP_ACTION } from "./ferro/ferro-alpha-export";
import { FerroCanvas } from "./ferro/ferro-canvas";
import { ferroExportRenderer } from "./ferro/ferro-export";
import { getFerroProductFrame, getFerroSceneRect } from "./ferro/ferro-frame";
import { FERRO_TARGETS } from "./ferro/ferro-params";
import { ferroPipelineRegistration } from "./ferro/ferro-pipeline";
import { getFerroBackdropColor, getFerroPresetValues } from "./ferro/ferro-presets";
import { FERRO_RANDOMIZE_ACTION, getFerroRandomValues } from "./ferro/ferro-randomize";

export { getFerroSceneRect };

export function handleFerroPanelAction(context: ToolcraftPanelActionContext): Promise<void> | void {
  const { action, dispatch } = context;
  if (action.value === FERRO_TRANSPARENT_LOOP_ACTION.value) {
    return exportFerroTransparentLoop(context);
  }
  if (action.value === FERRO_RANDOMIZE_ACTION.value) {
    dispatch({ label: "Randomize", type: "controls.apply", values: getFerroRandomValues() });
    return;
  }
  const preset = getFerroPresetValues(action.value);
  if (preset) {
    dispatch({
      label: `Preset: ${action.label ?? action.value}`,
      type: "controls.apply",
      values: { ...preset },
    });
    return;
  }
  const backdrop = getFerroBackdropColor(action.value);
  if (backdrop) {
    dispatch({
      label: `Background: ${action.label ?? action.value}`,
      type: "controls.apply",
      values: { [FERRO_TARGETS.background]: backdrop, [FERRO_TARGETS.includeBackground]: true },
    });
  }
}

export const appComposition = composeToolcraftApp(appSchema, {
  actions: { onPanelAction: handleFerroPanelAction },
  renderer: { pipelineRegistration: ferroPipelineRegistration },
  scene: {
    canvasContent: <FerroCanvas />,
    rasterFrameRenderer: ferroExportRenderer,
    renderDefaultCanvasMedia: false,
    // Exact-state product rect: the tight object crop when Crop to object is
    // on (Blob/Pool), otherwise the full camera frame centred on the artboard.
    sceneBoundsProvider: ({ state }) => [getFerroProductFrame(state).rect],
  },
});
