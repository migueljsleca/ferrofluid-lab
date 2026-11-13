import type { ToolcraftSceneRect } from "@/toolcraft/runtime";
import {
  composeToolcraftApp,
  type ToolcraftPanelActionContext,
} from "@/toolcraft/runtime/react";

import { appSchema } from "./app-schema";
import { FerroCanvas } from "./ferro/ferro-canvas";
import { ferroExportRenderer } from "./ferro/ferro-export";
import { FERRO_TARGETS } from "./ferro/ferro-params";
import { ferroPipelineRegistration } from "./ferro/ferro-pipeline";
import { getFerroBackdropColor, getFerroPresetValues } from "./ferro/ferro-presets";

/** The camera frame is the product frame: centred on the saved artboard size. */
export function getFerroSceneRect(width: number, height: number): ToolcraftSceneRect {
  return { height, width, x: -width / 2, y: -height / 2 };
}

export function handleFerroPanelAction({ action, dispatch }: ToolcraftPanelActionContext): void {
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
      label: `Backdrop: ${action.label ?? action.value}`,
      target: FERRO_TARGETS.background,
      type: "controls.setValue",
      value: backdrop,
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
    sceneBoundsProvider: ({ state }) => [
      getFerroSceneRect(state.canvas.size.width, state.canvas.size.height),
    ],
  },
});
