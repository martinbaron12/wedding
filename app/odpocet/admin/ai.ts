import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

import { DATE_STYLES, DIGITS, FONTS, FRAMES, KINDS, LAYOUTS, ORNAMENTS, sanitizeStyle, type Kind, type Style } from "@/app/odpocet/lib/designs";

/**
 * Z obrázka predlohy (screenshot, Pinterest, Canva…) navrhne šablónu
 * odpočtu poskladanú z existujúcich stavebných prvkov `Style`. Volá
 * Claude API — potrebuje ANTHROPIC_API_KEY.
 */

const FONT_IDS = FONTS.map((f) => f.id) as [string, ...string[]];
const HEX = z.string().describe("Farba ako #rrggbb");

const ProposalSchema = z.object({
  name: z.string().describe("Krátky výstižný názov šablóny po anglicky, 1–3 slová (napr. „Olive Arch“)"),
  kind: z.enum(KINDS).describe("countdown = odpočet do svadby, save-the-date = oznámenie dátumu"),
  layout: z.enum(LAYOUTS),
  digits: z.enum(DIGITS),
  frame: z.enum(FRAMES),
  ornament: z.enum(ORNAMENTS),
  bg: HEX.describe("Hlavná farba pozadia"),
  bg2: HEX.nullable().describe("Druhá farba jemného prechodu pozadia, alebo null pre jednofarebné"),
  text: HEX.describe("Farba textu"),
  accent: HEX.describe("Akcentová farba (ozdoby, rámik, detaily)"),
  nameFont: z.enum(FONT_IDS).describe("Písmo mien páru"),
  bodyFont: z.enum(FONT_IDS).describe("Písmo ostatného textu"),
  nameScale: z.number().describe("Veľkosť mien 0.6–1.6, štandard 1"),
  textScale: z.number().describe("Veľkosť ostatného textu 0.8–1.3, štandard 1"),
  uppercase: z.boolean().describe("Ostatný text verzálkami"),
  dateStyle: z.enum(DATE_STYLES),
  notes: z.string().describe("1–2 vety po slovensky: čo z predlohy sa nedá presne napodobniť a čím si to nahradil"),
});

export type Proposal = { name: string; kind: Kind; style: Style; notes: string };

const SYSTEM = `Si dizajnér svadobných pozvánok. Dostaneš obrázok predlohy (svadobný odpočet, Save the Date, pozvánka) a máš ju čo najvernejšie prepísať do šablóny nášho editora. Šablóna je plagát v pomere 4:5 poskladaný výhradne z týchto prvkov:

ROZLOŽENIE (layout)
- center: všetko na stred, pozadie farba/prechod
- editorial: zarovnané doľava, veľké mená, magazínový štýl
- top: fotka v hornej časti, text pod ňou
- arch: fotka v oblúkovom okne
- circle: fotka v kruhu
- polaroid: fotka ako polaroid
(Ak predloha nemá fotku, zvoľ center alebo editorial. Ak má, zvoľ rozloženie podľa tvaru fotky.)

ČÍSLA ODPOČTU (digits): cards (kartičky), glass (sklenené kartičky), plain (len čísla), circles (v krúžkoch), outline (obrysové rámčeky), line (v riadku s čiarami), days (iba počet dní — typické pre Save the Date)

RÁMIK (frame): none, thin (tenká linka), double (dvojitá linka), inset (vnútorný rámik s odsadením), corners (ozdobné rohy), rounded (zaoblený), dashed (prerušovaný), deco (art deco), arch (oblúkový)

OZDOBY (ornament): none, leaves (listy/vetvičky), flowers (kvety), stars (hviezdy), hearts (srdiečka), confetti, rings (prstienky), sparkle (iskry), waves (vlny), petals (lupene), dots (bodky)

DÁTUM (dateStyle): long („sobota 12. júna 2027“), dots („12 · 06 · 2027“), numeric („12. 6. 2027“)

PÍSMA (id — popis):
${FONTS.map((f) => `- ${f.id} — ${f.label} (${f.kind})`).join("\n")}

Pravidlá:
- Farby odčítaj z predlohy presne (hex). Text musí byť na pozadí dobre čitateľný.
- Písma vyber podľa charakteru: rukopisné mená → script, elegantné pätkové → serif, moderné → sans/display.
- Ak predloha obsahuje kresby (akvarelové kvety, eukalyptus…), zvoľ najbližšiu ozdobu a farbu akcentu podľa nich.
- kind urči podľa obsahu: ak je hlavný odpočet (dni/hodiny), countdown; ak je to oznámenie dátumu, save-the-date (vtedy zvyčajne digits = days).`;

export async function proposeTemplateFromImage(imageBase64: string, mediaType: "image/jpeg" | "image/png" | "image/webp", hint: string): Promise<Proposal> {
  const client = new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(ProposalSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
          { type: "text", text: hint ? `Poznámka od admina: ${hint}` : "Prepíš túto predlohu do šablóny." },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") throw new Error("AI odmietla spracovať obrázok.");
  if (response.stop_reason === "max_tokens") throw new Error("AI nedokončila odpoveď, skús to znova.");
  const p = response.parsed_output;
  if (!p) throw new Error("AI vrátila neplatný návrh, skús to znova.");

  const { name, kind, notes, ...style } = p;
  return {
    name: name.trim().slice(0, 80) || "Nová šablóna",
    kind,
    style: sanitizeStyle({ ...style, showSeconds: kind !== "save-the-date", overlay: 0.35, focusY: 50 }),
    notes: notes.trim(),
  };
}
