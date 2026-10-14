"use client";

import { useEffect, useState } from "react";

import ConfirmationFlow, { type PreviewStep } from "@/app/confirmation/ConfirmationFlow";
import type { RsvpFormContent } from "@/app/lib/rsvp-form";

export type PreviewMessage = { type: "rsvp-form-preview"; form: RsvpFormContent; step: PreviewStep };

/**
 * Beží v iframe editora — vďaka tomu má skutočnú šírku telefónu/počítača
 * a responzívne triedy sa správajú ako naozaj. Neuložené nastavenie
 * dostáva od editora cez postMessage.
 */
export default function FormPreview({ initialForm }: { initialForm: RsvpFormContent }) {
  const [form, setForm] = useState(initialForm);
  const [step, setStep] = useState<PreviewStep>("form");

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return;
      const data = e.data as PreviewMessage;
      if (data?.type !== "rsvp-form-preview") return;
      setForm(data.form);
      setStep(data.step);
    }
    window.addEventListener("message", onMessage);
    // Editor pošle aktuálny stav, keď vie, že náhľad je pripravený.
    window.parent.postMessage({ type: "rsvp-form-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return <ConfirmationFlow key={step} form={form} previewStep={step} />;
}
