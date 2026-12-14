"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";

import {
  addBudgetTemplate,
  addPayment,
  createBudgetItem,
  deleteBudgetItem,
  removeBudgetTemplate,
  removePayment,
  setBudgetTotal,
  updateBudgetItem,
  type BudgetItemInput,
  type BudgetPatch,
} from "@/app/actions/budget";
import { confetti } from "@/app/checklist/confetti";
import DateInput from "@/app/components/DateInput";
import RemoveTemplate from "@/app/checklist/RemoveTemplate";
import CategoryManager from "@/app/components/CategoryManager";
import { saveCategories } from "@/app/actions/categories";
import NewItemModal from "./NewItemModal";
import { usePlanPaths } from "@/app/checklist/plan-paths";
import { BUDGET_TEMPLATE, PAYMENT_KIND_LABELS, formatMoney, formatMoneyShort, itemCost, moneyInput, parseMoney, paymentStatus } from "@/app/lib/budget";
import {
  categoryOf,
  dayNumber,
  formatDate,
  plural,
  type CategoryDef,
  type CategoryKey,
  type ChecklistCategory,
} from "@/app/lib/checklist";
import type { BudgetItem, BudgetPayment } from "@/db/schema";

type TaskLite = { id: number; title: string; done: boolean; phase: string; dueDate: string | null };

type Props = {
  initialItems: BudgetItem[];
  initialTotal: number | null;
  tasks: TaskLite[];
  initialCategories: ChecklistCategory[];
  today: string;
};


export default function BudgetClient({ initialItems, initialTotal, tasks, initialCategories, today }: Props) {
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [categories, setCategories] = useState(initialCategories);
  const [managing, setManaging] = useState(false);
  /** Prázdne kategórie, ktoré si používateľ otvoril, aby do nich pridal položky. */
  const [opened, setOpened] = useState<Set<string>>(() => new Set());
  /** Drag & drop položky medzi kategóriami. */
  const [drag, setDrag] = useState<{ id: number; over: string | null } | null>(null);
  const catOf = useCallback((i: { category: string }) => categoryOf(categories, i.category), [categories]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [draft, setDraft] = useState<{ category: CategoryKey; title: string; amount: string } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const todayN = dayNumber(today);
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const showToast = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    clearTimeout(toastTimer.current);
    setToast({ text, tone });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  const fail = useCallback((e: unknown) => showToast(e instanceof Error ? e.message : "Niečo sa pokazilo.", "err"), [showToast]);

  /* ---------- súčty ---------- */

  const sums = useMemo(() => {
    const cost = items.reduce((a, i) => a + itemCost(i), 0);
    const paid = items.reduce((a, i) => a + Math.min(i.paid, itemCost(i) || i.paid), 0);
    const byCat = categories.map((c) => {
      const list = items.filter((i) => catOf(i).key === c.key);
      return { cat: c, cost: list.reduce((a, i) => a + itemCost(i), 0), paid: list.reduce((a, i) => a + i.paid, 0), n: list.length };
    })
      .filter((r) => r.n > 0)
      .sort((a, b) => b.cost - a.cost);
    return { cost, paid, unpaid: Math.max(0, cost - paid), free: total === null ? null : total - cost, byCat };
  }, [items, total, categories, catOf]);

  /** Prepojenie s checklistom. */
  const insights = useMemo(() => {
    const doneUnpaid = items.filter((i) => {
      const t = i.taskId !== null ? taskById.get(i.taskId) : undefined;
      return t?.done && itemCost(i) > i.paid;
    });
    const upcoming = items
      .flatMap((i) => {
        const t = i.taskId !== null ? taskById.get(i.taskId) : undefined;
        if (!t || t.done) return [];
        const d = t.dueDate;
        if (!d) return [];
        const diff = dayNumber(d) - todayN;
        return diff <= 60 ? [{ item: i, task: t, deadline: d, diff }] : [];
      })
      .sort((a, b) => a.diff - b.diff);
    const payments = items
      .filter((i) => i.dueDate && itemCost(i) > i.paid)
      .map((i) => ({ item: i, diff: dayNumber(i.dueDate!) - todayN }))
      .sort((a, b) => a.diff - b.diff);
    const deposits = items.filter((i) => i.deposit !== null && i.paid < i.deposit);
    return { doneUnpaid, upcoming, payments, deposits };
  }, [items, taskById, todayN]);

  /* ---------- zmeny ---------- */

  const patch = useCallback(
    async (id: number, p: BudgetPatch) => {
      const before = items.find((i) => i.id === id);
      if (!before) return;
      setItems((list) => list.map((i) => (i.id === id ? { ...i, ...p } : i)));
      try {
        await updateBudgetItem(id, p);
      } catch (e) {
        setItems((list) => list.map((i) => (i.id === id ? before : i)));
        fail(e);
      }
    },
    [items, fail],
  );

  /** Zaplatenie (záloha / splátka / doplatok). Konfety pri úplnom zaplatení. */
  const pay = useCallback(
    async (i: BudgetItem, input: { amount: number; kind: BudgetPayment["kind"]; date: string }, el?: HTMLElement | null) => {
      try {
        const row = await addPayment(i.id, input);
        setItems((list) => list.map((x) => (x.id === i.id ? row : x)));
        const full = itemCost(row) > 0 && row.paid >= itemCost(row);
        const r = el?.getBoundingClientRect();
        if (r) confetti(r.left + r.width / 2, r.top + r.height / 2, { count: full ? 40 : 16, power: full ? 8 : 5 });
        showToast(full ? `🎉 ${row.title} — zaplatené celé!` : `💳 ${PAYMENT_KIND_LABELS[input.kind]} ${formatMoney(input.amount)} zaznamenaná.`);
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },
    [fail, showToast],
  );

  const unpay = useCallback(
    async (i: BudgetItem, paymentId: string) => {
      try {
        const row = await removePayment(i.id, paymentId);
        setItems((list) => list.map((x) => (x.id === i.id ? row : x)));
      } catch (e) {
        fail(e);
      }
    },
    [fail],
  );

  /** ✓ v riadku — doplatí zvyšok. */
  const payAll = (i: BudgetItem, el: HTMLElement) => {
    const rest = itemCost(i) - i.paid;
    if (rest > 0) void pay(i, { amount: rest, kind: i.paid > 0 ? "final" : "payment", date: today }, el);
  };

  const add = async (title: string, category: CategoryKey, planned: number) => {
    try {
      const row = await createBudgetItem({ title, category, planned });
      setItems((list) => [...list, row]);
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  };

  const closeDraft = useCallback(() => setDraft(null), []);
  const closeManager = useCallback(() => setManaging(false), []);
  const createFull = async (input: BudgetItemInput) => {
    try {
      const row = await createBudgetItem(input);
      setItems((list) => [...list, row]);
      setExpanded(row.id);
      showToast("Položka pridaná.");
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  };

  const remove = async (id: number) => {
    const before = items;
    setItems((list) => list.filter((i) => i.id !== id));
    setExpanded(null);
    try {
      await deleteBudgetItem(id);
      showToast("Položka zmazaná.");
    } catch (e) {
      setItems(before);
      fail(e);
    }
  };

  const saveTotal = async (value: number | null) => {
    const prev = total;
    setTotal(value);
    try {
      await setBudgetTotal(value);
    } catch (e) {
      setTotal(prev);
      fail(e);
    }
  };

  const seed = async (budget: number | null) => {
    setSeeding(true);
    try {
      const before = items.length;
      const rows = await addBudgetTemplate(budget);
      setItems(rows);
      if (budget !== null) setTotal(budget);
      const added = rows.length - before;
      const linked = rows.filter((r) => r.taskId !== null).length;
      showToast(
        added
          ? `Pridaných ${added} ${plural(added, "položka", "položky", "položiek")}${linked ? `, ${linked} prepojených s checklistom 🔗` : ""}`
          : "Odporúčané položky už máte.",
      );
      if (added) confetti(window.innerWidth / 2, window.innerHeight / 3, { count: 70, power: 12 });
    } catch (e) {
      fail(e);
    } finally {
      setSeeding(false);
    }
  };

  const templateRemovable = useMemo(() => {
    const titles = new Set(BUDGET_TEMPLATE.map((t) => t.title.toLowerCase()));
    return items.filter((i) => titles.has(i.title.toLowerCase()) && i.paid === 0).length;
  }, [items]);

  const scrollToCat = (key: string) =>
    requestAnimationFrame(() => document.getElementById(`cat-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));

  const openCategory = (key: string) => {
    setOpened((s) => new Set(s).add(key));
    scrollToCat(key);
  };

  const moveItem = (id: number, category: string) => {
    const item = items.find((i) => i.id === id);
    if (!item || catOf(item).key === category) return;
    void patch(id, { category });
    const c = categories.find((x) => x.key === category);
    showToast(`Presunuté do „${c?.label ?? category}“.`);
  };

  const saveCats = async (next: CategoryDef[], moves: Record<string, string>) => {
    try {
      const saved = await saveCategories(next, moves);
      const keys = new Set(saved.map((c) => c.key));
      setItems((list) => list.map((i) => (keys.has(i.category) ? i : { ...i, category: moves[i.category] ?? categoryOf(saved, i.category).key })));
      setCategories(saved);
      showToast("Kategórie uložené.");
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  };

  const counts = items.reduce((m, i) => m.set(catOf(i).key, (m.get(catOf(i).key) ?? 0) + 1), new Map<string, number>());

  return (
    <>
      <Hero total={total} sums={sums} count={items.length} onTotal={saveTotal} />

      {items.length === 0 ? (
        <EmptyState seeding={seeding} total={total} categories={categories} onSeed={seed} onBlank={() => add("Prvý výdavok", categoryOf(categories, "other").key, 0)} />
      ) : (
        <>
          <div className="mt-6 grid lg:grid-cols-[1.4fr_1fr] gap-5 items-start">
            <CategoryBars rows={sums.byCat} total={total} onPick={scrollToCat} />
            <Insights insights={insights} />
          </div>

          <div className="mt-8 flex flex-wrap items-end justify-between gap-3 mb-3">
            <h2 className="font-serif text-3xl text-brand-900">
              Položky
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-slate-500 hidden sm:inline">Sumy upravíte kliknutím · položky presúvajte ťahaním za ⠿</span>
              <button
                onClick={() => setManaging(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white/80 border border-brand-100 text-sm font-semibold text-brand-700 hover:bg-white hover:border-brand-300 transition-colors"
              >
                🏷️ Kategórie
              </button>
            </div>
          </div>

          <div className="grid gap-4">
            {categories.map((cat) => {
              const list = items.filter((i) => catOf(i).key === cat.key);
              const isTarget = drag !== null && drag.over === cat.key;
              // Prázdnu kategóriu ukážeme, keď si ju otvoril, alebo počas ťahania (dá sa do nej pustiť).
              if (list.length === 0 && !opened.has(cat.key) && !drag) return null;
              const cost = list.reduce((a, i) => a + itemCost(i), 0);
              return (
                <section
                  key={cat.key}
                  id={`cat-${cat.key}`}
                  onDragOver={(e) => {
                    if (!drag) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (drag.over !== cat.key) setDrag({ ...drag, over: cat.key });
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (drag) moveItem(drag.id, cat.key);
                    setDrag(null);
                  }}
                  className={`cl-in scroll-mt-24 rounded-3xl bg-white/75 backdrop-blur-md border shadow-md shadow-brand-900/5 overflow-hidden transition-all ${
                    isTarget ? "border-brand-400 ring-4 ring-brand-200 scale-[1.01]" : "border-white"
                  }`}
                >
                  <header className="flex items-center gap-3 px-4 sm:px-5 py-3 border-b border-slate-100">
                    <span className={`w-9 h-9 rounded-xl border flex items-center justify-center text-lg ${cat.chip}`} aria-hidden="true">
                      {cat.emoji}
                    </span>
                    <h3 className="font-serif text-xl text-brand-900 flex-1">{cat.label}</h3>
                    <span className="font-semibold tabular-nums text-slate-800">{formatMoney(cost)}</span>
                  </header>
                  {/* hlavička stĺpcov */}
                  <div className="hidden md:grid grid-cols-[1fr_7.5rem_7.5rem_10rem_2rem] gap-3 px-5 pt-2 text-[11px] uppercase tracking-wider text-slate-400">
                    <span>Položka</span>
                    <span className="text-right">Plán</span>
                    <span className="text-right">Skutočnosť</span>
                    <span className="text-right">Zaplatené</span>
                    <span />
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {list.map((i) => (
                      <ItemRow
                        key={i.id}
                        item={i}
                        task={i.taskId !== null ? (taskById.get(i.taskId) ?? null) : null}
                        tasks={tasks}
                        expanded={expanded === i.id}
                        onExpand={() => setExpanded((x) => (x === i.id ? null : i.id))}
                        today={today}
                        onPatch={(p) => patch(i.id, p)}
                        onPayAll={(el) => payAll(i, el)}
                        onPay={(input, el) => pay(i, input, el)}
                        onUnpay={(pid) => unpay(i, pid)}
                        onDelete={() => remove(i.id)}
                        dragging={drag?.id === i.id}
                        // Až po začatí ťahania (zmena DOM priamo v dragstart by ho v Chrome zrušila).
                        onDragStart={() => setTimeout(() => setDrag({ id: i.id, over: null }))}
                        onDragEnd={() => setDrag(null)}
                        categories={categories}
                      />
                    ))}
                    {list.length === 0 && (
                      <li className={`px-5 py-4 text-sm text-center ${drag ? "text-brand-700" : "text-slate-400"}`}>{drag ? "Pustite položku sem" : "Zatiaľ prázdne — pridajte prvú položku"}</li>
                    )}
                  </ul>
                  <AddItem onAdd={(title, amount) => add(title, cat.key, amount)} onOpen={(title, amount) => setDraft({ category: cat.key, title, amount })} />
                </section>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className="text-sm text-slate-500 self-center">Ďalšia kategória:</span>
            {categories
              .filter((c) => !items.some((i) => catOf(i).key === c.key) && !opened.has(c.key))
              .map((c) => (
                <button key={c.key} onClick={() => openCategory(c.key)} className={`px-3 py-1 rounded-full text-xs border hover:-translate-y-px transition-transform ${c.chip}`}>
                  {c.emoji} {c.label}
                </button>
              ))}
            <button onClick={() => setManaging(true)} className="px-3 py-1 rounded-full text-xs border border-dashed border-brand-300 text-brand-700 hover:bg-brand-50">
              + vlastná kategória
            </button>
          </div>

          <div className="mt-8 text-center">
            <button
              onClick={() => seed(null)}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/70 border border-brand-100 text-sm text-slate-500 hover:bg-white hover:text-brand-700 transition-colors disabled:opacity-60"
            >
              ✨ {seeding ? "Dopĺňam…" : "Doplniť chýbajúce odporúčané položky"}
            </button>
            <div className="mt-2 flex justify-center">
              <RemoveTemplate
                count={templateRemovable}
                label="Zrušiť odporúčané rozdelenie"
                question={`Zmazať ${templateRemovable} ${plural(templateRemovable, "položku", "položky", "položiek")} z odporúčaného rozdelenia?`}
                note="Položky, pri ktorých už máte zaznamenanú platbu, aj vaše vlastné položky ostanú. Celkový rozpočet sa nezmení."
                onConfirm={async () => {
                  try {
                    setItems(await removeBudgetTemplate());
                    setExpanded(null);
                    showToast("Odporúčané položky sú preč.");
                  } catch (e) {
                    fail(e);
                  }
                }}
              />
            </div>
          </div>
        </>
      )}

      {managing && (
        <CategoryManager categories={categories} counts={counts} noun={["položka", "položky", "položiek"]} onClose={closeManager} onSave={saveCats} />
      )}
      {draft && (
        <NewItemModal
          category={draft.category}
          initialTitle={draft.title}
          initialPlanned={draft.amount}
          tasks={tasks}
          categories={categories}
          today={today}
          onClose={closeDraft}
          onCreate={createFull}
        />
      )}
      {toast && (
        <div
          role="status"
          className={`cl-in fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] px-5 py-3 rounded-full shadow-2xl text-sm font-medium backdrop-blur-md ${
            toast.tone === "err" ? "bg-rose-600/95 text-white" : "bg-brand-900/90 text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </>
  );
}

/* ---------- hlavička ---------- */

function Hero({
  total,
  sums,
  count,
  onTotal,
}: {
  total: number | null;
  sums: { cost: number; paid: number; unpaid: number; free: number | null };
  count: number;
  onTotal: (v: number | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const over = sums.free !== null && sums.free < 0;
  // Os pruhu: celkový rozpočet, pri prekročení náklady.
  const scale = Math.max(total ?? 0, sums.cost, 1);
  const seg = (v: number) => `${(Math.max(0, v) / scale) * 100}%`;

  const commit = () => {
    const v = parseMoney(draft);
    if (v === null || !Number.isNaN(v)) onTotal(v);
    setEditing(false);
  };

  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-800 via-brand-700 to-brand-500 text-white shadow-2xl shadow-brand-900/25 p-6 sm:p-8">
      <div aria-hidden="true" className="absolute -top-20 -left-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
      <div aria-hidden="true" className="absolute -bottom-24 right-0 w-96 h-72 rounded-full bg-emerald-300/20 blur-3xl" />
      <div aria-hidden="true" className="absolute top-5 right-8 text-6xl opacity-10 -rotate-12 select-none">
        💶
      </div>

      <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] items-end">
        <div>
          <p className="uppercase tracking-[0.35em] text-white/70 text-[11px] mb-2">Svadobný rozpočet</p>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commit();
              }}
              className="flex items-center gap-2"
            >
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                inputMode="decimal"
                placeholder="napr. 15 000"
                aria-label="Celkový rozpočet v eurách"
                className="w-56 h-14 rounded-2xl bg-white/95 text-slate-900 px-4 font-serif text-3xl tabular-nums focus:outline-none focus:ring-4 focus:ring-white/40"
              />
              <span className="font-serif text-3xl">€</span>
            </form>
          ) : (
            <button
              onClick={() => {
                setDraft(moneyInput(total));
                setEditing(true);
              }}
              className="group text-left"
              title="Zmeniť celkový rozpočet"
            >
              <span className="font-serif text-5xl sm:text-6xl leading-none tabular-nums">{total === null ? "Nastaviť rozpočet" : formatMoney(total)}</span>
              <span className="ml-3 text-sm text-white/60 group-hover:text-white transition-colors">✎ upraviť</span>
            </button>
          )}
          <p className="mt-3 text-white/85">
            {total === null
              ? "Zadajte, koľko chcete na svadbu minúť, a uvidíte, koľko vám ešte ostáva."
              : over
                ? `⚠ Plánované výdavky prekračujú rozpočet o ${formatMoney(-sums.free!)}.`
                : sums.free === 0
                  ? `Rozpočet je rozdelený do posledného eura — ${count} ${plural(count, "položka", "položky", "položiek")}.`
                  : `Ešte máte voľných ${formatMoney(sums.free ?? 0)} — ${count} ${plural(count, "položka", "položky", "položiek")} v rozpočte.`}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:w-[26rem]">
          <Tile label="naplánované" value={formatMoneyShort(sums.cost)} sub={total ? `${Math.round((sums.cost / total) * 100)} % rozpočtu` : undefined} />
          <Tile label="zaplatené" value={formatMoneyShort(sums.paid)} sub={sums.cost ? `${Math.round((sums.paid / sums.cost) * 100)} % nákladov` : undefined} />
          <Tile label={over ? "prekročené" : "voľné"} value={sums.free === null ? "—" : formatMoneyShort(Math.abs(sums.free))} alert={over} />
        </div>
      </div>

      {/* pruh: zaplatené | zostáva doplatiť | voľné */}
      {(total !== null || sums.cost > 0) && (
        <div className="relative mt-7">
          <div className="relative flex h-4 rounded-full bg-white/15 overflow-hidden gap-[2px]">
            <span className="h-full bg-emerald-300 transition-[width] duration-700 ease-out" style={{ width: seg(sums.paid) }} title={`Zaplatené: ${formatMoney(sums.paid)}`} />
            <span
              className={`h-full transition-[width] duration-700 ease-out ${over ? "bg-rose-300" : "bg-white/70"}`}
              style={{ width: seg(sums.unpaid) }}
              title={`Zostáva doplatiť: ${formatMoney(sums.unpaid)}`}
            />
          </div>
          {over && total !== null && (
            <span className="absolute -top-1.5 h-7 w-0.5 bg-white rounded-full" style={{ left: seg(total) }} title={`Rozpočet: ${formatMoney(total)}`} />
          )}
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/80">
            <Legend swatch="bg-emerald-300" label="Zaplatené" value={formatMoney(sums.paid)} />
            <Legend swatch={over ? "bg-rose-300" : "bg-white/70"} label="Zostáva doplatiť" value={formatMoney(sums.unpaid)} />
            {sums.free !== null && sums.free > 0 && <Legend swatch="bg-white/15 border border-white/30" label="Voľné" value={formatMoney(sums.free)} />}
          </div>
        </div>
      )}
    </section>
  );
}

function Tile({ label, value, sub, alert }: { label: string; value: string; sub?: string; alert?: boolean }) {
  return (
    <div className={`rounded-2xl px-3 py-2.5 border ${alert ? "bg-rose-500/90 border-rose-300/60" : "bg-white/12 border-white/20"}`}>
      <div className="font-serif text-xl sm:text-2xl leading-none tabular-nums whitespace-nowrap">{value}</div>
      <div className="mt-1 text-[11px] uppercase tracking-wider text-white/75">{label}</div>
      {sub && <div className="text-[11px] text-white/60 tabular-nums">{sub}</div>}
    </div>
  );
}

function Legend({ swatch, label, value }: { swatch: string; label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`w-2.5 h-2.5 rounded-sm ${swatch}`} aria-hidden="true" />
      {label} <strong className="text-white tabular-nums">{value}</strong>
    </span>
  );
}

/* ---------- výdavky podľa kategórií ---------- */

function CategoryBars({
  rows,
  total,
  onPick,
}: {
  rows: { cat: ChecklistCategory; cost: number; paid: number; n: number }[];
  total: number | null;
  onPick: (k: CategoryKey) => void;
}) {
  const max = Math.max(1, ...rows.map((r) => r.cost));
  const sum = rows.reduce((a, r) => a + r.cost, 0);
  return (
    <section className="rounded-3xl bg-white/75 backdrop-blur-md border border-white shadow-md shadow-brand-900/5 p-5">
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="font-serif text-2xl text-brand-900">Výdavky podľa kategórií</h2>
        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-brand-600" aria-hidden="true" /> zaplatené
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-brand-200" aria-hidden="true" /> plán
          </span>
        </div>
      </div>
      <ul className="grid gap-2.5">
        {rows.map((r) => {
          const share = sum ? Math.round((r.cost / (total ?? sum)) * 100) : 0;
          return (
            <li key={r.cat.key}>
              <button
                onClick={() => onPick(r.cat.key)}
                title={`${r.cat.label}: ${formatMoney(r.cost)}, zaplatené ${formatMoney(r.paid)} — prejsť na položky`}
                className="group w-full grid grid-cols-[1.75rem_8rem_1fr_auto] sm:grid-cols-[1.75rem_10rem_1fr_auto] items-center gap-2 rounded-xl px-1.5 py-1 -mx-1.5 transition-colors hover:bg-slate-50"
              >
                <span aria-hidden="true" className="text-lg">
                  {r.cat.emoji}
                </span>
                <span className="text-sm text-slate-700 text-left truncate">{r.cat.label}</span>
                <span className="relative h-3 rounded-full bg-slate-100 overflow-hidden">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-brand-200 transition-[width] duration-700" style={{ width: `${(r.cost / max) * 100}%` }} />
                  <span
                    className="absolute inset-y-0 left-0 rounded-full bg-brand-600 transition-[width] duration-700"
                    style={{ width: `${(Math.min(r.paid, r.cost) / max) * 100}%` }}
                  />
                </span>
                <span className="text-sm tabular-nums text-slate-800 text-right whitespace-nowrap">
                  {formatMoneyShort(r.cost)} <span className="text-xs text-slate-400 w-9 inline-block">{share} %</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- prepojenie s checklistom ---------- */

function Insights({
  insights,
}: {
  insights: {
    doneUnpaid: BudgetItem[];
    upcoming: { item: BudgetItem; task: TaskLite; deadline: string; diff: number }[];
    payments: { item: BudgetItem; diff: number }[];
    deposits: BudgetItem[];
  };
}) {
  const { doneUnpaid, upcoming, payments, deposits } = insights;
  const paths = usePlanPaths();
  const empty = !doneUnpaid.length && !upcoming.length && !payments.length && !deposits.length;
  return (
    <section className="rounded-3xl bg-white/75 backdrop-blur-md border border-white shadow-md shadow-brand-900/5 p-5">
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="font-serif text-2xl text-brand-900">Na čo myslieť</h2>
        <Link href={paths.checklist} className="text-xs font-medium text-brand-700 hover:underline">
          Checklist →
        </Link>
      </div>
      {empty && (
        <p className="text-sm text-slate-500">
          Všetko v poriadku ✨ Keď položku prepojíte s úlohou z checklistu alebo zadáte splatnosť, upozornenia sa ukážu tu.
        </p>
      )}

      {payments.length > 0 && (
        <Group title="💳 Splatné platby">
          {payments.slice(0, 4).map(({ item, diff }) => (
            <Line
              key={item.id}
              title={item.title}
              right={formatMoney(itemCost(item) - item.paid)}
              note={diff < 0 ? `${-diff} ${plural(-diff, "deň", "dni", "dní")} po splatnosti` : diff === 0 ? "splatné dnes" : `splatné ${formatDate(item.dueDate!)}`}
              tone={diff < 0 ? "alert" : diff <= 14 ? "warn" : undefined}
            />
          ))}
        </Group>
      )}

      {deposits.length > 0 && (
        <Group title="⏳ Zálohy na zaplatenie">
          {deposits.slice(0, 4).map((item) => (
            <Line key={item.id} title={item.title} right={formatMoney(item.deposit! - item.paid)} note={item.vendor || "dohodnutá záloha"} tone="warn" />
          ))}
        </Group>
      )}

      {doneUnpaid.length > 0 && (
        <Group title="✅ Úloha hotová, ale nedoplatené">
          {doneUnpaid.slice(0, 4).map((item) => (
            <Line key={item.id} title={item.title} right={formatMoney(itemCost(item) - item.paid)} note="zostáva doplatiť" tone="warn" href={`${paths.checklist}?uloha=${item.taskId}`} />
          ))}
        </Group>
      )}

      {upcoming.length > 0 && (
        <Group title="🗓️ Blíži sa úloha s výdavkom">
          {upcoming.slice(0, 4).map(({ item, task, deadline, diff }) => (
            <Line
              key={item.id}
              title={task.title}
              right={formatMoney(itemCost(item))}
              note={diff < 0 ? `úloha ${-diff} ${plural(-diff, "deň", "dni", "dní")} po termíne` : diff === 0 ? "termín dnes" : `termín ${formatDate(deadline)}`}
              tone={diff < 0 ? "alert" : undefined}
              href={`${paths.checklist}?uloha=${task.id}`}
            />
          ))}
        </Group>
      )}
    </section>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-3 first:mt-0">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">{title}</h3>
      <ul className="grid gap-1">{children}</ul>
    </div>
  );
}

function Line({ title, right, note, tone, href }: { title: string; right: string; note: string; tone?: "alert" | "warn"; href?: string }) {
  const body = (
    <>
      <span className={`w-1.5 self-stretch rounded-full ${tone === "alert" ? "bg-rose-400" : tone === "warn" ? "bg-amber-400" : "bg-brand-300"}`} aria-hidden="true" />
      <span className="flex-1 min-w-0">
        <span className="block truncate text-sm text-slate-800">{title}</span>
        <span className={`block text-xs ${tone === "alert" ? "text-rose-600 font-medium" : "text-slate-500"}`}>{note}</span>
      </span>
      <span className="text-sm font-semibold tabular-nums text-slate-800">{right}</span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-brand-50 transition-colors">
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">{body}</div>
      )}
    </li>
  );
}

/* ---------- riadok položky ---------- */

function MoneyCell({ value, onSave, placeholder, label, strong }: { value: number | null; onSave: (v: number | null) => void; placeholder?: string; label: string; strong?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const bad = draft !== null && Number.isNaN(parseMoney(draft) as number);
  return (
    <input
      value={draft ?? (value === null ? "" : formatMoney(value))}
      onFocus={(e) => {
        setDraft(moneyInput(value));
        e.currentTarget.select();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== null && !bad) {
          const v = parseMoney(draft);
          if (v !== value) onSave(v);
        }
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(null);
          e.currentTarget.blur();
        }
      }}
      inputMode="decimal"
      placeholder={placeholder}
      aria-label={label}
      aria-invalid={bad}
      className={`w-full h-9 rounded-xl border bg-transparent px-2 text-right tabular-nums text-sm hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200 transition-colors ${
        bad ? "border-rose-300" : "border-transparent hover:border-slate-200"
      } ${strong ? "font-semibold text-slate-900" : "text-slate-600"}`}
    />
  );
}

function ItemRow({
  item,
  task,
  tasks,
  expanded,
  onExpand,
  onPatch,
  onPayAll,
  onPay,
  onUnpay,
  onDelete,
  today,
  dragging,
  onDragStart,
  onDragEnd,
  categories,
}: {
  item: BudgetItem;
  task: TaskLite | null;
  tasks: TaskLite[];
  expanded: boolean;
  today: string;
  onExpand: () => void;
  onPatch: (p: BudgetPatch) => void;
  onPayAll: (el: HTMLElement) => void;
  onPay: (input: { amount: number; kind: BudgetPayment["kind"]; date: string }, el?: HTMLElement | null) => Promise<boolean>;
  onUnpay: (paymentId: string) => void;
  onDelete: () => void;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  categories: ChecklistCategory[];
}) {
  const paths = usePlanPaths();
  const [title, setTitle] = useState(item.title);
  /** Ťahať sa dá iba za úchyt — inak by sa nedalo označovať text v poliach. */
  const [armed, setArmed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const cost = itemCost(item);
  const paidPct = cost ? Math.min(100, (item.paid / cost) * 100) : 0;
  const fully = cost > 0 && item.paid >= cost;
  const overPlan = item.actual !== null && item.actual > item.planned && item.planned > 0;
  const status = paymentStatus(item);

  return (
    <li
      draggable={armed}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", item.title);
        onDragStart();
      }}
      onDragEnd={() => {
        setArmed(false);
        onDragEnd();
      }}
      className={`group/row relative px-4 sm:px-5 py-2.5 transition-all ${expanded ? "bg-brand-50/50" : "hover:bg-slate-50/60"} ${dragging ? "opacity-40" : ""}`}
    >
      <span
        aria-hidden="true"
        title="Potiahnite do inej kategórie"
        onPointerDown={() => setArmed(true)}
        onPointerUp={() => setArmed(false)}
        className="hidden md:flex absolute left-0.5 top-3 w-4 h-6 items-center justify-center text-slate-300 cursor-grab active:cursor-grabbing opacity-0 group-hover/row:opacity-100 hover:text-brand-500 transition-opacity select-none"
      >
        ⠿
      </span>
      {/* Klik na voľné miesto riadku otvorí / zavrie detail (polia a tlačidlá fungujú normálne). */}
      <div
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("input, button, a, select, textarea, label")) return;
          if (window.getSelection()?.toString()) return;
          onExpand();
        }}
        className="grid grid-cols-2 md:grid-cols-[1fr_7.5rem_7.5rem_10rem_2rem] gap-x-3 gap-y-1 items-center cursor-pointer"
      >
        <div className="col-span-2 md:col-span-1 min-w-0">
          <span className={`block truncate text-[15px] ${expanded ? "text-brand-800 font-medium" : "text-slate-800"}`}>{item.title}</span>
          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-xs">
            {item.vendor && <span className="text-slate-500">🏷 {item.vendor}</span>}
            {task && (
              <Link
                href={`${paths.checklist}?uloha=${task.id}`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border transition-colors ${
                  task.done ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100" : "bg-white border-brand-200 text-brand-700 hover:bg-brand-50"
                }`}
                title="Otvoriť úlohu v checkliste"
              >
                {task.done ? "✓" : "○"} <span className="truncate max-w-[14rem]">{task.title}</span>
              </Link>
            )}
            {status.tone !== "none" && status.tone !== "paid" && (
              <button
                onClick={onExpand}
                className={`px-2 py-0.5 rounded-full border ${
                  status.tone === "waiting" ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-sky-50 border-sky-200 text-sky-800"
                }`}
              >
                {status.tone === "waiting" ? "⏳" : "💳"} {status.text}
              </button>
            )}
            {overPlan && <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700">+{formatMoney(item.actual! - item.planned)} nad plán</span>}
          </div>
        </div>

        <label className="md:contents">
          <span className="md:hidden text-[11px] uppercase tracking-wider text-slate-400">Plán</span>
          <MoneyCell value={item.planned} onSave={(v) => onPatch({ planned: v ?? 0 })} label="Plánovaná suma" placeholder="0" strong={item.actual === null} />
        </label>
        <label className="md:contents">
          <span className="md:hidden text-[11px] uppercase tracking-wider text-slate-400">Skutočnosť</span>
          <MoneyCell value={item.actual} onSave={(v) => onPatch({ actual: v })} label="Skutočná cena" placeholder="—" strong={item.actual !== null} />
        </label>
        <div className="col-span-2 md:col-span-1 flex items-center gap-1.5">
          <div className="flex-1">
            <button
              onClick={onExpand}
              title="Platby — záloha, splátky, doplatok"
              className="w-full h-9 rounded-xl px-2 text-right tabular-nums text-sm text-slate-600 border border-transparent hover:bg-white hover:border-slate-200 transition-colors"
            >
              {item.paid ? formatMoney(item.paid) : <span className="text-slate-400">0 €</span>}
            </button>
            <div className="relative mx-2 h-1 rounded-full bg-slate-100 overflow-hidden">
              <div className={`h-full rounded-full transition-[width] duration-500 ${fully ? "bg-emerald-500" : "bg-brand-500"}`} style={{ width: `${paidPct}%` }} />
              {item.deposit !== null && cost > 0 && item.deposit < cost && (
                <span
                  aria-hidden="true"
                  title={`Záloha ${formatMoney(item.deposit)}`}
                  className="absolute top-0 bottom-0 w-0.5 bg-amber-500"
                  style={{ left: `${(item.deposit / cost) * 100}%` }}
                />
              )}
            </div>
          </div>
          <button
            onClick={(e) => !fully && onPayAll(e.currentTarget)}
            disabled={fully || cost === 0}
            title={fully ? "Zaplatené celé" : "Označiť ako zaplatené celé"}
            aria-label={fully ? "Zaplatené celé" : "Označiť ako zaplatené celé"}
            className={`w-7 h-7 shrink-0 rounded-full text-xs flex items-center justify-center border transition-all ${
              fully ? "cl-pop bg-emerald-500 border-emerald-500 text-white" : "border-slate-200 text-slate-400 hover:border-emerald-400 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-40"
            }`}
          >
            ✓
          </button>
        </div>
        <button
          onClick={onExpand}
          aria-expanded={expanded}
          aria-label="Ďalšie údaje"
          className={`hidden md:flex w-8 h-8 rounded-full items-center justify-center text-slate-400 hover:bg-white hover:text-brand-700 transition-transform ${expanded ? "rotate-180" : ""}`}
        >
          ▾
        </button>
        <button onClick={onExpand} className="md:hidden col-span-2 text-xs text-brand-700 text-left">
          {expanded ? "Skryť detail ▴" : "Detail ▾"}
        </button>
      </div>

      {expanded && (
        <div className="cl-in mt-3 grid sm:grid-cols-2 gap-3 rounded-2xl bg-white border border-brand-100 p-3">
          <div className="sm:col-span-2">
            <Labeled label="Názov">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  const t = title.trim();
                  if (!t) setTitle(item.title);
                  else if (t !== item.title) onPatch({ title: t });
                }}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                maxLength={200}
                className="w-full h-9 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
            </Labeled>
          </div>
          <Payments key={item.paid} item={item} today={today} onPay={onPay} onUnpay={onUnpay} onDeposit={(v) => onPatch({ deposit: v })} />
          <Labeled label="Dodávateľ">
            <input
              defaultValue={item.vendor}
              onBlur={(e) => e.target.value.trim() !== item.vendor && onPatch({ vendor: e.target.value })}
              placeholder="napr. Foto Novák"
              maxLength={120}
              className="w-full h-9 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </Labeled>
          <Labeled label="Splatnosť doplatku">
            <DateInput
              value={item.dueDate}
              onCommit={(v) => onPatch({ dueDate: v })}
              className="w-full h-9 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </Labeled>
          <Labeled label="Úloha v checkliste">
            <select
              value={item.taskId ?? ""}
              onChange={(e) => onPatch({ taskId: e.target.value ? Number(e.target.value) : null })}
              className="w-full h-9 rounded-xl border border-slate-200 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200"
            >
              <option value="">— neprepojené —</option>
              {([["Na riešenie", false], ["Hotové", true]] as const).map(([label, done]) => {
                const list = tasks.filter((t) => t.done === done);
                return list.length ? (
                  <optgroup key={label} label={label}>
                    {list.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.done ? "✓ " : ""}
                        {t.title}
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })}
            </select>
          </Labeled>
          <Labeled label="Kategória">
            <select
              value={item.category}
              onChange={(e) => onPatch({ category: e.target.value as CategoryKey })}
              className="w-full h-9 rounded-xl border border-slate-200 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200"
            >
              {categories.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.emoji} {c.label}
                </option>
              ))}
            </select>
          </Labeled>
          <div className="sm:col-span-2">
            <Labeled label="Poznámka">
              <textarea
                defaultValue={item.notes}
                onBlur={(e) => e.target.value !== item.notes && onPatch({ notes: e.target.value })}
                rows={2}
                maxLength={4000}
                placeholder="Čo je v cene, podmienky zálohy…"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
            </Labeled>
          </div>
          <div className="sm:col-span-2 flex justify-end">
            {confirm ? (
              <span className="flex items-center gap-2 text-sm">
                Naozaj zmazať?
                <button onClick={onDelete} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700">
                  Zmazať
                </button>
                <button onClick={() => setConfirm(false)} className="px-3 py-1.5 rounded-lg text-slate-500 hover:bg-slate-100">
                  Nie
                </button>
              </span>
            ) : (
              <button onClick={() => setConfirm(true)} className="px-3 py-1.5 rounded-lg text-sm text-rose-600 hover:bg-rose-50">
                🗑 Zmazať položku
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/* ---------- platby ---------- */

const KIND_STYLE: Record<BudgetPayment["kind"], string> = {
  deposit: "bg-amber-100 text-amber-800 border-amber-200",
  payment: "bg-sky-100 text-sky-800 border-sky-200",
  final: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

function Payments({
  item,
  today,
  onPay,
  onUnpay,
  onDeposit,
}: {
  item: BudgetItem;
  today: string;
  onPay: (input: { amount: number; kind: BudgetPayment["kind"]; date: string }, el?: HTMLElement | null) => Promise<boolean>;
  onUnpay: (paymentId: string) => void;
  onDeposit: (v: number | null) => void;
}) {
  const cost = itemCost(item);
  const rest = Math.max(0, cost - item.paid);
  const depositLeft = item.deposit !== null ? Math.max(0, item.deposit - item.paid) : 0;
  const defaultKind: BudgetPayment["kind"] = depositLeft > 0 ? "deposit" : item.paid > 0 ? "final" : "payment";
  const [kind, setKind] = useState<BudgetPayment["kind"]>(defaultKind);
  const [amount, setAmount] = useState(moneyInput(depositLeft || rest || null));
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const parsed = parseMoney(amount);
  const bad = parsed !== null && Number.isNaN(parsed);
  const payments = [...item.payments].sort((a, b) => a.date.localeCompare(b.date));

  const quick = async (input: { amount: number; kind: BudgetPayment["kind"] }, el: HTMLElement) => {
    setBusy(true);
    await onPay({ ...input, date: today }, el);
    setBusy(false);
  };

  return (
    <div className="sm:col-span-2 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-white border border-emerald-100 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">Platby</span>
          <span className="text-sm text-slate-600 tabular-nums">
            Zaplatené <strong className="text-emerald-700">{formatMoney(item.paid)}</strong> z {formatMoney(cost)}
            {rest > 0 && (
              <>
                {" "}
                · zostáva <strong className="text-slate-800">{formatMoney(rest)}</strong>
              </>
            )}
          </span>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-500">
          Dohodnutá záloha
          <span className="w-28">
            <MoneyCell value={item.deposit} onSave={(v) => onDeposit(v)} label="Dohodnutá záloha" placeholder="bez zálohy" />
          </span>
        </label>
      </div>

      {/* rýchle akcie */}
      {(depositLeft > 0 || rest > 0) && (
        <div className="mt-2 flex flex-wrap gap-2">
          {depositLeft > 0 && (
            <button
              disabled={busy}
              onClick={(e) => quick({ amount: depositLeft, kind: "deposit" }, e.currentTarget)}
              className="px-3 py-1.5 rounded-full text-sm font-semibold bg-amber-500 text-white hover:bg-amber-600 shadow-sm shadow-amber-500/30 disabled:opacity-50"
            >
              ⏳ Zaplatiť zálohu {formatMoney(depositLeft)}
            </button>
          )}
          {rest > 0 && item.paid > 0 && (
            <button
              disabled={busy}
              onClick={(e) => quick({ amount: rest, kind: "final" }, e.currentTarget)}
              className="px-3 py-1.5 rounded-full text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-600/30 disabled:opacity-50"
            >
              ✓ Doplatiť zvyšok {formatMoney(rest)}
            </button>
          )}
        </div>
      )}

      {/* história */}
      {payments.length > 0 && (
        <ol className="mt-3 relative border-l-2 border-emerald-200 ml-1.5 grid gap-1.5">
          {payments.map((p) => (
            <li key={p.id} className="group relative pl-4 flex items-center gap-2 text-sm">
              <span aria-hidden="true" className="absolute -left-[5px] w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
              <span className="text-slate-500 tabular-nums w-20">{formatDate(p.date)}</span>
              <span className={`px-2 py-0.5 rounded-full border text-xs ${KIND_STYLE[p.kind]}`}>{PAYMENT_KIND_LABELS[p.kind]}</span>
              <span className="flex-1 text-right font-medium tabular-nums text-slate-800">{formatMoney(p.amount)}</span>
              <button
                onClick={() => onUnpay(p.id)}
                aria-label={`Zmazať platbu ${formatMoney(p.amount)}`}
                className="w-6 h-6 rounded-full text-slate-300 sm:opacity-0 group-hover:opacity-100 hover:text-rose-500 hover:bg-rose-50 transition-all"
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}

      {/* nová platba */}
      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!parsed || bad || busy) return;
          setBusy(true);
          const btn = (e.currentTarget as HTMLFormElement).querySelector("button[type=submit]") as HTMLElement | null;
          if (await onPay({ amount: parsed, kind, date }, btn)) setAmount("");
          setBusy(false);
        }}
      >
        <div className="flex rounded-xl bg-slate-100 p-0.5" role="radiogroup" aria-label="Druh platby">
          {(Object.keys(PAYMENT_KIND_LABELS) as BudgetPayment["kind"][]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${kind === k ? "bg-white shadow-sm text-slate-800" : "text-slate-500 hover:text-slate-700"}`}
            >
              {PAYMENT_KIND_LABELS[k]}
            </button>
          ))}
        </div>
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="suma €"
          inputMode="decimal"
          aria-label="Suma platby"
          aria-invalid={bad}
          className={`w-28 h-9 rounded-xl border bg-white px-3 text-right text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-200 ${bad ? "border-rose-300" : "border-slate-200"}`}
        />
        <DateInput
          value={date}
          onCommit={(v) => setDate(v ?? today)}
          aria-label="Dátum platby"
          className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200"
        />
        <button
          type="submit"
          disabled={!parsed || bad || busy}
          className="h-9 px-3 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40"
        >
          {busy ? "…" : "Pridať platbu"}
        </button>
      </form>
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>
      {children}
    </label>
  );
}

function AddItem({ onAdd, onOpen }: { onAdd: (title: string, amount: number) => Promise<boolean>; onOpen: (title: string, amount: string) => void }) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const parsed = parseMoney(amount);
  const bad = parsed !== null && Number.isNaN(parsed);
  return (
    <form
      className="flex items-center gap-2 px-4 sm:px-5 py-2.5 bg-slate-50/60"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim() || bad || busy) return;
        setBusy(true);
        if (await onAdd(title, parsed ?? 0)) {
          setTitle("");
          setAmount("");
        }
        setBusy(false);
      }}
    >
      <button
        type="button"
        onClick={() => {
          onOpen(title.trim(), amount);
          setTitle("");
          setAmount("");
        }}
        title="Pridať položku s detailmi"
        aria-label="Pridať položku s detailmi"
        className="w-7 h-7 shrink-0 rounded-full border-2 border-dashed border-brand-300 text-brand-500 flex items-center justify-center text-base leading-none transition-all hover:border-solid hover:border-brand-500 hover:bg-brand-500 hover:text-white hover:scale-110"
      >
        +
      </button>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Pridať položku…"
        maxLength={200}
        className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none"
      />
      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="suma €"
        inputMode="decimal"
        aria-invalid={bad}
        className={`w-24 h-8 rounded-lg border bg-white px-2 text-right text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-200 ${bad ? "border-rose-300" : "border-slate-200"}`}
      />
      <button type="submit" disabled={!title.trim() || busy} className="h-8 px-3 rounded-lg bg-brand-600 text-white text-sm font-semibold disabled:opacity-40 hover:bg-brand-700">
        {busy ? "…" : "Pridať"}
      </button>
    </form>
  );
}

/* ---------- prázdny stav ---------- */

function EmptyState({
  seeding,
  total,
  categories,
  onSeed,
  onBlank,
}: {
  seeding: boolean;
  total: number | null;
  categories: ChecklistCategory[];
  onSeed: (budget: number | null) => void;
  onBlank: () => void;
}) {
  const [amount, setAmount] = useState(moneyInput(total ?? 1_500_000));
  const parsed = parseMoney(amount);
  const ok = parsed !== null && !Number.isNaN(parsed) && parsed > 0;
  const preview = ok ? [...BUDGET_TEMPLATE].sort((a, b) => b.pct - a.pct).slice(0, 5) : [];

  return (
    <section className="cl-in mt-6 rounded-[2rem] bg-white/75 backdrop-blur-md border border-white shadow-xl shadow-brand-900/10 p-8 sm:p-12">
      <div className="max-w-2xl mx-auto text-center">
        <h2 className="font-serif text-3xl sm:text-4xl text-brand-900">Koľko chcete na svadbu minúť?</h2>
        <p className="mt-3 text-slate-600">
          Rozpočet rozdelíme podľa toho, ako ho bežne rozdeľujú páry, a položky rovno prepojíme s úlohami z checklistu. Všetko potom upravíte.
        </p>
        <form
          className="mt-6 flex flex-wrap justify-center items-center gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (ok) onSeed(parsed);
          }}
        >
          <div className="relative">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              aria-label="Celkový rozpočet v eurách"
              className="w-52 h-14 rounded-2xl border border-brand-200 bg-white pl-4 pr-10 font-serif text-3xl text-brand-900 tabular-nums focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 font-serif text-2xl text-brand-400">€</span>
          </div>
          <button
            type="submit"
            disabled={!ok || seeding}
            className="h-14 px-6 rounded-2xl bg-gradient-to-r from-brand-500 to-brand-700 text-white font-semibold shadow-lg shadow-brand-600/30 hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50"
          >
            ✨ {seeding ? "Rozdeľujem…" : "Rozdeliť rozpočet"}
          </button>
        </form>
        {preview.length > 0 && (
          <ul className="mt-6 flex flex-wrap justify-center gap-2 text-sm">
            {preview.map((t) => (
              <li key={t.title} className={`px-3 py-1 rounded-full border ${categoryOf(categories, t.category).chip}`}>
                {categoryOf(categories, t.category).emoji} {t.title} · <strong className="tabular-nums">{formatMoneyShort(Math.round((parsed! * t.pct) / 100 / 100) * 100)}</strong>
              </li>
            ))}
            <li className="px-3 py-1 text-slate-400">+ {BUDGET_TEMPLATE.length - preview.length} ďalších</li>
          </ul>
        )}
        <button onClick={onBlank} className="mt-6 text-sm text-slate-500 hover:text-brand-700 underline-offset-4 hover:underline">
          alebo začať od nuly
        </button>
      </div>
    </section>
  );
}
