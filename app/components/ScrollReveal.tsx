"use client";

import { useEffect } from "react";

/**
 * Vynáranie obsahu hlavnej stránky pri scrollovaní. Prvky s `data-reveal`
 * (PageBlocks.tsx) dostanú `is-revealed`, keď vojdú na obrazovku; skryté
 * sú iba pri `html[data-reveal-ready]`, ktoré nastaví tento skript. Bez JS,
 * v editore alebo pri „obmedziť pohyb“ je teda všetko normálne vidieť.
 * IntersectionObserver ide aj na starších iPhonoch (na rozdiel od
 * CSS scroll-driven animations).
 */
export default function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));

    // Čo je už na obrazovke alebo nad ňou (obnovený scroll, odkaz na #sekciu),
    // ukáž hneď — nech nič nezabliká.
    const limit = window.innerHeight * 0.92;
    for (const el of els) if (el.getBoundingClientRect().top < limit) el.classList.add("is-revealed");
    root.dataset.revealReady = "";

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-revealed");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    for (const el of els) if (!el.classList.contains("is-revealed")) io.observe(el);

    return () => {
      io.disconnect();
      delete root.dataset.revealReady;
    };
  }, []);

  return null;
}
