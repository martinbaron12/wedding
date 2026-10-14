import Link from "next/link";

import { getCurrentRole } from "./lib/auth";
import Countdown from "./components/Countdown";

export default async function Home() {
  // Odkazy do admin panelu (Hostia) vidí iba prihlásený admin —
  // bežní hostia ich nemajú. Admin sa prihlási cez /login.
  const isAdmin = (await getCurrentRole()) === "admin";

  const sections = [
    { href: "#info", label: "Info" },
    { href: "#harmonogram", label: "Harmonogram" },
    { href: "#dresscode", label: "Dress code" },
    { href: "#ubytovanie", label: "Ubytovanie" },
    { href: "#doprava", label: "Doprava" },
    { href: "/music", label: "Playlist" },
  ];

  const schedule = [
    {
      day: "27. 8.",
      items: [
        { time: "15:00", title: "Príchod hostí", desc: "Privítanie s malým občerstvením." },
        { time: "15:30", title: "Civilný obrad", desc: "Villa Theresia Kunerad." },
        { time: "16:00", title: "Gratulácie & foto", desc: "Spoločné fotenie." },
        { time: "16:30", title: "Príchod do sály", desc: "Penzión Modrý Kameň — welcome drink." },
        { time: "17:30", title: "Slávnostná večera", desc: "Prvý chod a prípitok mladomanželov." },
        { time: "20:00", title: "Prvý tanec", desc: "Otvorenie tanečného parketu." },
        { time: "22:00", title: "Krájanie torty", desc: "Sladká chvíľka a druhá večera." },
        { time: "00:00", title: "Polnočná zábava", desc: "Prekvapenia, hry a tanec do rána." },
      ],
    },
    {
      day: "28. 8.",
      items: [
        { time: "11:00", title: "Cirkevný obrad", desc: "Svadobný obrad v kostole." },
        { time: "Po obrade", title: "Popravky", desc: "U Kašmanovcov doma." },
      ],
    },
  ];

  const accommodation = [
    {
      name: "Penzión Modrý Kameň",
      note: "Miesto svadobnej hostiny — obmedzený počet izieb.",
      detail: "Rezervácia na heslo „Svadba Baron“ do 30. 6. 2026.",
    },
    {
      name: "Hotel Lipa ***",
      note: "5 minút autom od miesta konania.",
      detail: "Zľava 15 % pre svadobných hostí.",
    },
    {
      name: "Apartmány u Kováčov",
      note: "Rodinné apartmány pre 2–4 osoby.",
      detail: "Ideálne pre rodiny s deťmi.",
    },
  ];

  return (
    <main className="flex-1">
      {isAdmin && (
        <>
          {/*
            Mobile-only admin CTA — najvrchnejší prvok stránky (nad nav-om),
            `md:hidden` na desktop kde stačí button v nav-e.
            Nie je sticky (aby nezhromažďoval dva zafixované prvky nad sebou).
            Keď používateľ začne scrollovať, tento banner odíde z viewport-u
            a sticky nav (ktorá tiež obsahuje „Hostia" button) prevezme jeho úlohu.
            Solid brand-600 + veľký hit target = jasne viditeľný CTA hneď po
            načítaní mobilnej stránky.
          */}
          <Link
            href="/guests"
            className="md:hidden flex items-center justify-center gap-2 bg-brand-600 text-white text-sm font-semibold px-4 py-3 shadow-sm hover:bg-brand-700 active:bg-brand-800 transition-colors"
            aria-label="Zoznam hostí (admin)"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <path d="M10 9a3 3 0 100-6 3 3 0 000 6zM6 8a2 2 0 11-4 0 2 2 0 014 0zM1.49 15.326a.78.78 0 01-.358-.442 3 3 0 014.308-3.517 6.484 6.484 0 00-1.905 3.959c-.023.222-.014.442.025.654a4.97 4.97 0 01-2.07-.654zM16.44 15.98a4.97 4.97 0 002.07-.654.78.78 0 00.357-.442 3 3 0 00-4.308-3.517 6.484 6.484 0 011.907 3.96 2.32 2.32 0 01-.026.654zM18 8a2 2 0 11-4 0 2 2 0 014 0zM5.304 16.19a.844.844 0 01-.277-.71 5 5 0 019.947 0 .843.843 0 01-.277.71A6.975 6.975 0 0110 18a6.974 6.974 0 01-4.696-1.81z" />
            </svg>
            <span>Zoznam hostí</span>
            <span aria-hidden="true" className="text-white/70">
              ›
            </span>
          </Link>
        </>
      )}

      {/* NAV */}
      <nav className="sticky top-0 z-30 backdrop-blur-md bg-brand-50/70 border-b border-brand-100">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4">
          <a
            href="#top"
            className="font-serif text-xl tracking-wide text-brand-900 shrink-0"
          >
            P &amp; M
          </a>

          {/* Pravá strana: desktop menu / mobile Playlist + „Hostia" button (iba admin) */}
          <div className="flex items-center gap-3 sm:gap-6">
            <ul className="hidden md:flex items-center gap-6 lg:gap-8 text-sm uppercase tracking-widest text-brand-800">
              {sections.map((s) => (
                <li key={s.href}>
                  <a
                    href={s.href}
                    className="hover:text-brand-500 transition-colors"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>

            {/* Mobile: menu vyššie je skryté, Playlist ponúkneme ako tlačidlo. */}
            <Link
              href="/music"
              className="md:hidden inline-flex items-center gap-1.5 min-h-11 px-3.5 py-2 rounded-full bg-white/80 border border-brand-200 text-brand-800 text-sm font-medium shadow-sm hover:bg-white active:scale-95 transition-all"
            >
              <span aria-hidden="true">🎵</span>
              <span>Playlist</span>
            </Link>

            {isAdmin && (
              <>
                {/*
                  Hostia (admin) — iba pre prihláseného admina, na všetkých šírkach.
                  Predtým bolo skryté v `hidden md:flex` <ul>, takže na mobile
                  sa dalo dostať iba cez drobný underline link v päte.
                  Solid sky button + user ikona pre jasný CTA aj na malých
                  obrazovkách; `min-h-11` (44px) spĺňa Apple/Google hit target.
                */}
                <Link
                  href="/guests"
                  aria-label="Zoznam hostí (admin)"
                  className="inline-flex items-center gap-1.5 min-h-11 px-3.5 py-2 rounded-full bg-brand-600 text-white text-sm font-medium shadow-sm shadow-brand-500/20 hover:bg-brand-700 hover:shadow-md active:scale-95 transition-all"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4"
                    aria-hidden="true"
                  >
                    <path d="M10 9a3 3 0 100-6 3 3 0 000 6zM6 8a2 2 0 11-4 0 2 2 0 014 0zM1.49 15.326a.78.78 0 01-.358-.442 3 3 0 014.308-3.517 6.484 6.484 0 00-1.905 3.959c-.023.222-.014.442.025.654a4.97 4.97 0 01-2.07-.654zM16.44 15.98a4.97 4.97 0 002.07-.654.78.78 0 00.357-.442 3 3 0 00-4.308-3.517 6.484 6.484 0 011.907 3.96 2.32 2.32 0 01-.026.654zM18 8a2 2 0 11-4 0 2 2 0 014 0zM5.304 16.19a.844.844 0 01-.277-.71 5 5 0 019.947 0 .843.843 0 01-.277.71A6.975 6.975 0 0110 18a6.974 6.974 0 01-4.696-1.81z" />
                  </svg>
                  <span>Hostia</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section
        id="top"
        className="relative overflow-hidden bg-gradient-to-br from-brand-200 via-brand-100 to-brand-50"
      >
        <div className="absolute inset-0 pointer-events-none">
          <div className="animate-float-slow absolute -top-32 -left-24 w-[28rem] h-[28rem] rounded-full bg-brand-400/50 blur-3xl" />
          <div
            className="animate-float-slow absolute top-1/3 -right-32 w-[32rem] h-[32rem] rounded-full bg-brand-500/35 blur-3xl"
            style={{ animationDelay: "-5s" }}
          />
          <div
            className="animate-float-slow absolute -bottom-24 left-1/3 w-80 h-80 rounded-full bg-white/70 blur-3xl"
            style={{ animationDelay: "-9s" }}
          />
        </div>

        <div className="relative max-w-4xl mx-auto text-center px-6 pt-24 pb-36 md:pt-36 md:pb-48">
          <p className="animate-fade-up uppercase tracking-[0.4em] text-brand-700 text-xs md:text-sm mb-6">
            S láskou Vás pozývame
          </p>
          <h1
            className="animate-fade-up font-serif text-6xl md:text-8xl text-brand-950 leading-tight"
            style={{ animationDelay: "0.15s" }}
          >
            Peťka <span className="italic text-brand-500">&amp;</span> Maťko
          </h1>
          <div
            className="animate-fade-up flex items-center justify-center gap-6 my-8 md:my-10 text-brand-800"
            style={{ animationDelay: "0.3s" }}
          >
            <span className="h-px w-16 bg-brand-500/60" />
            <span className="font-serif text-2xl md:text-3xl">27.8.2027</span>
            <span className="h-px w-16 bg-brand-500/60" />
          </div>
          <div className="animate-fade-up" style={{ animationDelay: "0.45s" }}>
            <Countdown target="2027-08-27T15:00:00+02:00" />
          </div>
          <p
            className="animate-fade-up text-lg md:text-xl text-slate-700 max-w-2xl mx-auto mt-10"
            style={{ animationDelay: "0.6s" }}
          >
            Budeme radi, ak náš veľký deň strávite s nami. Nižšie nájdete všetky
            praktické informácie, aby ste si svadbu užili bez starostí.
          </p>
          <div
            className="animate-fade-up flex flex-wrap justify-center gap-3 mt-8"
            style={{ animationDelay: "0.75s" }}
          >
            <Link
              href="/confirmation"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-brand-600 text-white text-sm font-semibold uppercase tracking-widest shadow-lg shadow-brand-600/30 hover:bg-brand-700 hover:-translate-y-0.5 hover:shadow-xl active:scale-95 transition-all"
            >
              Potvrdiť účasť
            </Link>
            <a
              href="#info"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white/70 backdrop-blur border border-white text-brand-800 text-sm font-semibold uppercase tracking-widest hover:bg-white hover:-translate-y-0.5 transition-all"
            >
              Informácie ↓
            </a>
          </div>
        </div>

        <Wave className="text-white" />
      </section>

      {/* MAIN INFO */}
      <section id="info" className="py-20 px-6 bg-white">
        <div className="reveal max-w-5xl mx-auto">
          <SectionTitle eyebrow="Hlavné informácie" title="Kde a kedy" />
          <div className="text-center">
            <p className="uppercase tracking-[0.35em] text-sm text-brand-500">Piatok</p>
            <p className="font-serif text-6xl md:text-7xl text-brand-900 mt-2">27. 8. 2027</p>
            <p className="inline-block mt-4 px-5 py-1.5 rounded-full bg-brand-100 text-brand-800 font-medium">
              od 15:00
            </p>
            <p className="font-serif text-3xl md:text-4xl text-brand-700 mt-8">
              Villa Theresia
            </p>
            <p className="text-lg text-slate-600 mt-1">Kunerad</p>
          </div>
        </div>
      </section>

      {/* HARMONOGRAM */}
      <section id="harmonogram" className="relative py-20 px-6 bg-brand-100">
        <div className="max-w-5xl mx-auto">
          <SectionTitle eyebrow="Program" title="Harmonogram" />
          <div className="grid md:grid-cols-2 gap-10">
            {schedule.map((day) => (
              <div
                key={day.day}
                className="reveal self-start p-6 sm:p-8 rounded-3xl bg-white/80 shadow-sm shadow-brand-500/10"
              >
                <h3 className="font-serif text-3xl text-brand-900 mb-6 pb-3 border-b-2 border-brand-200">
                  {day.day}
                </h3>
                <ol className="relative border-l-2 border-dashed border-brand-300 ml-3 space-y-6">
                  {day.items.map((item) => (
                    <li key={item.time} className="group pl-7 relative">
                      <span className="absolute -left-[9px] top-1.5 w-4 h-4 rounded-full bg-brand-500 ring-4 ring-white group-hover:scale-125 group-hover:bg-brand-600 transition-transform" />
                      <span className="inline-block px-3 py-0.5 rounded-full bg-brand-500 text-white text-sm font-semibold tracking-wide">
                        {item.time}
                      </span>
                      <h4 className="text-lg font-semibold text-slate-800 mt-1.5">{item.title}</h4>
                      <p className="text-slate-600">{item.desc}</p>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DRESSCODE */}
      <section id="dresscode" className="py-20 px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <SectionTitle eyebrow="Čo si obliecť" title="Dress code" />
          <div className="reveal grid md:grid-cols-2 gap-8 items-start">
            <div className="p-8 rounded-3xl bg-brand-500 text-white shadow-lg shadow-brand-500/25">
              <h3 className="font-serif text-3xl mb-3">Formálne, s nádychom modrej</h3>
              <p className="text-white/90 leading-relaxed">
                Prosíme Vás o slávnostné oblečenie v jemných, pastelových farbách —
                ideálne odtiene <strong className="text-white">svetlomodrej</strong>, púdrovej,
                béžovej či šedej. Chceme, aby fotky ladili s atmosférou dňa.
              </p>
            </div>
            <div className="p-8 rounded-3xl bg-brand-50 border-2 border-dashed border-brand-200">
              <h3 className="font-serif text-3xl text-brand-800 mb-3">Prosíme vyhnúť sa</h3>
              <ul className="space-y-2 text-slate-700">
                <li>✕ bielej a slonovinovej farbe (patrí neveste 😊)</li>
                <li>✕ výrazným neónovým odtieňom</li>
                <li>✕ športovému a plážovému oblečeniu</li>
              </ul>
            </div>
          </div>

          {/* Farebná paleta */}
          <div className="reveal mt-12">
            <p className="text-center uppercase tracking-widest text-sm text-brand-700 mb-5">
              Odporúčaná paleta
            </p>
            <div className="flex justify-center gap-4 flex-wrap">
              {[
                { c: "bg-brand-200", n: "Nebeská" },
                { c: "bg-brand-300", n: "Nezábudka" },
                { c: "bg-slate-200", n: "Perla" },
                { c: "bg-stone-200", n: "Piesočná" },
                { c: "bg-rose-100", n: "Púdrová" },
              ].map((sw) => (
                <div key={sw.n} className="group text-center">
                  <div
                    className={`${sw.c} w-16 h-16 md:w-20 md:h-20 rounded-full shadow-md ring-4 ring-white group-hover:-translate-y-1 group-hover:shadow-lg transition-all`}
                  />
                  <p className="text-xs text-slate-600 mt-2">{sw.n}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* UBYTOVANIE */}
      <section id="ubytovanie" className="py-20 px-6 bg-brand-100">
        <div className="max-w-5xl mx-auto">
          <SectionTitle eyebrow="Kde prespať" title="Ubytovanie" />
          <div className="reveal grid md:grid-cols-3 gap-6">
            {accommodation.map((a) => (
              <div
                key={a.name}
                className="relative overflow-hidden p-6 pt-8 rounded-3xl bg-white shadow-sm shadow-brand-500/10 hover:-translate-y-1 hover:shadow-lg transition-all"
              >
                <span className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-400 to-brand-500" />
                <h3 className="font-serif text-2xl text-brand-800 mb-2">{a.name}</h3>
                <p className="text-slate-700 mb-3">{a.note}</p>
                <p className="text-sm text-brand-600 italic">{a.detail}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-slate-700 mt-8">
            Odporúčame si ubytovanie rezervovať čo najskôr — kapacity sú obmedzené.
          </p>
        </div>
      </section>

      {/* DOPRAVA */}
      <section id="doprava" className="py-20 px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <SectionTitle eyebrow="Ako sa k nám dostanete" title="Doprava" />
          <div className="reveal max-w-2xl mx-auto text-center space-y-4 text-lg text-slate-700 leading-relaxed">
            <p>
              <span aria-hidden="true">🚗 </span>Do Villa Theresia Kunerad sa dá dostať iba autom.
            </p>
            <p>
              <span aria-hidden="true">🚕 </span>Od 20:00 do 4:00 bude zabezpečený taxikár, ktorý
              vás odvezie kamkoľvek do 30 km od Villa Theresia Kunerad.
            </p>
            <a
              href="https://www.google.com/maps/place/Villa+Theresia/@49.1039059,18.7123454,17z/data=!3m1!4b1!4m6!3m5!1s0x4714f72f411ee1b5:0xdb4ddf090fbf1dcc!8m2!3d49.1039059!4d18.7149203!16s%2Fg%2F11h6qmwd0_"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-4 px-7 py-3.5 rounded-full bg-brand-600 text-white text-sm font-semibold shadow-lg shadow-brand-600/30 hover:bg-brand-700 hover:-translate-y-0.5 hover:shadow-xl active:scale-95 transition-all"
            >
              📍 Otvoriť v Google Mapách
            </a>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative bg-brand-800 text-white pt-24 pb-14 px-6">
        <Wave className="text-white rotate-180 !top-0 !bottom-auto" />
        <div className="max-w-4xl mx-auto text-center">
          <p className="font-serif text-4xl md:text-5xl mb-3">Tešíme sa na Vás ❀</p>
          <p className="text-brand-200">Peťka &amp; Maťko · 27. 8. 2027</p>
        </div>
      </footer>
    </main>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="reveal text-center mb-12">
      <p className="uppercase tracking-[0.35em] text-xs text-brand-500 font-semibold mb-3">
        {eyebrow}
      </p>
      <h2 className="font-serif text-5xl md:text-6xl text-brand-900">{title}</h2>
      <div className="flex items-center justify-center gap-3 mt-4">
        <span className="h-0.5 w-12 rounded-full bg-gradient-to-r from-transparent to-brand-400" />
        <span className="text-brand-500 text-lg">✦</span>
        <span className="h-0.5 w-12 rounded-full bg-gradient-to-l from-transparent to-brand-400" />
      </div>
    </div>
  );
}

/** Vlnitý prechod medzi sekciami — farba cez `text-*` (fill = currentColor). */
function Wave({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1440 80"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`absolute bottom-0 left-0 w-full h-12 md:h-20 ${className}`}
    >
      <path
        fill="currentColor"
        d="M0,48 C240,88 480,8 720,32 C960,56 1200,80 1440,40 L1440,80 L0,80 Z"
      />
    </svg>
  );
}
