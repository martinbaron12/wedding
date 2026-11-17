"use client";

import { useState, useTransition } from "react";

import ConfirmDialog from "@/app/guests/ConfirmDialog";

import {
  changePassword,
  deleteWedding,
  setDjPassword,
  setRsvpNotifications,
  setWeddingHidden,
} from "@/app/actions/settings";

const inputClass =
  "w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300";
const buttonClass =
  "px-4 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors";

type Status = { kind: "ok" | "error"; text: string } | null;

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <div
      role={status.kind === "error" ? "alert" : "status"}
      className={`text-xs rounded-lg px-3 py-2 border ${
        status.kind === "error"
          ? "text-red-700 bg-red-50 border-red-200"
          : "text-emerald-700 bg-emerald-50 border-emerald-200"
      }`}
    >
      {status.text}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-3xl shadow-xl border border-brand-100 p-6 space-y-4">
      <h2 className="font-serif text-2xl text-brand-900">{title}</h2>
      {children}
    </section>
  );
}

function errorText(err: unknown) {
  return err instanceof Error ? err.message : "Niečo sa pokazilo.";
}

/** Zmena hesla, DJ heslo, viditeľnosť a zmazanie svadby (/nastavenia). */
export default function SettingsForms({
  email,
  notifyRsvp,
  djEnabled,
  hidden,
  paid,
  slug,
  canDelete,
}: {
  email: string | null;
  /** E-maily o potvrdení účasti (null = prihlásený nie je člen s účtom). */
  notifyRsvp: boolean | null;
  djEnabled: boolean;
  hidden: boolean;
  paid: boolean;
  slug: string;
  canDelete: boolean;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [passwordStatus, setPasswordStatus] = useState<Status>(null);

  const [djPassword, setDjPasswordValue] = useState("");
  const [djStatus, setDjStatus] = useState<Status>(null);

  const [notifyStatus, setNotifyStatus] = useState<Status>(null);
  const [visibilityStatus, setVisibilityStatus] = useState<Status>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteStatus, setDeleteStatus] = useState<Status>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const [isPending, startTransition] = useTransition();

  function toggleNotify() {
    setNotifyStatus(null);
    startTransition(async () => {
      try {
        await setRsvpNotifications(!notifyRsvp);
        setNotifyStatus({
          kind: "ok",
          text: notifyRsvp ? "Upozornenia sú vypnuté." : "Upozornenia sú zapnuté.",
        });
      } catch (err) {
        setNotifyStatus({ kind: "error", text: errorText(err) });
      }
    });
  }

  function toggleHidden() {
    setVisibilityStatus(null);
    startTransition(async () => {
      try {
        await setWeddingHidden(!hidden);
        setVisibilityStatus({
          kind: "ok",
          text: hidden ? "Stránka je znova viditeľná pre hostí." : "Stránka je skrytá pre verejnosť.",
        });
      } catch (err) {
        setVisibilityStatus({ kind: "error", text: errorText(err) });
      }
    });
  }

  function submitDelete(e: React.FormEvent) {
    e.preventDefault();
    setDeleteStatus(null);
    setDeleteDialogOpen(true);
  }

  function confirmDelete() {
    startTransition(async () => {
      try {
        // Pri úspechu server action presmeruje preč z administrácie.
        await deleteWedding(deleteConfirm);
      } catch (err) {
        setDeleteDialogOpen(false);
        setDeleteStatus({ kind: "error", text: errorText(err) });
      }
    });
  }

  function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordStatus(null);
    startTransition(async () => {
      try {
        await changePassword(current, next);
        setCurrent("");
        setNext("");
        setPasswordStatus({ kind: "ok", text: "Heslo je zmenené. Ostatné zariadenia sú odhlásené." });
      } catch (err) {
        setPasswordStatus({ kind: "error", text: errorText(err) });
      }
    });
  }

  function saveDj(password: string | null) {
    setDjStatus(null);
    startTransition(async () => {
      try {
        await setDjPassword(password);
        setDjPasswordValue("");
        setDjStatus({
          kind: "ok",
          text: password === null ? "DJ prístup je vypnutý." : "DJ heslo je uložené.",
        });
      } catch (err) {
        setDjStatus({ kind: "error", text: errorText(err) });
      }
    });
  }

  return (
    <div className="space-y-6">
      {email && (
        <Card title="Moje heslo">
          <p className="text-sm text-slate-500">Prihlásený ako {email}</p>
          <form onSubmit={submitPassword} className="space-y-3">
            <input
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              placeholder="Súčasné heslo"
              className={inputClass}
            />
            <input
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
              placeholder="Nové heslo (aspoň 8 znakov)"
              className={inputClass}
            />
            <StatusLine status={passwordStatus} />
            <button type="submit" disabled={isPending || !current || !next} className={buttonClass}>
              Zmeniť heslo
            </button>
          </form>
        </Card>
      )}

      {email && notifyRsvp !== null && (
        <Card title="Upozornenia e-mailom">
          <p className="text-sm text-slate-600 leading-relaxed">
            Keď hosť potvrdí alebo zmení účasť, pošleme ti e-mail na {email}.{" "}
            <strong className="text-slate-700">{notifyRsvp ? "Teraz zapnuté." : "Teraz vypnuté."}</strong>
          </p>
          <StatusLine status={notifyStatus} />
          <button
            type="button"
            onClick={toggleNotify}
            disabled={isPending}
            className={
              notifyRsvp
                ? "px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 transition-colors"
                : buttonClass
            }
          >
            {notifyRsvp ? "Vypnúť upozornenia" : "Zapnúť upozornenia"}
          </button>
        </Card>
      )}

      <Card title="DJ prístup">
        <p className="text-sm text-slate-500 leading-relaxed">
          DJ sa prihlási týmto heslom na stránke playlistu (tlačidlo 🎛 vpravo dole) a môže
          označovať pesničky ako zahrané. Inam sa nedostane.{" "}
          <strong className="text-slate-700">{djEnabled ? "Teraz zapnutý." : "Teraz vypnutý."}</strong>
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveDj(djPassword);
          }}
          className="space-y-3"
        >
          <input
            type="text"
            value={djPassword}
            onChange={(e) => setDjPasswordValue(e.target.value)}
            autoComplete="off"
            placeholder={djEnabled ? "Nové DJ heslo" : "DJ heslo (aspoň 8 znakov)"}
            className={inputClass}
          />
          <StatusLine status={djStatus} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={isPending || !djPassword} className={buttonClass}>
              {djEnabled ? "Zmeniť DJ heslo" : "Zapnúť DJ prístup"}
            </button>
            {djEnabled && (
              <button
                type="button"
                onClick={() => saveDj(null)}
                disabled={isPending}
                className="px-4 py-2.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-sm font-medium hover:bg-rose-50 disabled:opacity-50 transition-colors"
              >
                Vypnúť DJ prístup
              </button>
            )}
          </div>
        </form>
      </Card>

      <Card title="Viditeľnosť stránky">
        <p className="text-sm text-slate-600">
          {hidden
            ? "Stránka je skrytá — hostia vidia „Stránka sa pripravuje“. Ty a organizátori ju vidíte celú."
            : paid
              ? "Stránka je verejná — hostia ju vidia na jej adrese."
              : "Stránka ešte nie je zaplatená, takže ju hostia zatiaľ nevidia."}
        </p>
        <StatusLine status={visibilityStatus} />
        <button
          type="button"
          onClick={toggleHidden}
          disabled={isPending}
          className={
            hidden
              ? buttonClass
              : "px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 transition-colors"
          }
        >
          {hidden ? "Zobraziť stránku hosťom" : "Skryť stránku pre verejnosť"}
        </button>
      </Card>

      {canDelete && (
        <section className="bg-white rounded-3xl shadow-xl border border-rose-200 p-6 space-y-4">
          <h2 className="font-serif text-2xl text-rose-800">Zmazať svadbu</h2>
          <p className="text-sm text-slate-600">
            Natrvalo zmaže stránku aj všetky dáta — hostí, pozvánky, potvrdenia, zasadací poriadok,
            playlist a fotky. Adresa sa uvoľní pre iných. Platba sa nevracia. Toto sa nedá vrátiť.
          </p>
          <form onSubmit={submitDelete} className="space-y-3">
            <label className="block">
              <span className="block text-xs text-slate-500 mb-1">
                Pre potvrdenie napíš adresu svadby: <strong className="text-slate-700">{slug}</strong>
              </span>
              <input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                autoComplete="off"
                placeholder={slug}
                className={inputClass}
              />
            </label>
            <StatusLine status={deleteStatus} />
            <button
              type="submit"
              disabled={isPending || deleteConfirm.trim().toLowerCase() !== slug}
              className="px-4 py-2.5 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Natrvalo zmazať svadbu
            </button>
          </form>
          <ConfirmDialog
            open={deleteDialogOpen}
            title="Natrvalo zmazať svadbu?"
            message={
              <>
                Zmaže sa stránka <strong className="text-slate-800">{slug}</strong> so všetkými
                hosťami, pozvánkami, potvrdeniami, zasadacím poriadkom, playlistom a fotkami.
                Toto sa nedá vrátiť.
              </>
            }
            confirmLabel="Áno, zmazať"
            variant="danger"
            isBusy={isPending}
            busyLabel="Mažem…"
            onConfirm={confirmDelete}
            onCancel={() => setDeleteDialogOpen(false)}
          />
        </section>
      )}
    </div>
  );
}
