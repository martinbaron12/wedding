"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  addCustomFont,
  createSavedTheme,
  deleteCustomFont,
  deleteSavedTheme,
  resetTheme,
  saveTheme,
} from "@/app/actions/theme";
import {
  DEFAULT_THEME,
  FONTS,
  PALETTE_ROLES,
  THEME_PRESETS,
  fontFamilyValue,
  themeCssVars,
  type CustomFontRef,
  type Palette,
  type ThemeSettings,
} from "@/app/lib/theme";
import ColorInput from "@/app/components/ColorInput";
import ConfirmDialog from "@/app/guests/ConfirmDialog";
import type { SavedThemeRef } from "@/app/lib/theme-server";

const samePalette = (a: readonly string[], b: readonly string[]) =>
  a.every((c, i) => c === b[i]);
const sameTheme = (a: ThemeSettings, b: ThemeSettings) =>
  a.font === b.font && samePalette(a.palette, b.palette);

const cardClass = (active: boolean) =>
  `rounded-2xl border-2 text-left transition-all ${
    active
      ? "border-brand-500 bg-brand-50 shadow-md"
      : "border-slate-100 bg-white hover:border-brand-200 hover:-translate-y-0.5"
  }`;

const inputClass =
  "flex-1 min-w-0 px-4 py-2 rounded-full border-2 border-brand-100 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-400";
const smallButtonClass =
  "px-4 py-2 rounded-full bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium disabled:bg-slate-300 disabled:cursor-not-allowed";

/**
 * Editor dizajnu. Zmeny sa hneď (pred uložením) premietnu do tejto
 * stránky — CSS premenné nastavíme inline na <html>, čím prebijú
 * <style id="site-theme"> z layoutu. Ostatní návštevníci uvidia nový
 * dizajn až po uložení.
 */
export default function DesignEditor({
  initialTheme,
  initialSavedThemes,
  initialCustomFonts,
}: {
  initialTheme: ThemeSettings;
  initialSavedThemes: SavedThemeRef[];
  initialCustomFonts: CustomFontRef[];
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialTheme);
  const [theme, setTheme] = useState(initialTheme);
  const [savedThemes, setSavedThemes] = useState(initialSavedThemes);
  const [customFonts, setCustomFonts] = useState(initialCustomFonts);
  const [newThemeName, setNewThemeName] = useState("");
  const [newFont, setNewFont] = useState("");
  // Čo sa práve chystá vymazať (potvrdzovací modal).
  const [pendingDelete, setPendingDelete] = useState<
    { kind: "theme"; item: SavedThemeRef } | { kind: "font"; item: CustomFontRef } | null
  >(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const dirty = !sameTheme(theme, saved);
  const isDefault = sameTheme(saved, DEFAULT_THEME);

  // Živý náhľad na celej stránke; pri odchode z /design ho zrušíme.
  useEffect(() => {
    const root = document.documentElement;
    const vars = themeCssVars(theme, customFonts);
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    return () => {
      for (const k of Object.keys(vars)) root.style.removeProperty(k);
    };
  }, [theme, customFonts]);

  function setColor(index: number, value: string) {
    const palette = [...theme.palette] as Palette;
    palette[index] = value.toLowerCase();
    setTheme({ ...theme, palette });
  }

  /** Spustí server akciu s hláškou o výsledku; `onDone` dostane jej výsledok. */
  function act<T>(action: () => Promise<T>, okText: string, onDone?: (result: T) => void) {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await action();
        onDone?.(result);
        setMessage({ kind: "ok", text: okText });
      } catch (err) {
        console.error(err);
        setMessage({
          kind: "error",
          text: err instanceof Error ? err.message : "Akcia zlyhala.",
        });
      }
    });
  }

  function run(action: () => Promise<void>, next: ThemeSettings, okText: string) {
    act(action, okText, () => {
      setSaved(next);
      setTheme(next);
      router.refresh();
    });
  }

  function handleSaveColorTheme(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = newThemeName.trim();
    act(() => createSavedTheme(name, theme.palette), `Téma „${name}" uložená.`, (row) => {
      setSavedThemes((list) => [{ ...row, palette: row.palette as Palette }, ...list]);
      setNewThemeName("");
    });
  }

  function handleDeleteSavedTheme(t: SavedThemeRef) {
    act(() => deleteSavedTheme(t.id), `Téma „${t.name}" vymazaná.`, () => {
      setSavedThemes((list) => list.filter((x) => x.id !== t.id));
      setPendingDelete(null);
    });
  }

  function handleAddFont(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    act(() => addCustomFont(newFont), "Písmo pridané — vyber ho a ulož.", (font) => {
      setCustomFonts((list) =>
        [...list, font].sort((a, b) => a.family.localeCompare(b.family)),
      );
      setTheme((t) => ({ ...t, font: `custom:${font.id}` }));
      setNewFont("");
    });
  }

  function handleDeleteFont(f: CustomFontRef) {
    act(() => deleteCustomFont(f.id), `Písmo „${f.family}" odstránené.`, () => {
      setCustomFonts((list) => list.filter((x) => x.id !== f.id));
      if (theme.font === `custom:${f.id}`) setTheme((t) => ({ ...t, font: saved.font }));
      setPendingDelete(null);
    });
  }

  function askDelete(target: NonNullable<typeof pendingDelete>) {
    setMessage(null);
    setPendingDelete(target);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "theme") handleDeleteSavedTheme(pendingDelete.item);
    else handleDeleteFont(pendingDelete.item);
  }


  const activePreset = THEME_PRESETS.find((p) => samePalette(p.palette, theme.palette));
  const activeSaved = savedThemes.find((t) => samePalette(t.palette, theme.palette));

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600">
        Zmeny vidíš hneď na tejto stránke. Pre hostí sa prejavia až po kliknutí na{" "}
        <strong>Uložiť</strong> — na hlavnej stránke, potvrdení účasti aj v admin paneli.
      </p>

      {/* Hotové témy */}
      <section className="p-6 rounded-3xl bg-white/85 backdrop-blur border border-white shadow-sm shadow-brand-500/10">
        {/* Pri vlastných písmach treba načítať ich stylesheety (náhľad v kartách). */}
        {customFonts.map((f) => (
          <link key={f.id} rel="stylesheet" href={f.cssUrl} precedence="default" />
        ))}

        {savedThemes.length > 0 && (
          <>
            <h2 className="font-serif text-2xl text-brand-900 mb-4">Moje témy</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              {savedThemes.map((t) => {
                const active = activeSaved?.id === t.id;
                return (
                  <div key={t.id} className={`relative ${cardClass(active)}`}>
                    <button
                      type="button"
                      onClick={() => setTheme({ ...theme, palette: t.palette })}
                      className="w-full p-3 text-left"
                    >
                      <Swatches palette={t.palette} />
                      <span
                        className={`block pr-5 text-sm truncate ${active ? "text-brand-800 font-medium" : "text-slate-700"}`}
                      >
                        {t.name}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => askDelete({ kind: "theme", item: t })}
                      disabled={isPending}
                      title="Vymazať tému"
                      aria-label={`Vymazať tému ${t.name}`}
                      className="absolute bottom-2.5 right-2 w-6 h-6 rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-600 text-xs"
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <h2 className="font-serif text-2xl text-brand-900 mb-4">Hotové témy</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {THEME_PRESETS.map((p) => {
            const active = activePreset?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setTheme({ ...theme, palette: p.palette })}
                className={`p-3 ${cardClass(active)}`}
              >
                <Swatches palette={p.palette} />
                <span className={`text-sm ${active ? "text-brand-800 font-medium" : "text-slate-700"}`}>
                  {p.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Vlastné farby */}
        <h3 className="font-serif text-xl text-brand-900 mt-6 mb-1">Vlastné farby</h3>
        <p className="text-sm text-slate-500 mb-3">
          Uprav ľubovoľnú farbu zvolenej témy. Ostatné odtiene stránky sa z nich dopočítajú.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          {theme.palette.map((c, i) => (
            <div
              key={i}
              className="flex md:flex-col items-center md:items-stretch gap-3 md:gap-2 p-3 rounded-2xl border border-slate-100 bg-white"
            >
              <input
                type="color"
                value={c}
                onChange={(e) => setColor(i, e.target.value)}
                aria-label={PALETTE_ROLES[i]}
                className="w-12 h-10 md:w-full md:h-12 shrink-0 rounded-lg cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="flex flex-col flex-1 min-w-0 gap-1">
                <span className="text-sm text-slate-700">{PALETTE_ROLES[i]}</span>
                <ColorInput
                  value={c}
                  onChange={(hex) => setColor(i, hex)}
                  showRgb
                  className="w-full px-2.5 py-1 rounded-lg border border-brand-100 bg-white text-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
              </span>
            </div>
          ))}
        </div>

        <form onSubmit={handleSaveColorTheme} className="mt-4 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newThemeName}
            onChange={(e) => setNewThemeName(e.target.value)}
            maxLength={60}
            placeholder="Názov, napr. Jesenná verzia"
            className={inputClass}
          />
          <button
            type="submit"
            disabled={isPending || !newThemeName.trim() || activeSaved != null}
            title={activeSaved ? `Tieto farby už máš uložené ako „${activeSaved.name}"` : undefined}
            className={smallButtonClass}
          >
            Uložiť ako moju tému
          </button>
        </form>
      </section>

      {/* Písmo */}
      <section className="p-6 rounded-3xl bg-white/85 backdrop-blur border border-white shadow-sm shadow-brand-500/10">
        <h2 className="font-serif text-2xl text-brand-900 mb-4">Písmo</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {FONTS.map((f) => (
            <FontCard
              key={f.id}
              label={f.label}
              fontFamily={fontFamilyValue(f.id, customFonts)}
              active={theme.font === f.id}
              onSelect={() => setTheme({ ...theme, font: f.id })}
            />
          ))}
          {customFonts.map((f) => (
            <FontCard
              key={`custom-${f.id}`}
              label={`${f.family} (vlastné)`}
              fontFamily={`"${f.family}"`}
              active={theme.font === `custom:${f.id}`}
              onSelect={() => setTheme({ ...theme, font: `custom:${f.id}` })}
              onDelete={isPending ? undefined : () => askDelete({ kind: "font", item: f })}
            />
          ))}
        </div>

        <h3 className="font-serif text-xl text-brand-900 mt-6 mb-1">Vlastné písmo</h3>
        <p className="text-sm text-slate-500 mb-3">
          Vyber si písmo na{" "}
          <a
            href="https://fonts.google.com/?subset=latin-ext"
            target="_blank"
            rel="noreferrer"
            className="text-brand-700 underline underline-offset-2"
          >
            Google Fonts
          </a>{" "}
          a napíš jeho presný názov. Over si, že podporuje slovenské znaky (ľ, š, č, ť, ž, ý…).
        </p>
        <form onSubmit={handleAddFont} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newFont}
            onChange={(e) => setNewFont(e.target.value)}
            maxLength={80}
            placeholder="napr. Great Vibes"
            className={inputClass}
          />
          <button type="submit" disabled={isPending || !newFont.trim()} className={smallButtonClass}>
            Pridať písmo
          </button>
        </form>
      </section>

      {/* Náhľad */}
      <section className="relative overflow-hidden p-8 rounded-3xl border border-white shadow-sm shadow-brand-500/10 bg-gradient-to-br from-brand-200 via-brand-100 to-brand-50 text-center">
        <div className="absolute -top-16 -left-10 w-56 h-56 rounded-full bg-brand-400/50 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -right-10 w-64 h-64 rounded-full bg-brand-500/35 blur-3xl pointer-events-none" />
        <div className="relative">
          <p className="uppercase tracking-[0.4em] text-xs text-brand-700 mb-3">Náhľad</p>
          <p className="font-serif text-5xl text-brand-950">
            Peťka <span className="italic text-brand-500">&amp;</span> Maťko
          </p>
          <p className="text-slate-700 mt-3">Budeme radi, ak náš veľký deň strávite s nami.</p>
          <div className="flex flex-wrap justify-center gap-3 mt-5">
            <span className="px-6 py-3 rounded-full bg-brand-600 text-white text-sm font-semibold uppercase tracking-widest shadow-lg shadow-brand-600/30">
              Potvrdiť účasť
            </span>
            <span className="px-6 py-3 rounded-full bg-white/70 border border-white text-brand-800 text-sm font-semibold uppercase tracking-widest">
              Informácie ↓
            </span>
          </div>
        </div>
      </section>

      {/* Akcie */}
      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white/90 backdrop-blur border border-brand-100 shadow-lg shadow-brand-500/10">
        <div className="text-sm min-h-5">
          {message ? (
            <span className={message.kind === "ok" ? "text-emerald-700" : "text-rose-600"}>
              {message.text}
            </span>
          ) : dirty ? (
            <span className="text-amber-700">Máš neuložené zmeny.</span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isPending || isDefault}
            onClick={() => run(resetTheme, DEFAULT_THEME, "Obnovený pôvodný dizajn.")}
            className="px-4 py-2 rounded-full border border-slate-200 bg-white text-slate-600 text-sm hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Obnoviť pôvodný dizajn
          </button>
          <button
            type="button"
            disabled={isPending || !dirty}
            onClick={() => {
              setTheme(saved);
              setMessage(null);
            }}
            className="px-4 py-2 rounded-full border border-brand-200 bg-white text-brand-700 text-sm hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Zahodiť zmeny
          </button>
          <button
            type="button"
            disabled={isPending || !dirty}
            onClick={() => run(() => saveTheme(theme), theme, "Dizajn uložený — platí pre celú stránku.")}
            className="px-6 py-2 rounded-full bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/30 disabled:bg-slate-300 disabled:shadow-none disabled:cursor-not-allowed"
          >
            {isPending ? "Ukladám…" : "Uložiť"}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete != null}
        title={pendingDelete?.kind === "font" ? "Odstrániť písmo?" : "Vymazať tému?"}
        variant="danger"
        confirmLabel={pendingDelete?.kind === "font" ? "Odstrániť" : "Vymazať"}
        cancelLabel="Zrušiť"
        isBusy={isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        message={
          pendingDelete && (
            <>
              Naozaj chceš {pendingDelete.kind === "font" ? "odstrániť písmo" : "vymazať tému"}{" "}
              <strong className="text-slate-800">
                {pendingDelete.kind === "font" ? pendingDelete.item.family : pendingDelete.item.name}
              </strong>
              ? Táto akcia sa nedá vrátiť späť.
              {message?.kind === "error" && (
                <span className="block mt-2 text-rose-600">{message.text}</span>
              )}
            </>
          )
        }
      />
    </div>
  );
}

function Swatches({ palette }: { palette: readonly string[] }) {
  return (
    <span className="flex gap-1 mb-2">
      {palette.map((c, i) => (
        <span
          key={i}
          className="flex-1 h-7 first:rounded-l-lg last:rounded-r-lg"
          style={{ background: c }}
        />
      ))}
    </span>
  );
}

function FontCard({
  label,
  fontFamily,
  active,
  onSelect,
  onDelete,
}: {
  label: string;
  fontFamily: string;
  active: boolean;
  onSelect: () => void;
  onDelete?: () => void;
}) {
  return (
    <div className={`relative ${cardClass(active)}`}>
      <button
        type="button"
        onClick={onSelect}
        style={{ fontFamily: `${fontFamily}, Georgia, serif` }}
        className="w-full p-4 text-left"
      >
        <span className="block text-2xl text-brand-900">Peťka &amp; Maťko</span>
        <span className="block text-sm text-slate-500 mt-1 pr-6">{label}</span>
      </button>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          title="Odstrániť písmo"
          aria-label={`Odstrániť písmo ${label}`}
          className="absolute bottom-3 right-2 w-6 h-6 rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-600 text-xs"
        >
          ✕
        </button>
      )}
    </div>
  );
}
