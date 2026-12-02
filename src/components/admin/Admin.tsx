"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore, type ComponentType } from "react";
import {
  ChefHat,
  ChevronRight,
  Database,
  GraduationCap,
  LayoutDashboard,
  ListOrdered,
  Palette,
  Smartphone,
  Sparkles,
  Star,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useT, type MessageKey } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useCatalog } from "@/lib/catalog";
import { ensureHistory } from "@/lib/history";
import { BrandMark } from "@/components/ui/BrandMark";
import { LangToggle } from "@/components/ui/LangToggle";
import { Overview } from "./Overview";
import { BrandSection, DataSection } from "./Sections";
import { IngredientsEditor } from "./editors/IngredientsEditor";
import { StepsEditor } from "./editors/StepsEditor";
import { PresetsEditor } from "./editors/PresetsEditor";
import { RecipesEditor } from "./editors/RecipesEditor";
import { OffersEditor } from "./editors/OffersEditor";
import { StaffEditor } from "./editors/StaffEditor";

const SECTIONS: { key: string; label: MessageKey; icon: typeof Palette; C: ComponentType }[] = [
  { key: "overview", label: "admin.s_overview", icon: LayoutDashboard, C: Overview },
  { key: "brand", label: "admin.s_brand", icon: Palette, C: BrandSection },
  { key: "ingredients", label: "admin.s_ingredients", icon: UtensilsCrossed, C: IngredientsEditor },
  { key: "steps", label: "admin.s_steps", icon: ListOrdered, C: StepsEditor },
  { key: "presets", label: "admin.s_presets", icon: Star, C: PresetsEditor },
  { key: "recipes", label: "admin.s_recipes", icon: GraduationCap, C: RecipesEditor },
  { key: "offers", label: "admin.s_offers", icon: Sparkles, C: OffersEditor },
  { key: "staff", label: "admin.s_staff", icon: Users, C: StaffEditor },
  { key: "data", label: "admin.s_data", icon: Database, C: DataSection },
];

function useHash(): string {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("hashchange", cb);
      return () => window.removeEventListener("hashchange", cb);
    },
    () => window.location.hash.slice(1),
    () => "",
  );
}

/** Manager dashboard + editors. Sections live in the URL hash (#ingredients…). */
export function Admin() {
  const { t, pick } = useT();
  const r = useDemo((s) => s.data.restaurant);
  const hash = useHash();
  const cat = useCatalog();
  // Demo history is only needed here (dashboard), so customers never pay for it.
  useEffect(() => {
    if (cat) ensureHistory(cat);
  }, [cat]);
  const current = SECTIONS.find((s) => s.key === hash) ?? SECTIONS[0]!;
  const Section = current.C;

  const nav = (vertical: boolean) =>
    SECTIONS.map((s) => {
      const Icon = s.icon;
      const on = s.key === current.key;
      return (
        <a
          key={s.key}
          href={`#${s.key}`}
          aria-current={on ? "page" : undefined}
          className={
            vertical
              ? `flex h-11 items-center gap-2.5 rounded-xl px-3 text-[15px] ${on ? "bg-brand font-bold text-brand-ink" : "text-paper/80 hover:bg-white/8"}`
              : `flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm ${on ? "bg-ink font-bold text-paper" : "bg-white text-ink ring-1 ring-line"}`
          }
        >
          <Icon size={vertical ? 18 : 16} aria-hidden="true" />
          {t(s.label)}
        </a>
      );
    });

  const links = (
    <div className="flex flex-wrap gap-2">
      <Link href="/order/" className="btn-ghost h-10 px-3.5">
        <Smartphone size={16} aria-hidden="true" />
        {t("admin.openCustomer")}
      </Link>
      <Link href="/kitchen/" className="btn-ghost h-10 px-3.5">
        <ChefHat size={16} aria-hidden="true" />
        {t("admin.openKitchen")}
      </Link>
      <Link href="/train/" className="btn-ghost h-10 px-3.5">
        <GraduationCap size={16} aria-hidden="true" />
        {t("admin.openTraining")}
      </Link>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#F7F3EE] lg:flex">
      {/* Sidebar (desktop) */}
      <nav className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-1 overflow-y-auto bg-ink px-4 pb-6 pt-6 text-paper lg:flex" aria-label={t("admin.menu")}>
        <div className="mb-4 flex items-center gap-2.5 px-2">
          <BrandMark size={36} />
          <b className="text-lg leading-tight">
            {pick(r.name)} · {t("admin.title")}
          </b>
        </div>
        {nav(true)}
        <div className="mt-auto px-2 pt-6">
          <LangToggle tone="dark" />
        </div>
      </nav>

      <div className="min-w-0 flex-1">
        {/* Top bar (phones/tablets) */}
        <header className="sticky top-0 z-30 border-b border-line bg-[#F7F3EE]/95 pt-[calc(var(--safe-top)+10px)] backdrop-blur lg:hidden">
          <div className="flex items-center gap-2.5 px-4 pb-2">
            <Link href="/" aria-label={t("common.back")} className="grid size-10 place-items-center rounded-full bg-white ring-1 ring-line">
              <ChevronRight size={18} className="rotate-180 rtl:rotate-0" aria-hidden="true" />
            </Link>
            <BrandMark size={34} />
            <b className="min-w-0 flex-1 truncate text-base">
              {pick(r.name)} · {t("admin.title")}
            </b>
            <LangToggle />
          </div>
          <nav className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-2.5" aria-label={t("admin.menu")}>
            {nav(false)}
          </nav>
        </header>

        <main className="mx-auto flex max-w-[1100px] flex-col gap-4 px-4 pb-[calc(var(--safe-bottom)+40px)] pt-5 sm:px-6 lg:px-9 lg:pt-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{t(current.label)}</h1>
              {current.key === "overview" && (
                <span className="rounded-full bg-gold/25 px-2.5 py-0.5 text-xs font-bold">{t("admin.demoData")}</span>
              )}
            </div>
            {links}
          </div>
          {current.key !== "overview" && current.key !== "data" && <p className="-mt-2 text-sm text-muted">{t("admin.liveNote")}</p>}
          <Section />
        </main>
      </div>
    </div>
  );
}
