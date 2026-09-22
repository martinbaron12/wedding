import Link from "next/link";

export default function Home() {
  const sections = [
    { id: "info", label: "Info" },
    { id: "harmonogram", label: "Harmonogram" },
    { id: "dresscode", label: "Dress code" },
    { id: "ubytovanie", label: "Ubytovanie" },
    { id: "doprava", label: "Doprava" },
  ];

  const schedule = [
    { time: "13:00", title: "Príchod hostí", desc: "Privítanie pri kostole s malým občerstvením." },
    { time: "14:00", title: "Svadobný obrad", desc: "Kostol sv. Kataríny, Dechtice." },
    { time: "15:30", title: "Gratulácie & foto", desc: "Spoločné fotenie pred kostolom." },
    { time: "16:30", title: "Príchod do sály", desc: "Penzión Modrý Kameň — welcome drink." },
    { time: "17:30", title: "Slávnostná večera", desc: "Prvý chod a prípitok mladomanželov." },
    { time: "20:00", title: "Prvý tanec", desc: "Otvorenie tanečného parketu." },
    { time: "22:00", title: "Krájanie torty", desc: "Sladká chvíľka a druhá večera." },
    { time: "00:00", title: "Polnočná zábava", desc: "Prekvapenia, hry a tanec do rána." },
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
      {/* NAV */}
      <nav className="sticky top-0 z-30 backdrop-blur-md bg-sky-50/70 border-b border-sky-100">
        <div className="max-w-5xl mx-auto flex items-center justify-between px-6 py-4">
          <a href="#top" className="font-serif text-xl tracking-wide text-sky-900">
            M &amp; P
          </a>
          <ul className="hidden md:flex items-center gap-8 text-sm uppercase tracking-widest text-sky-800">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="hover:text-sky-500 transition-colors">
                  {s.label}
                </a>
              </li>
            ))}
            <li>
              <Link
                href="/guests"
                className="px-3 py-1.5 rounded-full border border-sky-300 text-sky-700 hover:bg-sky-100 transition-colors"
              >
                Hostia
              </Link>
            </li>
          </ul>
        </div>
      </nav>

      {/* HERO */}
      <section
        id="top"
        className="relative overflow-hidden bg-gradient-to-b from-sky-100 via-sky-50 to-white"
      >
        <div className="absolute inset-0 pointer-events-none opacity-40">
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-sky-200 blur-3xl" />
          <div className="absolute top-40 -right-24 w-96 h-96 rounded-full bg-sky-300 blur-3xl" />
        </div>

        <div className="relative max-w-4xl mx-auto text-center px-6 py-28 md:py-40">
          <p className="uppercase tracking-[0.4em] text-sky-600 text-xs md:text-sm mb-6">
            S láskou Vás pozývame
          </p>
          <h1 className="font-serif text-6xl md:text-8xl text-sky-900 leading-tight">
            Maťko <span className="italic text-sky-500">&amp;</span> Peťka
          </h1>
          <div className="flex items-center justify-center gap-6 my-10 text-sky-700">
            <span className="h-px w-16 bg-sky-300" />
            <span className="font-serif text-2xl md:text-3xl">12. septembra 2026</span>
            <span className="h-px w-16 bg-sky-300" />
          </div>
          <p className="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto">
            Budeme radi, ak náš veľký deň strávite s nami. Nižšie nájdete všetky
            praktické informácie, aby ste si svadbu užili bez starostí.
          </p>
        </div>
      </section>

      {/* MAIN INFO */}
      <section id="info" className="py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <SectionTitle eyebrow="Hlavné informácie" title="Kde a kedy" />
          <div className="grid md:grid-cols-3 gap-6">
            <InfoCard
              icon="📅"
              title="Dátum"
              lines={["Sobota", "12. septembra 2026", "od 13:00"]}
            />
            <InfoCard
              icon="⛪"
              title="Obrad"
              lines={["Kostol sv. Kataríny", "Hlavná 12, Dechtice", "začiatok o 14:00"]}
            />
            <InfoCard
              icon="🥂"
              title="Hostina"
              lines={["Penzión Modrý Kameň", "Lipová 45, Dechtice", "od 16:30"]}
            />
          </div>

          <div className="mt-10 p-8 rounded-2xl bg-white border border-sky-100 shadow-sm">
            <p className="text-slate-700 leading-relaxed text-center max-w-3xl mx-auto">
              Prosíme Vás, aby ste svoju účasť potvrdili <strong>najneskôr do 15. júla 2026</strong>.
              Ak máte akékoľvek otázky, neváhajte nás kontaktovať — sme tu pre Vás.
            </p>
          </div>
        </div>
      </section>

      {/* HARMONOGRAM */}
      <section id="harmonogram" className="py-20 px-6 bg-white">
        <div className="max-w-4xl mx-auto">
          <SectionTitle eyebrow="Program dňa" title="Harmonogram" />
          <ol className="relative border-l-2 border-sky-200 ml-4 space-y-8">
            {schedule.map((item) => (
              <li key={item.time} className="pl-8 relative">
                <span className="absolute -left-[11px] top-1 w-5 h-5 rounded-full bg-sky-400 border-4 border-white shadow" />
                <div className="font-serif text-2xl text-sky-700">{item.time}</div>
                <h3 className="text-lg font-semibold text-slate-800 mt-1">
                  {item.title}
                </h3>
                <p className="text-slate-600 mt-1">{item.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* DRESSCODE */}
      <section id="dresscode" className="py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <SectionTitle eyebrow="Čo si obliecť" title="Dress code" />
          <div className="grid md:grid-cols-2 gap-8 items-start">
            <div className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm">
              <h3 className="font-serif text-2xl text-sky-800 mb-3">Formálne, s nádychom modrej</h3>
              <p className="text-slate-700 leading-relaxed">
                Prosíme Vás o slávnostné oblečenie v jemných, pastelových farbách —
                ideálne odtiene <strong>svetlomodrej</strong>, púdrovej, béžovej či šedej.
                Chceme, aby fotky ladili s atmosférou dňa.
              </p>
            </div>
            <div className="p-8 rounded-2xl bg-sky-100/60 border border-sky-200">
              <h3 className="font-serif text-2xl text-sky-800 mb-3">Prosíme vyhnúť sa</h3>
              <ul className="space-y-2 text-slate-700">
                <li>• bielej a slonovinovej farbe (patrí neveste 😊)</li>
                <li>• výrazným neónovým odtieňom</li>
                <li>• športovému a plážovému oblečeniu</li>
              </ul>
            </div>
          </div>

          {/* Farebná paleta */}
          <div className="mt-10">
            <p className="text-center uppercase tracking-widest text-sm text-sky-700 mb-4">
              Odporúčaná paleta
            </p>
            <div className="flex justify-center gap-3 flex-wrap">
              {[
                { c: "bg-sky-200", n: "Nebeská" },
                { c: "bg-sky-300", n: "Nezábudka" },
                { c: "bg-slate-200", n: "Perla" },
                { c: "bg-stone-200", n: "Piesočná" },
                { c: "bg-rose-100", n: "Púdrová" },
              ].map((sw) => (
                <div key={sw.n} className="text-center">
                  <div className={`${sw.c} w-16 h-16 rounded-full shadow-inner border border-white`} />
                  <p className="text-xs text-slate-600 mt-2">{sw.n}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* UBYTOVANIE */}
      <section id="ubytovanie" className="py-20 px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <SectionTitle eyebrow="Kde prespať" title="Ubytovanie" />
          <div className="grid md:grid-cols-3 gap-6">
            {accommodation.map((a) => (
              <div
                key={a.name}
                className="p-6 rounded-2xl bg-sky-50 border border-sky-100 hover:shadow-md transition-shadow"
              >
                <h3 className="font-serif text-2xl text-sky-800 mb-2">{a.name}</h3>
                <p className="text-slate-700 mb-3">{a.note}</p>
                <p className="text-sm text-slate-500 italic">{a.detail}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-slate-600 mt-8">
            Odporúčame si ubytovanie rezervovať čo najskôr — kapacity sú obmedzené.
          </p>
        </div>
      </section>

      {/* DOPRAVA */}
      <section id="doprava" className="py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <SectionTitle eyebrow="Ako sa k nám dostanete" title="Doprava" />
          <div className="grid md:grid-cols-2 gap-6">
            <div className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm">
              <h3 className="font-serif text-2xl text-sky-800 mb-3">🚗 Autom</h3>
              <p className="text-slate-700 leading-relaxed">
                Parkovanie je zabezpečené priamo pri kostole aj pri penzióne — zdarma.
                Z Bratislavy sa k nám dostanete cca za 55 minút po diaľnici D1.
              </p>
            </div>
            <div className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm">
              <h3 className="font-serif text-2xl text-sky-800 mb-3">🚌 Svadobný autobus</h3>
              <p className="text-slate-700 leading-relaxed">
                Pre hostí bez auta zabezpečujeme <strong>svadobný autobus</strong> z Trnavy
                (zastávka AS, nástupište 5) o 12:30 a späť po skončení hostiny.
              </p>
            </div>
            <div className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm">
              <h3 className="font-serif text-2xl text-sky-800 mb-3">🚆 Vlakom</h3>
              <p className="text-slate-700 leading-relaxed">
                Najbližšia železničná stanica je Trnava. Odtiaľ Vás vieme vyzdvihnúť
                po dohode alebo môžete využiť svadobný autobus.
              </p>
            </div>
            <div className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm">
              <h3 className="font-serif text-2xl text-sky-800 mb-3">🚕 Taxi po polnoci</h3>
              <p className="text-slate-700 leading-relaxed">
                Kontakt na miestne taxi:{" "}
                <a href="tel:+421900123456" className="text-sky-600 underline">
                  +421 900 123 456
                </a>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-sky-100 py-12 px-6 border-t border-sky-200">
        <div className="max-w-4xl mx-auto text-center">
          <p className="font-serif text-3xl text-sky-800 mb-2">Tešíme sa na Vás ❀</p>
          <p className="text-slate-600">Martin &amp; Nevesta · 12. 9. 2026</p>
          <p className="text-xs text-slate-500 mt-6">
            V prípade otázok:{" "}
            <a href="mailto:svadba@example.sk" className="underline">
              svadba@example.sk
            </a>
          </p>
          <p className="text-[11px] text-slate-400 mt-4">
            <Link href="/guests" className="hover:text-sky-600 underline">
              Zoznam hostí (admin)
            </Link>
          </p>
        </div>
      </footer>
    </main>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="text-center mb-12">
      <p className="uppercase tracking-[0.35em] text-xs text-sky-600 mb-3">
        {eyebrow}
      </p>
      <h2 className="font-serif text-4xl md:text-5xl text-sky-900">{title}</h2>
      <div className="flex items-center justify-center gap-3 mt-4">
        <span className="h-px w-10 bg-sky-300" />
        <span className="text-sky-400">✦</span>
        <span className="h-px w-10 bg-sky-300" />
      </div>
    </div>
  );
}

function InfoCard({
  icon,
  title,
  lines,
}: {
  icon: string;
  title: string;
  lines: string[];
}) {
  return (
    <div className="p-8 rounded-2xl bg-white border border-sky-100 shadow-sm text-center hover:shadow-md transition-shadow">
      <div className="text-4xl mb-3">{icon}</div>
      <h3 className="font-serif text-2xl text-sky-800 mb-3">{title}</h3>
      <div className="space-y-1 text-slate-600">
        {lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </div>
    </div>
  );
}
