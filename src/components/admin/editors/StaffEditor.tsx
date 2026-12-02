"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { useT } from "@/i18n";
import { useDemo } from "@/store/demo";
import { useTraining } from "@/store/training";
import { useUi } from "@/lib/ui";
import { useCatalog } from "@/lib/catalog";
import type { Catalog } from "@/engine/catalog";
import { StaffRole, type StaffProfile } from "@/engine/types";
import { readiness } from "@/engine/training/progress";
import { uniqueKey } from "@/engine/recipeEdit";
import { BiField, DeleteButton, Panel, SelectField } from "../ui";
import { ListDetail, SaveRow } from "./layers/ListDetail";

type Role = StaffProfile["role"];

/** Staff profiles and the recipes each one must learn. */
export function StaffEditor() {
  const { t, pick, num } = useT();
  const cat = useCatalog();
  const data = useDemo((s) => s.data);
  const updateData = useDemo((s) => s.updateData);
  const attempts = useTraining((s) => s.attempts);
  const toast = useUi((s) => s.toast);
  const [selected, setSelected] = useState<string | null>(null);
  const ready = useMemo(
    () => new Map(data.staff.map((s) => [s.key, readiness(data.training, s, attempts).percent])),
    [data.staff, data.training, attempts],
  );
  if (!cat) return null;
  const current = data.staff.find((s) => s.key === selected) ?? null;

  const add = () => {
    const key = uniqueKey("staff", data.staff.map((s) => s.key), Math.random, "staff");
    const first = data.training.recipes[0]?.key;
    const r = updateData((d) => {
      d.staff.push({
        key,
        name: { ar: t("editorsB.newStaffName"), en: "New staff" },
        role: "new",
        shift: { ar: "", en: "" },
        assigned: first ? [first] : [],
      });
    });
    if (!r.ok) toast(r.error, "bad");
    else {
      setSelected(key);
      toast(t("editorsB.added"));
    }
  };

  return (
    <ListDetail
      hint={t("editorsB.staffHint")}
      selected={current ? current.key : null}
      onSelect={setSelected}
      onAdd={add}
      addLabel={t("editorsB.newStaff")}
      items={data.staff.map((s) => ({
        key: s.key,
        title: pick(s.name),
        subtitle: `${t(`train.role_${s.role}`)}${pick(s.shift) ? ` · ${pick(s.shift)}` : ""} · ${t("editorsB.readiness", { n: ready.get(s.key) ?? 0 })}`,
        thumb: <span className="grid size-11 place-items-center rounded-full bg-gold text-lg font-bold text-night">{pick(s.name).slice(0, 1)}</span>,
        tag: <span className="sr-only">{num(ready.get(s.key) ?? 0)}</span>,
      }))}
    >
      {current ? (
        <StaffForm key={current.key} cat={cat} staff={current} canDelete={data.staff.length > 1} onDeleted={() => setSelected(null)} />
      ) : (
        <Panel>
          <p className="text-muted">{t("editorsB.pickToEdit")}</p>
        </Panel>
      )}
    </ListDetail>
  );
}

function StaffForm({ cat, staff, canDelete, onDeleted }: { cat: Catalog; staff: StaffProfile; canDelete: boolean; onDeleted: () => void }) {
  const { t, pick } = useT();
  const updateData = useDemo((s) => s.updateData);
  const toast = useUi((s) => s.toast);
  const [original, setOriginal] = useState(staff);
  const [draft, setDraft] = useState(staff);
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  const recipes = cat.data.training.recipes;

  const save = () => {
    const r = updateData((d) => {
      d.staff = d.staff.map((s) => (s.key === staff.key ? draft : s));
    });
    if (!r.ok) toast(r.error, "bad");
    else {
      setOriginal(draft);
      toast(t("editorsB.saved"));
    }
  };
  const remove = () => {
    if (!canDelete) {
      toast(t("editorsB.keepOneStaff"), "bad");
      return;
    }
    const r = updateData((d) => {
      d.staff = d.staff.filter((s) => s.key !== staff.key);
    });
    if (!r.ok) toast(r.error, "bad");
    else {
      toast(t("editorsB.deleted"));
      onDeleted();
    }
  };
  const toggle = (key: string) =>
    setDraft({
      ...draft,
      assigned: draft.assigned.includes(key) ? draft.assigned.filter((k) => k !== key) : [...draft.assigned, key],
    });

  return (
    <Panel title={pick(draft.name) || "—"} actions={<DeleteButton label={t("editorsB.deleteStaff")} onConfirm={remove} />}>
      <div className="flex flex-col gap-4">
        <BiField label={t("editorsB.staffName")} value={draft.name} maxLength={24} onChange={(name) => setDraft({ ...draft, name })} />
        <SelectField<Role>
          label={t("editorsB.role")}
          value={draft.role}
          onChange={(role) => setDraft({ ...draft, role })}
          options={StaffRole.options.map((r) => ({ value: r, label: t(`train.role_${r}`) }))}
        />
        <BiField label={t("editorsB.shift")} value={draft.shift} maxLength={32} onChange={(shift) => setDraft({ ...draft, shift })} />
        <fieldset>
          <legend className="label">{t("editorsB.assigned")}</legend>
          {recipes.length === 0 && <p className="text-sm text-muted">{t("editorsB.noRecipesYet")}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {recipes.map((r) => {
              const on = draft.assigned.includes(r.key);
              return (
                <button
                  key={r.key}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(r.key)}
                  className={`flex min-h-12 items-center gap-2.5 rounded-2xl px-3.5 text-start text-sm font-bold ${
                    on ? "bg-brand-soft ring-2 ring-brand" : "bg-white ring-1 ring-line"
                  }`}
                >
                  <span className={`grid size-6 shrink-0 place-items-center rounded-md ${on ? "bg-brand text-brand-ink" : "ring-1 ring-ink/25"}`}>
                    {on && <Check size={15} aria-hidden="true" />}
                  </span>
                  {pick(r.name)}
                </button>
              );
            })}
          </div>
        </fieldset>
        <SaveRow dirty={dirty} canSave={pick(draft.name).trim() !== ""} onSave={save} onReset={() => setDraft(original)} />
      </div>
    </Panel>
  );
}
