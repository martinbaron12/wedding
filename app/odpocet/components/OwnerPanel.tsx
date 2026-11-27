"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

import { namesText, type CountdownData } from "../lib/designs";
import type { Ui } from "../lib/i18n";
import ShareBar from "./ShareBar";

/** Odkazy pre autora: verejný odkaz, tajný odkaz na úpravy, zdieľanie, QR, vloženie na web. */
export default function OwnerPanel({
  t,
  slug,
  token,
  origin,
  data,
  eventAtIso,
}: {
  t: Ui;
  slug: string;
  token: string;
  origin: string;
  data: CountdownData;
  eventAtIso: string | null;
}) {
  const url = `${origin}/save-the-date/${slug}`;
  const editUrl = `${url}/upravit?k=${encodeURIComponent(token)}`;
  const embed = `<iframe src="${url}?embed=1" title="${namesText(data).replace(/"/g, "")}" style="border:0;width:100%;max-width:480px;aspect-ratio:4/5" loading="lazy"></iframe>`;
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url, { width: 720, margin: 2, color: { dark: "#111111", light: "#ffffff" } })
      .then((d) => alive && setQr(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm">
        <CopyRow t={t} value={url} strong />
        <div className="mt-4">
          <ShareBar url={url} slug={slug} data={data} title={namesText(data)} eventAtIso={eventAtIso} compact />
        </div>
      </div>

      <div className="rounded-3xl bg-amber-50 border border-amber-200 p-4 sm:p-5">
        <h3 className="font-medium text-amber-900 flex items-center gap-2">🔑 {t.editLinkTitle}</h3>
        <p className="text-sm text-amber-900/80 mt-1 leading-relaxed">{t.editLinkText}</p>
        <div className="mt-3">
          <CopyRow t={t} value={editUrl} />
        </div>
        <a
          href={`mailto:?subject=${encodeURIComponent(`${t.editLinkTitle}: ${namesText(data)}`)}&body=${encodeURIComponent(editUrl)}`}
          className="mt-2 inline-block text-sm text-amber-900 underline underline-offset-2"
        >
          ✉️ E-mail
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col items-center text-center">
          <h3 className="font-medium text-slate-900">{t.qrTitle}</h3>
          <p className="text-xs text-slate-500 mt-1">{t.qrText}</p>
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="QR" className="w-36 h-36 mt-3 rounded-xl" />
          ) : (
            <div className="w-36 h-36 mt-3 rounded-xl bg-slate-100 animate-pulse" />
          )}
          {qr && (
            <a
              href={qr}
              download={`${slug}-qr.png`}
              className="mt-3 inline-flex items-center min-h-11 px-4 rounded-full bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
            >
              {t.qrDownload}
            </a>
          )}
        </div>
        <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm">
          <h3 className="font-medium text-slate-900">{t.embedTitle}</h3>
          <p className="text-xs text-slate-500 mt-1">{t.embedText}</p>
          <textarea
            readOnly
            value={embed}
            rows={5}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-600 resize-none"
          />
          <div className="mt-2">
            <CopyButton t={t} value={embed} />
          </div>
        </div>
      </div>
    </div>
  );
}

function CopyButton({ t, value }: { t: Ui; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {
          /* nič */
        }
      }}
      className="shrink-0 inline-flex items-center justify-center min-h-11 px-4 rounded-full bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 active:scale-95 transition"
    >
      {done ? t.copied : t.copy}
    </button>
  );
}

function CopyRow({ t, value, strong = false }: { t: Ui; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <input
        readOnly
        value={value}
        onFocus={(e) => e.currentTarget.select()}
        className={`flex-1 min-w-0 min-h-11 rounded-full border border-slate-200 bg-slate-50 px-4 text-sm ${strong ? "font-medium text-slate-900" : "text-slate-600"}`}
      />
      <CopyButton t={t} value={value} />
    </div>
  );
}
