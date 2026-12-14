"use client";

import { useCallback, useMemo, useState } from "react";

import { updateInvitationVisit, type InvitationWithGuests, type VisitPatch } from "@/app/actions/invitations";
import {
  DAY_COLORS,
  compareStops,
  distanceKm,
  formatDay,
  fullAddress,
  navigateUrl,
  routeUrls,
} from "@/app/lib/visits";

import VisitModal from "./VisitModal";
import { VisitMap, type MapPoint, type MapRoute } from "./VisitMap";

type Inv = InvitationWithGuests;
type DayFilter = "all" | "unplanned" | string;

const UNPLANNED_COLOR = "#94a3b8";

function hasPos(i: Inv): i is Inv & { lat: number; lng: number } {
  return i.lat !== null && i.lng !== null;
}

export default function VisitsClient({ initialInvitations, initialSelected }: { initialInvitations: Inv[]; initialSelected: number | null }) {
  const [invs, setInvs] = useState(initialInvitations);
  const [editing, setEditing] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(initialSelected);
  const [day, setDay] = useState<DayFilter>("all");
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(async (id: number, patch: VisitPatch): Promise<boolean> => {
    setError(null);
    const before = invs;
    setInvs((list) => list.map((i) => (i.id === id ? { ...i, ...patch } as Inv : i)));
    try {
      const row = await updateInvitationVisit(id, patch);
      setInvs((list) => list.map((i) => (i.id === id ? { ...i, ...row } : i)));
      return true;
    } catch (e) {
      setInvs(before);
      setError(e instanceof Error ? e.message : "Uloženie zlyhalo.");
      return false;
    }
  }, [invs]);

  const personal = useMemo(() => invs.filter((i) => i.delivery === "personal"), [invs]);
  const days = useMemo(() => [...new Set(personal.flatMap((i) => (i.visitDate ? [i.visitDate] : [])))].sort(), [personal]);
  const dayColor = useCallback((d: string | null) => (d ? DAY_COLORS[days.indexOf(d) % DAY_COLORS.length] : UNPLANNED_COLOR), [days]);
  const byDay = useMemo(
    () => days.map((d) => ({ day: d, stops: personal.filter((i) => i.visitDate === d).sort(compareStops) })),
    [days, personal],
  );
  const unplanned = useMemo(() => personal.filter((i) => !i.visitDate).sort((a, b) => a.city.localeCompare(b.city, "sk") || a.id - b.id), [personal]);
  const delivered = personal.filter((i) => i.invitationSent).length;
  const noAddress = personal.filter((i) => !hasPos(i)).length;

  // Filter dňa platí pre zoznam aj mapu.
  const shownDays = day === "all" ? byDay : byDay.filter((g) => g.day === day);
  const showUnplanned = day === "all" || day === "unplanned";

  const { points, routes } = useMemo(() => {
    const pts: MapPoint[] = [];
    const rts: MapRoute[] = [];
    for (const g of shownDays) {
      const color = dayColor(g.day);
      const coords: [number, number][] = [];
      g.stops.forEach((s, idx) => {
        if (!hasPos(s)) return;
        coords.push([s.lat, s.lng]);
        pts.push({
          id: s.id,
          lat: s.lat,
          lng: s.lng,
          label: String(idx + 1),
          color,
          done: s.invitationSent,
          title: s.name || s.inviteCode,
          sub: [formatDay(g.day, true), s.visitTime, fullAddress(s)].filter(Boolean).join(" · "),
        });
      });
      rts.push({ key: g.day, color, coords });
    }
    if (showUnplanned) {
      for (const s of unplanned) {
        if (!hasPos(s)) continue;
        pts.push({ id: s.id, lat: s.lat, lng: s.lng, label: "", color: UNPLANNED_COLOR, done: s.invitationSent, title: s.name || s.inviteCode, sub: `Nenaplánované · ${fullAddress(s)}` });
      }
    }
    return { points: pts, routes: rts };
  }, [shownDays, showUnplanned, unplanned, dayColor]);

  const editingInv = invs.find((i) => i.id === editing) ?? null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      {/* Prehľad */}
      <section className="rounded-3xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600 text-white shadow-xl shadow-brand-900/20 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-white/60">Trasa návštev · osobné pozývanie</p>
            <h1 className="font-serif text-3xl sm:text-4xl mt-1">
              {delivered} / {personal.length} <span className="text-white/60 text-xl">pozvánok doručených</span>
            </h1>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Chip>🗓️ {days.length} {days.length === 1 ? "deň" : days.length >= 2 && days.length <= 4 ? "dni" : "dní"}</Chip>
            <Chip>⏳ {unplanned.length} nenaplánovaných</Chip>
            {noAddress > 0 && <Chip warn>📍 {noAddress} bez polohy</Chip>}
          </div>
        </div>
        {personal.length > 0 && (
          <div className="mt-4 h-2 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-400 transition-[width] duration-500" style={{ width: `${(delivered / personal.length) * 100}%` }} />
          </div>
        )}
      </section>

      {error && (
        <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      {/* Filter dní */}
      {(days.length > 0 || unplanned.length > 0) && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none]" role="tablist" aria-label="Deň">
          <DayTab active={day === "all"} onClick={() => setDay("all")}>
            Všetky dni
          </DayTab>
          {days.map((d) => (
            <DayTab key={d} active={day === d} onClick={() => setDay(d)} color={dayColor(d)}>
              {formatDay(d, true)} <span className="opacity-60">· {byDay.find((g) => g.day === d)?.stops.length}</span>
            </DayTab>
          ))}
          {unplanned.length > 0 && (
            <DayTab active={day === "unplanned"} onClick={() => setDay("unplanned")} color={UNPLANNED_COLOR}>
              Nenaplánované <span className="opacity-60">· {unplanned.length}</span>
            </DayTab>
          )}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-5 items-start">
        {/* Mapa — na mobile hore, na desktope vpravo a lepí sa */}
        <div className="lg:order-2 lg:sticky lg:top-4">
          <VisitMap
            points={points}
            routes={routes}
            selectedId={selected}
            onSelect={setSelected}
            className="isolate h-72 sm:h-96 lg:h-[calc(100dvh-7rem)] rounded-3xl overflow-hidden border border-white shadow-lg"
          />
          {points.length === 0 && (
            <p className="mt-2 text-xs text-slate-500 text-center">Na mape zatiaľ nič nie je — pri pozvánke zadaj adresu a nájdi ju na mape.</p>
          )}
        </div>

        {/* Harmonogram */}
        <div className="lg:order-1 grid grid-cols-[minmax(0,1fr)] gap-4">
          {personal.length === 0 && (
            <div className="rounded-3xl bg-white/75 border border-white p-8 text-center text-slate-600">
              Zatiaľ žiadna pozvánka nie je na osobné doručenie. Na stránke Pozvánky otvor 🔎 Detail a zvoľ „🚗 Osobne“.
            </div>
          )}

          {shownDays.map((g) => (
            <DayCard
              key={g.day}
              day={g.day}
              color={dayColor(g.day)}
              stops={g.stops}
              selected={selected}
              onSelect={setSelected}
              onEdit={setEditing}
              onToggle={(i) => save(i.id, { invitationSent: !i.invitationSent })}
            />
          ))}

          {showUnplanned && unplanned.length > 0 && (
            <section className="rounded-3xl bg-white/75 backdrop-blur-md border border-white shadow-md shadow-brand-900/5 p-4 sm:p-5">
              <h2 className="font-serif text-xl text-brand-900">⏳ Zatiaľ bez termínu</h2>
              <p className="text-xs text-slate-500 mt-0.5">Osobné doručenie — doplň, kedy k nim prídete.</p>
              <ul className="mt-3 grid gap-2">
                {unplanned.map((s) => (
                  <StopRow key={s.id} stop={s} color={UNPLANNED_COLOR} number="" selected={selected === s.id} onSelect={setSelected} onEdit={setEditing} onToggle={() => save(s.id, { invitationSent: !s.invitationSent })} />
                ))}
              </ul>
            </section>
          )}

        </div>
      </div>

      {editingInv && <VisitModal invitation={editingInv} onClose={() => setEditing(null)} onSave={(patch) => save(editingInv.id, patch)} />}
    </div>
  );
}

function Chip({ children, warn }: { children: React.ReactNode; warn?: boolean }) {
  return <span className={`px-2.5 py-1 rounded-full border ${warn ? "bg-amber-300/20 border-amber-200/40 text-amber-100" : "bg-white/10 border-white/20 text-white/90"}`}>{children}</span>;
}

function DayTab({ active, onClick, color, children }: { active: boolean; onClick: () => void; color?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm border transition-all ${
        active ? "bg-white border-brand-300 text-brand-900 font-semibold shadow-sm" : "bg-white/60 border-white text-slate-600 hover:bg-white"
      }`}
    >
      {color && <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />}
      {children}
    </button>
  );
}

function DayCard({
  day,
  color,
  stops,
  selected,
  onSelect,
  onEdit,
  onToggle,
}: {
  day: string;
  color: string;
  stops: Inv[];
  selected: number | null;
  onSelect: (id: number) => void;
  onEdit: (id: number) => void;
  onToggle: (i: Inv) => void;
}) {
  const located = stops.filter(hasPos);
  const km = located.slice(1).reduce((sum, s, i) => sum + distanceKm(located[i], s), 0);
  const urls = routeUrls(stops);
  const done = stops.filter((s) => s.invitationSent).length;
  return (
    <section className="rounded-3xl bg-white/75 backdrop-blur-md border border-white shadow-md shadow-brand-900/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-serif text-xl text-brand-900 flex items-center gap-2">
            <span className="w-3 h-3 rounded-full" style={{ background: color }} aria-hidden="true" />
            {formatDay(day)}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {stops.length} {stops.length === 1 ? "zastávka" : stops.length <= 4 ? "zastávky" : "zastávok"} · doručené {done}/{stops.length}
            {km > 0 && ` · ≈ ${Math.round(km)} km vzdušnou čiarou`}
          </p>
        </div>
        {urls.map((u, i) => (
          <a
            key={u}
            href={u}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
          >
            🧭 Trasa v Google Maps{urls.length > 1 ? ` (${i + 1}/${urls.length})` : ""}
          </a>
        ))}
      </div>
      <ol className="mt-3 grid gap-2 relative">
        {stops.map((s, idx) => (
          <StopRow key={s.id} stop={s} color={color} number={String(idx + 1)} selected={selected === s.id} onSelect={onSelect} onEdit={onEdit} onToggle={() => onToggle(s)} />
        ))}
      </ol>
    </section>
  );
}

function StopRow({
  stop,
  color,
  number,
  selected,
  onSelect,
  onEdit,
  onToggle,
}: {
  stop: Inv;
  color: string;
  number: string;
  selected: boolean;
  onSelect: (id: number) => void;
  onEdit: (id: number) => void;
  onToggle: () => void;
}) {
  const nav = navigateUrl(stop);
  const where = fullAddress(stop);
  return (
    <li
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a,button")) return;
        onSelect(stop.id);
      }}
      className={`group flex gap-3 rounded-2xl border px-3 py-2.5 cursor-pointer transition-all ${
        selected ? "border-brand-300 bg-brand-50/70 ring-2 ring-brand-200" : stop.invitationSent ? "border-emerald-100 bg-emerald-50/60" : "border-slate-100 bg-white hover:border-brand-200"
      }`}
    >
      <span
        className="mt-0.5 w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-white text-sm font-semibold shadow-sm"
        style={{ background: stop.invitationSent ? "#059669" : color }}
        aria-hidden="true"
      >
        {stop.invitationSent ? "✓" : number || "•"}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2">
          {stop.visitTime && <span className="text-sm font-semibold tabular-nums text-brand-800">{stop.visitTime}</span>}
          <span className={`font-medium ${stop.invitationSent ? "text-slate-500" : "text-slate-900"}`}>{stop.name || stop.inviteCode}</span>
          <span className="text-xs text-slate-400">{stop.guests.length} 👥</span>
        </div>
        <p className={`text-xs mt-0.5 truncate ${where ? "text-slate-500" : "text-amber-700"}`}>
          📍 {where || "Bez adresy"}
          {where && stop.lat === null && <span className="text-amber-700"> · nie je na mape</span>}
        </p>
        {stop.visitNote && <p className="text-xs text-slate-600 mt-1 line-clamp-2 whitespace-pre-line">📝 {stop.visitNote}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={stop.invitationSent}
            className={`px-2.5 py-0.5 rounded-full text-xs border transition-colors ${
              stop.invitationSent ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white border-slate-200 text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
            }`}
          >
            {stop.invitationSent ? "✓ Doručené" : "Označiť doručené"}
          </button>
          {stop.phone && (
            <a href={`tel:${stop.phone.replace(/\s+/g, "")}`} className="px-2.5 py-0.5 rounded-full text-xs border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">
              📞 {stop.phone}
            </a>
          )}
          {nav && (
            <a href={nav} target="_blank" rel="noopener noreferrer" className="px-2.5 py-0.5 rounded-full text-xs border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">
              🧭 Navigovať
            </a>
          )}
          <button type="button" onClick={() => onEdit(stop.id)} className="px-2.5 py-0.5 rounded-full text-xs border border-brand-200 bg-white text-brand-700 hover:bg-brand-50">
            ✏️ Upraviť
          </button>
        </div>
      </div>
    </li>
  );
}
