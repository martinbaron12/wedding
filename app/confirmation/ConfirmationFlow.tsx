"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { getRsvpInvitation, type RsvpInvitation } from "@/app/actions/rsvp";
import Rich from "@/app/components/RichText";
import type { RsvpFormContent } from "@/app/lib/rsvp-form";

import RsvpForm, { ThankYou } from "./RsvpForm";

export type PreviewStep = "code" | "form" | "thanks";

/** Vzorová pozvánka pre náhľad v editore. */
const PREVIEW_INVITATION: RsvpInvitation = {
  inviteCode: "UKAZKA",
  name: "Ukážka",
  guests: [1, 2].map((id) => ({
    id,
    name: id === 1 ? "Janka" : "Peter",
    attendance: "pending",
    intolerances: [],
    dietNote: "",
    song: "",
    message: "",
    customAnswers: {},
    submitted: false,
  })),
};

/** Potvrdenie účasti: zadanie kódu → formulár (texty z /editor/potvrdenie). */
export default function ConfirmationFlow({
  form,
  previewStep,
}: {
  form: RsvpFormContent;
  /** Iba náhľad v editore: zobrazí daný krok so vzorovou pozvánkou. */
  previewStep?: PreviewStep;
}) {
  const [code, setCode] = useState("");
  const [loadedInvitation, setInvitation] = useState<RsvpInvitation | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invitation = previewStep
    ? previewStep === "code"
      ? null
      : PREVIEW_INVITATION
    : loadedInvitation;
  const unlocked = invitation != null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (previewStep) return;
    setChecking(true);
    setError(null);
    try {
      const inv = await getRsvpInvitation(code);
      if (!inv) {
        setError("Kód nie je správny. Skontrolujte ho prosím na pozvánke.");
      } else if (inv.guests.length === 0) {
        setError("K tejto pozvánke zatiaľ nie sú priradení žiadni hostia. Ozvite sa nám prosím.");
      } else {
        setInvitation(inv);
      }
    } catch (err) {
      console.error("Invite code check failed", err);
      setError("Kód sa nepodarilo overiť. Skúste to prosím znova.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <main className={`relative flex-1 flex items-center justify-center overflow-hidden ${unlocked ? "px-3 sm:px-6 py-3 sm:py-8" : "px-6 py-20"} bg-gradient-to-br from-brand-200 via-brand-100 to-brand-50`}>
      {/* Rovnaké pozadie ako hero na hlavnej stránke */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="animate-float-slow absolute -top-32 -left-24 w-[28rem] h-[28rem] rounded-full bg-brand-400/50 blur-3xl" />
        <div
          className="animate-float-slow absolute top-1/3 -right-32 w-[32rem] h-[32rem] rounded-full bg-brand-500/35 blur-3xl"
          style={{ animationDelay: "-5s" }}
        />
        <div
          className="animate-float-slow absolute -bottom-24 left-1/4 w-80 h-80 rounded-full bg-white/70 blur-3xl"
          style={{ animationDelay: "-9s" }}
        />
      </div>

      {/* Pri vyplnenom kóde je odkaz v toku stránky (nad formulárom), aby
          sa celý formulár zmestil na mobil bez prekrývania. */}
      {!unlocked && (
        <Link
          href="/"
          className="absolute top-5 left-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/70 backdrop-blur border border-white text-brand-800 text-sm font-medium hover:bg-white transition-colors"
        >
          <span aria-hidden="true">←</span> Hlavná stránka
        </Link>
      )}

      <div className={`relative w-full ${unlocked ? "max-w-3xl" : "max-w-md"}`}>
        {unlocked ? (
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 mb-3 px-3.5 py-1.5 rounded-full bg-white/70 backdrop-blur border border-white text-brand-800 text-sm font-medium hover:bg-white transition-colors"
          >
            <span aria-hidden="true">←</span> Hlavná stránka
          </Link>
        ) : (
          <div className="animate-fade-up text-center mb-10">
            <p className="uppercase tracking-[0.4em] text-xs text-brand-700 mb-4">
              {form.code.eyebrow}
            </p>
            <h1 className="font-serif text-5xl md:text-6xl text-brand-950">
              <Rich text={form.code.title} dark={false} />
            </h1>
            <div className="flex items-center justify-center gap-3 mt-4">
              <span className="h-0.5 w-12 rounded-full bg-gradient-to-r from-transparent to-brand-400" />
              <span className="text-brand-500 text-lg">✦</span>
              <span className="h-0.5 w-12 rounded-full bg-gradient-to-l from-transparent to-brand-400" />
            </div>
          </div>
        )}

        {!unlocked ? (
          <form
            onSubmit={handleSubmit}
            className="animate-fade-up p-8 rounded-3xl bg-white/85 backdrop-blur border border-white shadow-lg shadow-brand-500/10"
            style={{ animationDelay: "0.15s" }}
          >
            <label
              htmlFor="invite-code"
              className="block text-sm text-slate-700 mb-2"
            >
              {form.code.prompt}
            </label>
            <input
              id="invite-code"
              type="text"
              autoComplete="off"
              autoFocus
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError(null);
              }}
              className="w-full px-4 py-3.5 rounded-2xl border-2 border-brand-200 bg-brand-50 text-brand-900 text-lg tracking-widest uppercase text-center focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-400"
            />
            {error && (
              <p className="mt-3 text-sm text-rose-600 text-center">{error}</p>
            )}
            <button
              type="submit"
              disabled={checking || !code.trim()}
              className="mt-6 w-full py-3.5 rounded-full bg-brand-600 hover:bg-brand-700 hover:-translate-y-0.5 hover:shadow-xl active:scale-95 disabled:bg-slate-300 disabled:shadow-none disabled:translate-y-0 disabled:cursor-not-allowed text-white uppercase tracking-widest text-sm font-semibold shadow-lg shadow-brand-600/30 transition-all"
            >
              {checking ? "Overujem…" : form.code.button}
            </button>
            <p className="mt-6 text-xs text-slate-500 text-center">
              {form.code.help}
            </p>
          </form>
        ) : (
          previewStep === "thanks" ? (
            <ThankYou thanks={form.thanks} />
          ) : (
            <RsvpForm invitation={invitation} form={form} preview={previewStep != null} />
          )
        )}
      </div>
    </main>
  );
}
