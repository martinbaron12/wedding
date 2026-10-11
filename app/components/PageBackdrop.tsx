/**
 * Pozadie v štýle hero na hlavnej stránke — modrý prechod + pomaly sa
 * pohybujúce rozmazané škvrny. `fixed`, takže pokrýva aj dlhé stránky
 * pri scrollovaní; rodič musí mať `isolate`, aby -z-10 ostalo pod obsahom.
 */
export default function PageBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-gradient-to-br from-brand-200 via-brand-100 to-brand-50"
    >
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
  );
}
