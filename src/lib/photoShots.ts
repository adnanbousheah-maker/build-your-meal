import { packBaseUrl, type AssetOverrides, type PackManifest } from "@/engine/pack";
import SHOTS from "@/components/pack/photo-shots.json";

/**
 * A seed preset burger pre-composed from the photo pack into one picture
 * (tools/compose_photo_presets.py), so a menu shows 1 image per burger
 * instead of ~10 layer photos. Null when there is none for these exact keys,
 * or the restaurant replaced any of them with its own photo.
 */
export function composedShot(
  pack: PackManifest | null,
  keys: readonly string[],
  overrides: AssetOverrides,
): { src: string; srcSet: string } | null {
  if (!pack || pack.pack_id !== SHOTS.pack || keys.some((k) => overrides[k])) return null;
  const file = (SHOTS.shots as Record<string, string | undefined>)[keys.join("|")];
  if (!file) return null;
  const b = packBaseUrl(pack.pack_id) + file;
  const [sm, lg] = SHOTS.widths;
  return { src: `${b}-${lg}.webp`, srcSet: `${b}-${sm}.webp ${sm}w, ${b}-${lg}.webp ${lg}w` };
}
