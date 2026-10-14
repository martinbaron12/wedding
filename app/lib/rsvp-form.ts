/**
 * Formulár na potvrdenie účasti (/confirmation) nastaviteľný v
 * /editor/potvrdenie — texty, poradie a vzhľad polí, vlastné otázky.
 *
 * Vstavané polia (účasť, alergie, poznámka k jedlu, pieseň, odkaz) sa
 * ukladajú do vlastných stĺpcov hosťa; vlastné otázky do
 * `guests.custom_answers` (spolu s textom otázky, aby sa dali zobraziť
 * v admine, aj keď sa otázka neskôr zmení).
 *
 * Zdieľané medzi serverom a klientom (formulár, editor, náhľad).
 */

export type BuiltinKind = "attendance" | "intolerances" | "dietNote" | "song" | "message";
export type CustomInput = "text" | "textarea" | "select" | "multiselect" | "yesno";

export type FormField = {
  id: string;
  kind: BuiltinKind | "custom";
  label: string;
  placeholder: string;
  hidden: boolean;
  /** Polovica riadku (2 polia vedľa seba) alebo celá šírka. */
  width: "half" | "full";
  /** Zobraziť iba hosťom, ktorí zvolili „prídem". */
  onlyIfAttending: boolean;
  required: boolean;
  /** Len vlastné otázky. */
  input: CustomInput;
  /** Možnosti pre výber (vlastné otázky) a pre alergie. */
  options: string[];
  /** Len účasť: texty a emoji tlačidiel. */
  yesLabel: string;
  yesEmoji: string;
  noLabel: string;
  noEmoji: string;
};

export type RsvpFormContent = {
  code: { eyebrow: string; title: string; prompt: string; button: string; help: string };
  /** Text nad výberom ľudí z pozvánky. */
  pickerLabel: string;
  submitLabel: string;
  thanks: { title: string; text: string; button: string };
  fields: FormField[];
};

/** Odpoveď na vlastnú otázku uložená pri hosťovi. */
export type CustomAnswer = { label: string; value: string | string[] };
export type CustomAnswers = Record<string, CustomAnswer>;

export const BUILTIN_LABELS: Record<BuiltinKind, string> = {
  attendance: "Účasť (povinná)",
  intolerances: "Alergie (výber z možností)",
  dietNote: "Poznámka k jedlu",
  song: "Pieseň na želanie",
  message: "Odkaz pre nás",
};

export const CUSTOM_INPUT_LABELS: Record<CustomInput, string> = {
  text: "Krátky text",
  textarea: "Dlhší text",
  select: "Výber jednej možnosti",
  multiselect: "Výber viacerých možností",
  yesno: "Áno / Nie",
};

/**
 * Alergie sa v DB ukladali ako ID (napr. „gluten") — pre staré odpovede
 * ich preložíme na text. Nové odpovede sa ukladajú priamo ako text možnosti.
 */
export const LEGACY_INTOLERANCE_LABELS: Record<string, string> = {
  gluten: "Bez lepku",
  lactose: "Bez laktózy",
  nuts: "Bez orechov",
  eggs: "Bez vajec",
  fish: "Bez rýb a morských plodov",
  pork: "Bez bravčového",
  vegetarian: "Vegetariánske",
  vegan: "Vegánske",
};

export function intoleranceLabel(value: string): string {
  return LEGACY_INTOLERANCE_LABELS[value] ?? value;
}

function newFieldId(): string {
  return `q-${Math.random().toString(36).slice(2, 10)}`;
}

const FIELD_DEFAULTS: Omit<FormField, "id" | "kind" | "label"> = {
  placeholder: "",
  hidden: false,
  width: "half",
  onlyIfAttending: false,
  required: false,
  input: "text",
  options: [],
  yesLabel: "",
  yesEmoji: "",
  noLabel: "",
  noEmoji: "",
};

export function newCustomField(): FormField {
  return { ...FIELD_DEFAULTS, id: newFieldId(), kind: "custom", label: "Nová otázka" };
}

/** Pôvodný formulár — platí, kým admin nič neuloží. */
export function defaultForm(): RsvpFormContent {
  return {
    code: {
      eyebrow: "Potvrdenie účasti",
      title: "Peťka *&* Maťko",
      prompt: "Zadajte prosím kód z Vašej pozvánky:",
      button: "Pokračovať",
      help: "Kód nájdete v spodnej časti Vašej pozvánky.",
    },
    pickerLabel: "Za koho vypĺňate?",
    submitLabel: "Odoslať potvrdenie",
    thanks: {
      title: "Ďakujeme ❀",
      text: "Vaše odpovede sme zaznamenali. Tešíme sa na Vás!",
      button: "← Hlavná stránka",
    },
    fields: [
      {
        ...FIELD_DEFAULTS,
        id: "attendance",
        kind: "attendance",
        label: "Účasť",
        width: "full",
        required: true,
        yesLabel: "Áno, prídem",
        yesEmoji: "🥂",
        noLabel: "Nemôžem prísť",
        noEmoji: "💌",
      },
      {
        ...FIELD_DEFAULTS,
        id: "intolerances",
        kind: "intolerances",
        label: "Alergie",
        placeholder: "Žiadne",
        options: Object.values(LEGACY_INTOLERANCE_LABELS),
      },
      { ...FIELD_DEFAULTS, id: "dietNote", kind: "dietNote", label: "Iné k jedlu", placeholder: "Detské menu…" },
      { ...FIELD_DEFAULTS, id: "song", kind: "song", label: "Pieseň", placeholder: "ABBA — Dancing Queen" },
      { ...FIELD_DEFAULTS, id: "message", kind: "message", label: "Odkaz pre nás", placeholder: "Priania…" },
    ],
  };
}

/* ---------- validácia ---------- */

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}
function str(v: unknown, max: number, fallback = ""): string {
  return typeof v === "string" ? v.slice(0, max) : fallback;
}
function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback;
}

const BUILTINS: readonly BuiltinKind[] = ["attendance", "intolerances", "dietNote", "song", "message"];

/**
 * Zvaliduje nastavenie formulára. Vstavané polia sú vždy práve raz
 * (chýbajúce sa doplnia na koniec), účasť sa nedá skryť.
 */
export function sanitizeForm(raw: unknown): RsvpFormContent | null {
  const r = obj(raw);
  if (!Array.isArray(r.fields)) return null;
  const def = defaultForm();
  const code = obj(r.code);
  const thanks = obj(r.thanks);

  const seen = new Set<string>();
  const fields: FormField[] = [];
  for (const rawField of r.fields.slice(0, 40)) {
    const f = obj(rawField);
    const kind = oneOf(f.kind, [...BUILTINS, "custom"] as const, "custom");
    const id = kind === "custom" ? str(f.id, 40) : kind;
    if (!/^[a-z0-9-]{1,40}$/i.test(id) || seen.has(id)) continue;
    seen.add(id);
    const base = def.fields.find((d) => d.kind === kind) ?? { ...FIELD_DEFAULTS, id, kind, label: "" };
    fields.push({
      id,
      kind,
      label: str(f.label, 200, base.label),
      placeholder: str(f.placeholder, 200),
      hidden: kind === "attendance" ? false : f.hidden === true,
      width: kind === "attendance" ? "full" : oneOf(f.width, ["half", "full"], "half"),
      onlyIfAttending: kind === "attendance" ? false : f.onlyIfAttending === true,
      required: kind === "attendance" ? true : f.required === true,
      input: oneOf(f.input, ["text", "textarea", "select", "multiselect", "yesno"], "text"),
      options: (Array.isArray(f.options) ? f.options : [])
        .slice(0, 40)
        .map((o) => str(o, 120).trim())
        .filter(Boolean),
      yesLabel: str(f.yesLabel, 60, base.yesLabel),
      yesEmoji: str(f.yesEmoji, 16, base.yesEmoji),
      noLabel: str(f.noLabel, 60, base.noLabel),
      noEmoji: str(f.noEmoji, 16, base.noEmoji),
    });
  }
  for (const d of def.fields) if (!seen.has(d.id)) fields.push(d);

  return {
    code: {
      eyebrow: str(code.eyebrow, 100, def.code.eyebrow),
      title: str(code.title, 100, def.code.title),
      prompt: str(code.prompt, 200, def.code.prompt),
      button: str(code.button, 60, def.code.button),
      help: str(code.help, 300, def.code.help),
    },
    pickerLabel: str(r.pickerLabel, 200, def.pickerLabel),
    submitLabel: str(r.submitLabel, 60, def.submitLabel),
    thanks: {
      title: str(thanks.title, 100, def.thanks.title),
      text: str(thanks.text, 500, def.thanks.text),
      button: str(thanks.button, 60, def.thanks.button),
    },
    fields,
  };
}

/** Pole sa hosťovi zobrazí? (skryté / iba pre tých, čo prídu) */
export function isFieldVisible(field: FormField, attendance: "yes" | "no" | null): boolean {
  if (field.hidden) return false;
  if (field.onlyIfAttending && attendance !== "yes") return false;
  return true;
}
