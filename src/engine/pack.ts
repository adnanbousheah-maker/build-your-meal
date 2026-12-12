/**
 * Asset pack manifest contract (see assets/README.md) and the single place
 * where an asset key becomes an image URL:
 *   asset key → restaurant override (uploaded photo)? → pack manifest → URL
 * Pure: the manifest is passed in; loading it is the app's job.
 */
import { z } from "zod";
import { I18nText } from "./types";

export const BurgerAsset = z.object({
  file: z.string(),
  /**
   * Optional half-size copy for small pictures. A raster `file` is 2x
   * canvas_width wide; `file_sm` is 1x. Used through `srcSet`.
   */
  file_sm: z.string().optional(),
  height: z.number(),
  base: z.number(),
  stack_height: z.number(),
  category: z.string(),
  name: I18nText,
});
export type BurgerAsset = z.infer<typeof BurgerAsset>;

export const DrinkAsset = z.object({
  file: z.string(),
  name: I18nText,
  category: z.string(),
  vessel: z.string().optional(),
  capacity_ml: z.number().optional(),
  interior: z.array(z.tuple([z.number(), z.number()])).optional(),
  size: z.tuple([z.number(), z.number()]).optional(),
  opaque: z.boolean().optional(),
  color: z.string().optional(),
  kind: z.string().optional(),
  step_ml: z.number().optional(),
  overlay: z.boolean().optional(),
  anchor: z.string().optional(),
});
export type DrinkAsset = z.infer<typeof DrinkAsset>;

export const PackManifest = z.object({
  pack_id: z.string(),
  name: I18nText,
  version: z.number(),
  /**
   * "photo": real photos. The burger is drawn from them everywhere (no 3D
   * models, which would look drawn next to the photos). Default "art".
   */
  style: z.enum(["art", "photo"]).optional(),
  canvas_width: z.number(),
  burger: z.record(z.string(), BurgerAsset),
  drink: z.record(z.string(), DrinkAsset),
});
export type PackManifest = z.infer<typeof PackManifest>;

/**
 * A restaurant's own photo for one asset key. Geometry is expressed in the
 * pack's coordinate space (width = canvas_width), so it stacks like any layer.
 */
export const AssetOverride = z.object({
  url: z.string(),
  height: z.number().optional(),
  base: z.number().optional(),
  stack_height: z.number().optional(),
});
export type AssetOverride = z.infer<typeof AssetOverride>;
export type AssetOverrides = Record<string, AssetOverride>;

export interface ResolvedLayer extends BurgerAsset {
  key: string;
  url: string;
  /** Set when the pack has a small copy: pair it with `sizes` (the CSS width). */
  srcSet?: string;
}

export function packBaseUrl(packId: string): string {
  return `/packs/${encodeURIComponent(packId)}/`;
}

/** Resolve a burger layer (geometry + URL). Returns null for unknown keys. */
export function resolveBurgerAsset(
  manifest: PackManifest,
  key: string,
  overrides: AssetOverrides = {},
): ResolvedLayer | null {
  const meta = manifest.burger[key];
  const ov = overrides[key];
  if (!meta && !ov) return null;
  const base: BurgerAsset = meta ?? {
    file: "",
    height: ov?.height ?? 60,
    base: ov?.base ?? 50,
    stack_height: ov?.stack_height ?? 30,
    category: "extra",
    name: { ar: key, en: key },
  };
  return {
    ...base,
    key,
    height: ov?.height ?? base.height,
    base: ov?.base ?? base.base,
    stack_height: ov?.stack_height ?? base.stack_height,
    url: ov?.url ?? packBaseUrl(manifest.pack_id) + base.file,
    srcSet: ov?.url ? undefined : srcSetFor(manifest, base),
  };
}

function srcSetFor(manifest: PackManifest, meta: BurgerAsset): string | undefined {
  if (!meta.file_sm) return undefined;
  const b = packBaseUrl(manifest.pack_id);
  return `${b}${meta.file_sm} ${manifest.canvas_width}w, ${b}${meta.file} ${manifest.canvas_width * 2}w`;
}

/** The `srcSet` for an asset's thumbnail (undefined when there is one size only). */
export function assetSrcSet(manifest: PackManifest, key: string, overrides: AssetOverrides = {}): string | undefined {
  if (overrides[key]) return undefined;
  const meta = manifest.burger[key];
  return meta ? srcSetFor(manifest, meta) : undefined;
}

/** Resolve any asset (burger or drink) to an image URL for thumbnails. */
export function assetUrl(
  manifest: PackManifest,
  key: string,
  overrides: AssetOverrides = {},
): string | null {
  if (overrides[key]) return overrides[key].url;
  const meta = manifest.burger[key] ?? manifest.drink[key];
  return meta ? packBaseUrl(manifest.pack_id) + meta.file : null;
}
