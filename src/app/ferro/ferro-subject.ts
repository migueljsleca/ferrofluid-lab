import type { FerroSubjectAsset } from "./ferro-media";
import type { FerroSubjectImage } from "./ferro-scene";

/** Longest edge of the prepared subject texture (keeps GPU memory modest). */
export const FERRO_SUBJECT_MAX_EDGE = 2048;

/** Cache key: the runtime resource plus its rotate/flip transform. */
export function getFerroSubjectKey(asset: FerroSubjectAsset): string {
  const { flipHorizontal, flipVertical, rotationDeg } = asset.transform;
  return `${asset.resourceRef}|r${rotationDeg}|${flipHorizontal ? "h" : ""}${flipVertical ? "v" : ""}`;
}

/** Output size of a source after a quarter-turn rotation, capped to the max edge. */
export function getFerroSubjectSize(
  width: number,
  height: number,
  rotationDeg: number,
): Readonly<{ height: number; width: number }> {
  const quarter = rotationDeg === 90 || rotationDeg === 270;
  const w = quarter ? height : width;
  const h = quarter ? width : height;
  const scale = Math.min(1, FERRO_SUBJECT_MAX_EDGE / Math.max(w, h, 1));
  return { height: Math.max(1, Math.round(h * scale)), width: Math.max(1, Math.round(w * scale)) };
}

const ready = new Map<string, FerroSubjectImage>();
const pending = new Map<string, Promise<FerroSubjectImage>>();

/**
 * Full cache key: asset + transform + the presentation URL the bytes were read
 * from. A replaced upload can briefly resolve to the previous image's URL; keying
 * by URL too means the newer URL always triggers a fresh decode instead of
 * keeping the stale picture under the new asset's key.
 */
export function getFerroSubjectLoadKey(asset: FerroSubjectAsset, url: string): string {
  return `${getFerroSubjectKey(asset)}@${url}`;
}

/** The prepared subject for this asset + transform, when it has been decoded. */
export function getReadyFerroSubject(asset: FerroSubjectAsset | null): FerroSubjectImage | null {
  if (!asset) return null;
  const prefix = `${getFerroSubjectKey(asset)}@`;
  for (const [key, image] of ready) {
    if (key.startsWith(prefix)) return image;
  }
  return null;
}

/**
 * Decodes the uploaded image once and bakes the runtime media transform
 * (rotate/flip) into a canvas, shared by preview and export. Only the most
 * recent subject is kept so replaced images release their memory.
 */
export function loadFerroSubject(
  asset: FerroSubjectAsset,
  url: string,
  fetchBlob: () => Promise<Blob>,
): Promise<FerroSubjectImage> {
  const key = getFerroSubjectLoadKey(asset, url);
  const existing = ready.get(key);
  if (existing) return Promise.resolve(existing);
  const inFlight = pending.get(key);
  if (inFlight) return inFlight;
  const job = fetchBlob()
    .then((blob) => createImageBitmap(blob))
    .then((bitmap) => {
      const { rotationDeg, flipHorizontal, flipVertical } = asset.transform;
      const size = getFerroSubjectSize(bitmap.width, bitmap.height, rotationDeg);
      const canvas = new OffscreenCanvas(size.width, size.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Subject canvas has no 2D context.");
      context.translate(size.width / 2, size.height / 2);
      context.rotate((rotationDeg * Math.PI) / 180);
      context.scale(flipHorizontal ? -1 : 1, flipVertical ? -1 : 1);
      const quarter = rotationDeg === 90 || rotationDeg === 270;
      const drawW = quarter ? size.height : size.width;
      const drawH = quarter ? size.width : size.height;
      context.drawImage(bitmap, -drawW / 2, -drawH / 2, drawW, drawH);
      bitmap.close();
      const image: FerroSubjectImage = { aspect: size.width / size.height, canvas, key };
      ready.clear();
      ready.set(key, image);
      return image;
    })
    .finally(() => {
      pending.delete(key);
    });
  pending.set(key, job);
  return job;
}
