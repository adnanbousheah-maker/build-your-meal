/**
 * The one demo store. Everything the owner can edit lives in `data`
 * (validated by RestaurantData); device preferences live in `prefs`.
 * Persisted in the browser only — there is no backend in the demo.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";
import { changeCurrency } from "@/engine/currency";
import { currencyInfo } from "@/engine/i18n";
import type { AssetOverrides } from "@/engine/pack";
import { AssetOverride } from "@/engine/pack";
import { Locale, RestaurantData, type Restaurant } from "@/engine/types";
import { freshSeed } from "./seed";
import { demoStorage } from "./storage";

export const STORE_NAME = "byo-demo";
/**
 * Bump when the seed changes in a way old saved data should not survive
 * (v2: burger only, selection limits, the "studio" image pack;
 *  v3: new burgers start empty — step defaults are removed, nothing else changes;
 *  v4: real photos — saves still on the drawn "studio" pack move to "photo").
 */
export const STORE_VERSION = 4;
export const EXPORT_FORMAT = "build-your-meal-demo";

export interface Prefs {
  locale: Locale;
  /** Skip build animations (also forced on by prefers-reduced-motion). */
  fastMode: boolean;
  sound: boolean;
}

interface DemoData {
  data: RestaurantData;
  prefs: Prefs;
  assetOverrides: AssetOverrides;
}

interface DemoActions {
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  setPrefs: (patch: Partial<Prefs>) => void;
  updateRestaurant: (patch: Partial<Restaurant>) => void;
  /**
   * The one way editors change the menu: apply a producer to a copy of the
   * data; the result is validated with the schema before it is stored.
   */
  updateData: (producer: (draft: RestaurantData) => RestaurantData | void) => { ok: true } | { ok: false; error: string };
  /** A restaurant photo (or its geometry) for one asset key; null removes it. */
  setAssetOverride: (key: string, override: AssetOverride | null) => void;
  setPrimaryColor: (hex: string) => void;
  setCurrency: (code: string) => void;
  resetDemo: () => void;
  exportDemo: () => DemoFile;
  importDemo: (raw: unknown) => { ok: true } | { ok: false; error: string };
}

export type DemoState = DemoData & DemoActions;

const DemoFile = z.object({
  format: z.literal(EXPORT_FORMAT),
  version: z.number(),
  exported_at: z.string().optional(),
  data: RestaurantData,
  assetOverrides: z.record(z.string(), AssetOverride).default({}),
});
export type DemoFile = z.infer<typeof DemoFile>;

function initialData(locale?: Locale): DemoData {
  const data = freshSeed();
  return {
    data,
    prefs: { locale: locale ?? data.restaurant.default_locale, fastMode: false, sound: true },
    assetOverrides: {},
  };
}

/** Bring a save from an older STORE_VERSION up to date (exported for tests). */
export function migrateDemo(persisted: unknown, version: number): Partial<DemoData> {
  const p = (persisted ?? {}) as Partial<DemoData>;
  if (version < 2) return { prefs: p.prefs };
  let data = p.data;
  if (version < 3 && data?.builders) {
    const builders = data.builders.map((b) => ({
      ...b,
      steps: b.steps.map((st) => {
        const copy = { ...st };
        delete copy.default;
        return copy;
      }),
    }));
    data = { ...data, builders };
  }
  if (version < 4 && data?.restaurant?.asset_pack === "studio") {
    data = { ...data, restaurant: { ...data.restaurant, asset_pack: "photo" } };
  }
  return data ? { ...p, data } : p;
}

export const useDemo = create<DemoState>()(
  persist(
    (set, get) => ({
      ...initialData(),

      setLocale: (locale) => set((s) => ({ prefs: { ...s.prefs, locale } })),
      toggleLocale: () =>
        set((s) => ({ prefs: { ...s.prefs, locale: s.prefs.locale === "ar" ? "en" : "ar" } })),
      setPrefs: (patch) => set((s) => ({ prefs: { ...s.prefs, ...patch } })),

      updateRestaurant: (patch) =>
        set((s) => ({ data: { ...s.data, restaurant: { ...s.data.restaurant, ...patch } } })),
      updateData: (producer) => {
        const draft = structuredClone(get().data);
        const out = producer(draft) ?? draft;
        const r = RestaurantData.safeParse(out);
        if (!r.success) {
          const issue = r.error.issues[0];
          return { ok: false, error: issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "invalid" };
        }
        set({ data: r.data });
        return { ok: true };
      },
      setAssetOverride: (key, override) =>
        set((s) => {
          const next = { ...s.assetOverrides };
          if (override) next[key] = override;
          else delete next[key];
          return { assetOverrides: next };
        }),
      setPrimaryColor: (hex) =>
        set((s) => ({
          data: {
            ...s.data,
            restaurant: { ...s.data.restaurant, theme: { ...s.data.restaurant.theme, primary: hex } },
          },
        })),
      setCurrency: (code) =>
        set((s) => ({ data: changeCurrency(s.data, code, currencyInfo(code).minor) })),

      resetDemo: () => set({ ...initialData(get().prefs.locale) }),

      exportDemo: () => ({
        format: EXPORT_FORMAT,
        version: STORE_VERSION,
        exported_at: new Date().toISOString(),
        data: get().data,
        assetOverrides: get().assetOverrides,
      }),

      importDemo: (raw) => {
        // Accept our export file, or a bare restaurant JSON (like the seed file).
        const asFile = DemoFile.safeParse(raw);
        if (asFile.success) {
          set({ data: asFile.data.data, assetOverrides: asFile.data.assetOverrides });
          return { ok: true };
        }
        const asData = RestaurantData.safeParse(raw);
        if (asData.success) {
          set({ data: asData.data, assetOverrides: {} });
          return { ok: true };
        }
        const issue = asFile.error.issues[0] ?? asData.error.issues[0];
        return { ok: false, error: issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "?" };
      },
    }),
    {
      name: STORE_NAME,
      version: STORE_VERSION,
      storage: createJSONStorage(() => demoStorage),
      skipHydration: true,
      partialize: (s): DemoData => ({ data: s.data, prefs: s.prefs, assetOverrides: s.assetOverrides }),
      // Older saves keep the visitor's preferences but restart from the new seed.
      migrate: migrateDemo,
      // If stored data no longer matches the schema, start again from the seed.
      merge: (persisted, current) => {
        const p = persisted as Partial<DemoData> | undefined;
        const data = RestaurantData.safeParse(p?.data);
        return {
          ...current,
          data: data.success ? data.data : current.data,
          prefs: { ...current.prefs, ...(p?.prefs ?? {}) },
          assetOverrides: p?.assetOverrides ?? current.assetOverrides,
        };
      },
    },
  ),
);

/** Convenience selectors */
export const useLocale = () => useDemo((s) => s.prefs.locale);
export const useRestaurant = () => useDemo((s) => s.data.restaurant);
