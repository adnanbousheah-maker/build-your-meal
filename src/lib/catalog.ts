import { useMemo } from "react";
import { buildCatalog, type Catalog } from "@/engine/catalog";
import { useDemo } from "@/store/demo";
import { usePack } from "./packs";

/** Engine catalog for the current demo data + asset pack (null while the pack loads). */
export function useCatalog(): Catalog | null {
  const data = useDemo((s) => s.data);
  const pack = usePack();
  return useMemo(() => (pack ? buildCatalog(data, pack) : null), [data, pack]);
}
