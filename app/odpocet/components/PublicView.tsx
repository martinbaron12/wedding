"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { namesText, type CountdownData } from "../lib/designs";
import { CONTENT, uiFor } from "../lib/i18n";
import { WEDDING_SITE_READY } from "../lib/launch";
import { mineToken } from "../lib/mine";
import Poster from "./Poster";
import ShareBar from "./ShareBar";
import StoryView from "./StoryView";

/**
 * Verejná stránka odpočtu: plagát, zdieľanie, kalendár a pozvánka
 * „vytvor si vlastný“ (to je ten háčik — každý hosť je potenciálny pár).
 */
export default function PublicView({
  slug,
  data,
  url,
  eventAtIso,
  embed,
  product,
}: {
  slug: string;
  data: CountdownData;
  url: string;
  eventAtIso: string;
  embed: boolean;
  product: string;
}) {
  const c = CONTENT[data.lang];
  const s = data.style;
  const createHref = `/save-the-date?lang=${data.lang}`;
  const [editToken, setEditToken] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setEditToken(mineToken(slug)), 0);
    return () => clearTimeout(id);
  }, [slug]);

  const backdrop = s.bg2 ? `linear-gradient(160deg, ${s.bg} 0%, ${s.bg2} 100%)` : s.bg;
  const title = namesText(data);

  const custom = data.custom;
  if (custom?.type === "blocks" && !embed) {
    return (
      <main className="flex-1 flex flex-col">
        <StoryView data={data} doc={custom.story} slug={slug} animate fullPage>
        <div className="mx-auto w-full max-w-[560px] pt-6 pb-4 flex flex-col gap-5">
          {editToken && (
            <Link
              href={`/save-the-date/${slug}/upravit?k=${encodeURIComponent(editToken)}`}
              className="self-center inline-flex items-center gap-2 min-h-11 px-5 rounded-full bg-white border border-slate-200 text-slate-800 text-sm font-medium shadow-sm hover:bg-slate-50"
            >
              ✏️ {uiFor(data.lang).edit}
              <span className="text-xs font-normal text-slate-500">· {uiFor(data.lang).ownerOnly}</span>
            </Link>
          )}
          <section className="rounded-3xl bg-white/90 border border-brand-100 shadow-lg p-4 sm:p-5">
            <ShareBar url={url} slug={slug} data={data} title={title} eventAtIso={eventAtIso} />
          </section>
          <Link
            href={`/save-the-date?lang=${data.lang}&ref=${encodeURIComponent(slug)}`}
            className="group rounded-3xl bg-slate-900 text-white p-5 flex items-center gap-4 shadow-xl hover:bg-slate-800 transition"
          >
            <span className="text-3xl" aria-hidden="true">
              💍
            </span>
            <span className="flex-1">
              <span className="block font-medium">{c.createOwn}</span>
              <span className="block text-sm text-white/70">{c.createOwnSub}</span>
            </span>
            <span className="text-xl transition group-hover:translate-x-1" aria-hidden="true">
              →
            </span>
          </Link>
          <p className="text-center text-xs" style={{ color: `color-mix(in srgb, ${custom.story.theme.text} 60%, transparent)` }}>
            {c.poweredBy}{" "}
            <Link href={WEDDING_SITE_READY ? "/" : createHref} className="underline underline-offset-2 hover:opacity-80">
              {product}
            </Link>
          </p>
        </div>
        </StoryView>
      </main>
    );
  }

  if (embed) {
    return (
      <main className="min-h-screen grid place-items-center p-2" style={{ background: "transparent" }}>
        <a href={url} target="_blank" rel="noopener" className="block w-full max-w-[480px]">
          <Poster data={data} />
        </a>
      </main>
    );
  }

  return (
    <main lang={data.lang} className="relative isolate flex-1 min-h-screen overflow-hidden" style={{ background: backdrop }}>
      {data.image && (
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 scale-110 blur-3xl opacity-40"
          style={{ backgroundImage: `url(${data.image})`, backgroundSize: "cover", backgroundPosition: "center" }}
        />
      )}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-white/0 via-white/10 to-white/50" />

      <div className="mx-auto w-full max-w-[520px] px-3 sm:px-4 pt-3 sm:pt-8 pb-10 flex flex-col gap-5">
        <Poster data={data} className="shadow-2xl shadow-black/15 rounded-2xl" />

        {editToken && (
          <Link
            href={`/save-the-date/${slug}/upravit?k=${encodeURIComponent(editToken)}`}
            className="self-center inline-flex items-center gap-2 min-h-11 px-5 rounded-full bg-white/85 backdrop-blur border border-white text-slate-800 text-sm font-medium shadow-sm hover:bg-white"
          >
            ✏️ {uiFor(data.lang).edit}
            <span className="text-xs font-normal text-slate-500">· {uiFor(data.lang).ownerOnly}</span>
          </Link>
        )}

        <section className="rounded-3xl bg-white/80 backdrop-blur-xl border border-white shadow-lg p-4 sm:p-5">
          <ShareBar url={url} slug={slug} data={data} title={title} eventAtIso={eventAtIso} />
        </section>

        <Link
          href={`/save-the-date?lang=${data.lang}&ref=${encodeURIComponent(slug)}`}
          className="group rounded-3xl bg-slate-900 text-white p-5 flex items-center gap-4 shadow-xl hover:bg-slate-800 transition"
        >
          <span className="text-3xl" aria-hidden="true">
            💍
          </span>
          <span className="flex-1">
            <span className="block font-medium">{c.createOwn}</span>
            <span className="block text-sm text-white/70">{c.createOwnSub}</span>
          </span>
          <span className="text-xl transition group-hover:translate-x-1" aria-hidden="true">
            →
          </span>
        </Link>

        <p className="text-center text-xs" style={{ color: `color-mix(in srgb, ${s.text} 65%, transparent)` }}>
          {c.poweredBy}{" "}
          <Link href={WEDDING_SITE_READY ? "/" : createHref} className="underline underline-offset-2 hover:opacity-80">
            {product}
          </Link>
        </p>
      </div>
    </main>
  );
}
