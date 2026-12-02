import { useEffect, useState } from "react";
import { PackManifest, packBaseUrl } from "@/engine/pack";
import { useDemo } from "@/store/demo";

import bundled from "@/generated/default-pack.json";

const cache = new Map<string, PackManifest>();
const inflight = new Map<string, Promise<PackManifest>>();

/** The seed's pack ships inside the bundle (see scripts/sync-packs.mjs). */
export const DEFAULT_PACK: PackManifest | null = (() => {
  const r = PackManifest.safeParse(bundled);
  return r.success ? r.data : null;
})();
if (DEFAULT_PACK) cache.set(DEFAULT_PACK.pack_id, DEFAULT_PACK);

export function loadPack(id: string): Promise<PackManifest> {
  const hit = cache.get(id);
  if (hit) return Promise.resolve(hit);
  let p = inflight.get(id);
  if (!p) {
    p = fetch(packBaseUrl(id) + "manifest.json")
      .then((r) => {
        if (!r.ok) throw new Error(`pack ${id}: ${r.status}`);
        return r.json();
      })
      .then((json) => {
        const m = PackManifest.parse(json);
        cache.set(id, m);
        return m;
      })
      .finally(() => inflight.delete(id));
    inflight.set(id, p);
  }
  return p;
}

/** The current restaurant's asset pack manifest (null while it loads). */
export function usePack(): PackManifest | null {
  const id = useDemo((s) => s.data.restaurant.asset_pack);
  const [loaded, setLoaded] = useState<PackManifest | null>(() => cache.get(id) ?? null);

  useEffect(() => {
    let alive = true;
    loadPack(id)
      .then((m) => alive && setLoaded(m))
      .catch((e) => console.error(e));
    return () => {
      alive = false;
    };
  }, [id]);

  return loaded && loaded.pack_id === id ? loaded : (cache.get(id) ?? null);
}
