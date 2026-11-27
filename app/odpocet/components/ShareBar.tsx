"use client";

import { useEffect, useState, type ReactNode } from "react";

import type { CountdownData } from "../lib/designs";
import { CONTENT, type Content } from "../lib/i18n";

/**
 * Zdieľanie odpočtu: natívne zdieľanie (mobil), sociálne siete, odkaz,
 * obrázok do Instagram story a pridanie do kalendára.
 */

type Props = {
  url: string;
  slug: string;
  data: CountdownData;
  /** Názov do kalendára / zdieľania („Ema & Adam“). */
  title: string;
  compact?: boolean;
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function googleCalendarUrl(data: CountdownData, title: string, url: string, eventAtIso: string | null): string {
  let dates: string;
  if (data.time && eventAtIso) {
    const start = new Date(eventAtIso);
    const end = new Date(start.getTime() + 10 * 3_600_000);
    const f = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
    dates = `${f(start)}/${f(end)}`;
  } else {
    const [y, m, d] = data.date.split("-").map(Number);
    const next = new Date(Date.UTC(y, m - 1, d + 1));
    dates = `${y}${pad(m)}${pad(d)}/${next.getUTCFullYear()}${pad(next.getUTCMonth() + 1)}${pad(next.getUTCDate())}`;
  }
  const p = new URLSearchParams({ action: "TEMPLATE", text: title, dates, details: url, location: data.place });
  return `https://calendar.google.com/calendar/render?${p}`;
}

export default function ShareBar({ url, slug, data, title, compact = false, eventAtIso = null }: Props & { eventAtIso?: string | null }) {
  const c: Content = CONTENT[data.lang];
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);
  const [busy, setBusy] = useState(false);
  const [calOpen, setCalOpen] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setCanNative(typeof navigator !== "undefined" && typeof navigator.share === "function"), 0);
    return () => clearTimeout(id);
  }, []);

  const text = data.kind === "save-the-date" ? c.stdShareText : c.shareText;
  const shareMessage = `${title} — ${text}`;
  const e = encodeURIComponent;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title, text: shareMessage, url });
    } catch {
      /* zrušené */
    }
  };

  const storyImage = async (format: "story" | "square") => {
    setBusy(true);
    try {
      const res = await fetch(`/save-the-date/${slug}/obrazok?f=${format}&v=${Date.now()}`);
      const blob = await res.blob();
      const file = new File([blob], `${slug}-${format}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title, text: `${shareMessage} ${url}` });
          return;
        } catch (err) {
          if ((err as Error)?.name === "AbortError") return;
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } finally {
      setBusy(false);
    }
  };

  const links: { label: string; href: string; icon: ReactNode; bg: string }[] = [
    { label: "WhatsApp", href: `https://wa.me/?text=${e(`${shareMessage} ${url}`)}`, icon: <IconWhatsApp />, bg: "#25D366" },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`, icon: <IconFacebook />, bg: "#1877F2" },
    { label: "Messenger", href: `fb-messenger://share/?link=${e(url)}`, icon: <IconMessenger />, bg: "#0084FF" },
    { label: "X", href: `https://twitter.com/intent/tweet?text=${e(shareMessage)}&url=${e(url)}`, icon: <IconX />, bg: "#000000" },
    { label: "Telegram", href: `https://t.me/share/url?url=${e(url)}&text=${e(shareMessage)}`, icon: <IconTelegram />, bg: "#229ED9" },
    {
      label: "Pinterest",
      href: `https://pinterest.com/pin/create/button/?url=${e(url)}&media=${e(`${url}/obrazok?f=story`)}&description=${e(shareMessage)}`,
      icon: <IconPinterest />,
      bg: "#E60023",
    },
    { label: "E-mail", href: `mailto:?subject=${e(title)}&body=${e(`${shareMessage}\n\n${url}`)}`, icon: <IconMail />, bg: "#64748b" },
  ];

  const btn =
    "inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-full text-sm font-medium transition active:scale-95";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2 justify-center">
        {canNative && (
          <button type="button" onClick={nativeShare} className={`${btn} bg-slate-900 text-white hover:bg-slate-800`}>
            <IconShare /> {c.share}
          </button>
        )}
        <button type="button" onClick={copy} className={`${btn} bg-white text-slate-800 border border-slate-200 hover:bg-slate-50`}>
          <IconLink /> {copied ? c.copied : c.copyLink}
        </button>
        <button
          type="button"
          onClick={() => storyImage("story")}
          disabled={busy}
          className={`${btn} text-white hover:opacity-90 disabled:opacity-60`}
          style={{ background: "linear-gradient(45deg,#f9ce34,#ee2a7b 50%,#6228d7)" }}
        >
          <IconInstagram /> {busy ? "…" : c.storyImage}
        </button>
      </div>

      <div className="flex flex-wrap gap-2.5 justify-center" aria-label={c.share}>
        {links.map((l) => (
          <a
            key={l.label}
            href={l.href}
            target={l.href.startsWith("http") ? "_blank" : undefined}
            rel="noopener noreferrer"
            title={l.label}
            aria-label={l.label}
            className={`w-11 h-11 rounded-full grid place-items-center text-white shadow-sm hover:scale-105 active:scale-95 transition ${l.label === "Messenger" ? "sm:hidden" : ""}`}
            style={{ background: l.bg }}
          >
            {l.icon}
          </a>
        ))}
      </div>

      {!compact && (
        <div className="flex flex-wrap gap-2 justify-center">
          <div className="relative">
            <button
              type="button"
              onClick={() => setCalOpen((v) => !v)}
              className={`${btn} bg-white text-slate-800 border border-slate-200 hover:bg-slate-50`}
              aria-expanded={calOpen}
            >
              <IconCalendar /> {c.addToCalendar}
            </button>
            {calOpen && (
              <div className="absolute z-20 left-1/2 -translate-x-1/2 mt-2 w-56 rounded-2xl bg-white shadow-xl border border-slate-100 p-1.5 text-sm">
                <a
                  href={googleCalendarUrl(data, title, url, eventAtIso)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700"
                >
                  {c.googleCal}
                </a>
                <a href={`/save-the-date/${slug}/kalendar`} className="block px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700">
                  {c.icsCal} (.ics)
                </a>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => storyImage("square")}
            disabled={busy}
            className={`${btn} bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 disabled:opacity-60`}
          >
            <IconDownload /> {c.downloadImage}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- ikony ---------------- */

const svg = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true } as const;
const stroke = { ...svg, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function IconShare() {
  return (
    <svg {...stroke}>
      <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
      <path d="M16 6l-4-4-4 4" />
      <path d="M12 2v14" />
    </svg>
  );
}
function IconLink() {
  return (
    <svg {...stroke}>
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
    </svg>
  );
}
function IconCalendar() {
  return (
    <svg {...stroke}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}
function IconDownload() {
  return (
    <svg {...stroke}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="M7 10l5 5 5-5M12 15V3" />
    </svg>
  );
}
function IconMail() {
  return (
    <svg {...stroke}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M22 6l-10 7L2 6" />
    </svg>
  );
}
function IconInstagram() {
  return (
    <svg {...stroke}>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </svg>
  );
}
function IconWhatsApp() {
  return (
    <svg {...svg}>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.5-.3z" />
    </svg>
  );
}
function IconFacebook() {
  return (
    <svg {...svg}>
      <path d="M14 8V6.3c0-.8.2-1.3 1.4-1.3H17V2.1A21 21 0 0 0 14.6 2C12.2 2 10.6 3.4 10.6 6v2H8v3.2h2.6V22H14v-10.8h2.6L17 8z" />
    </svg>
  );
}
function IconMessenger() {
  return (
    <svg {...svg}>
      <path d="M12 2C6.4 2 2 6.1 2 11.7c0 2.9 1.2 5.5 3.2 7.2V22l3-1.6c1.2.3 2.5.5 3.8.5 5.6 0 10-4.1 10-9.6S17.6 2 12 2zm1 12.9-2.5-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7z" />
    </svg>
  );
}
function IconX() {
  return (
    <svg {...svg} width={16} height={16}>
      <path d="M17.8 2h3.4l-7.4 8.5L22.5 22h-6.8l-5.3-7-6.1 7H.9l7.9-9.1L.5 2h7l4.8 6.4zm-1.2 18h1.9L6.5 3.9h-2z" />
    </svg>
  );
}
function IconTelegram() {
  return (
    <svg {...svg}>
      <path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2l-11 6.9-4.7-1.5c-1-.3-1-1 .2-1.5L20.5 3c.9-.3 1.6.2 1.4 1.3z" />
    </svg>
  );
}
function IconPinterest() {
  return (
    <svg {...svg}>
      <path d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.8 0 1.2.6 1.2 1.4 0 .8-.5 2.1-.8 3.2-.2 1 .5 1.8 1.5 1.8 1.8 0 3.1-1.9 3.1-4.6 0-2.4-1.7-4.1-4.2-4.1-2.9 0-4.5 2.2-4.5 4.4 0 .9.3 1.8.8 2.3l.1.4-.3 1.1c0 .2-.2.2-.4.1-1.3-.6-2.1-2.5-2.1-4 0-3.3 2.4-6.3 6.9-6.3 3.6 0 6.4 2.6 6.4 6 0 3.6-2.3 6.5-5.4 6.5-1.1 0-2.1-.6-2.4-1.2l-.7 2.5c-.2 1-.9 2.2-1.3 2.9A10 10 0 1 0 12 2z" />
    </svg>
  );
}
