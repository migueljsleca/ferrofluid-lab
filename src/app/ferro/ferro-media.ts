import type { ToolcraftMediaAsset } from "@/toolcraft/runtime";

import { FERRO_TARGETS } from "./ferro-params";

export type FerroAudioAsset = Readonly<{
  fileName: string;
  id: string;
  resourceRef: string;
}>;

/** The single uploaded audio track, when it is ready in the runtime repository. */
export function getFerroAudioAsset(
  mediaAssets: readonly ToolcraftMediaAsset[] | undefined,
): FerroAudioAsset | null {
  for (const asset of mediaAssets ?? []) {
    if (
      asset.assetKind === "file" &&
      asset.sourceTarget === FERRO_TARGETS.audioFile &&
      "resourceRef" in asset &&
      asset.lifecycle === "ready"
    ) {
      return { fileName: asset.fileName, id: asset.id, resourceRef: asset.resourceRef };
    }
  }
  return null;
}

export type FerroSubjectAsset = Readonly<{
  fileName: string;
  id: string;
  resourceRef: string;
  transform: Readonly<{ flipHorizontal: boolean; flipVertical: boolean; rotationDeg: 0 | 90 | 180 | 270 }>;
}>;

/** The Wrap subject image (cut-out PNG) with its runtime rotate/flip transform. */
export function getFerroSubjectAsset(
  mediaAssets: readonly ToolcraftMediaAsset[] | undefined,
): FerroSubjectAsset | null {
  // Newest upload wins: walk from the end so a replaced image never shadows it.
  for (const asset of [...(mediaAssets ?? [])].reverse()) {
    if (
      asset.assetKind === "image" &&
      asset.sourceTarget === FERRO_TARGETS.wrapSubject &&
      "resourceRef" in asset &&
      asset.lifecycle === "ready"
    ) {
      return {
        fileName: asset.fileName,
        id: asset.id,
        resourceRef: asset.resourceRef,
        transform: {
          flipHorizontal: asset.transform?.flipHorizontal ?? false,
          flipVertical: asset.transform?.flipVertical ?? false,
          rotationDeg: asset.transform?.rotationDeg ?? 0,
        },
      };
    }
  }
  return null;
}

/** Short observable label for the subject and its transform ("none" when empty). */
export function describeFerroSubject(asset: FerroSubjectAsset | null): string {
  if (!asset) return "none";
  const { flipHorizontal, flipVertical, rotationDeg } = asset.transform;
  return `${asset.fileName}:r${rotationDeg}${flipHorizontal ? ":h" : ""}${flipVertical ? ":v" : ""}`;
}
