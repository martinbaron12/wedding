/**
 * Osobné pozývanie (/invitations/navstevy) — spôsob doručenia pozvánky,
 * harmonogram návštev po dňoch a trasa na mape. Bez serverových importov,
 * používa sa aj v klientskych komponentoch.
 */

export type DeliveryKey = "" | "personal" | "phone" | "post" | "online";

export const DELIVERY_METHODS: { key: DeliveryKey; label: string; emoji: string }[] = [
  { key: "personal", label: "Osobne", emoji: "🚗" },
  { key: "phone", label: "Telefonicky", emoji: "📞" },
  { key: "post", label: "Poštou", emoji: "✉️" },
  { key: "online", label: "Online", emoji: "💬" },
  { key: "", label: "Nerozhodnuté", emoji: "❔" },
];

export function isDelivery(v: unknown): v is DeliveryKey {
  return typeof v === "string" && DELIVERY_METHODS.some((d) => d.key === v);
}

export function deliveryOf(key: string) {
  return DELIVERY_METHODS.find((d) => d.key === key) ?? DELIVERY_METHODS[DELIVERY_METHODS.length - 1];
}

/** Spôsoby doručenia okrem osobného (bez harmonogramu a mapy). */
export const OTHER_DELIVERY = DELIVERY_METHODS.filter((d) => d.key && d.key !== "personal");

export function isTime(v: unknown): v is string {
  return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

/** Farby dní na mape (trasa a čísla zastávok) — poradie podľa dátumu. */
export const DAY_COLORS = ["#e11d48", "#2563eb", "#059669", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#65a30d"];

export type VisitStop = {
  id: number;
  visitDate: string | null;
  visitTime: string;
  lat: number | null;
  lng: number | null;
  address: string;
  city: string;
};

/** Poradie v rámci dňa: podľa času, bez času na koniec. */
export function compareStops(a: VisitStop, b: VisitStop): number {
  const ta = a.visitTime || "99:99";
  const tb = b.visitTime || "99:99";
  return ta.localeCompare(tb) || a.id - b.id;
}

const DAY_FMT = new Intl.DateTimeFormat("sk-SK", { weekday: "long", day: "numeric", month: "numeric", timeZone: "UTC" });
const DAY_SHORT = new Intl.DateTimeFormat("sk-SK", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" });

export function formatDay(iso: string, short = false): string {
  const s = (short ? DAY_SHORT : DAY_FMT).format(new Date(`${iso}T00:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fullAddress(s: Pick<VisitStop, "address" | "city">): string {
  return [s.address.trim(), s.city.trim()].filter(Boolean).join(", ");
}

/** Cieľ pre navigáciu — súradnice, inak text adresy. */
function place(s: VisitStop): string | null {
  if (s.lat !== null && s.lng !== null) return `${s.lat.toFixed(6)},${s.lng.toFixed(6)}`;
  const a = fullAddress(s);
  return a || null;
}

/** Navigácia k jednej zastávke (Google Maps, funguje aj v aplikácii na mobile). */
export function navigateUrl(s: VisitStop): string | null {
  const p = place(s);
  return p ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p)}` : null;
}

/**
 * Trasa dňa v Google Maps — z aktuálnej polohy cez zastávky v poradí.
 * Google berie najviac 9 medzizastávok, dlhšiu trasu rozdelíme.
 */
export function routeUrls(stops: VisitStop[]): string[] {
  const places = stops.map(place).filter((p): p is string => Boolean(p));
  const urls: string[] = [];
  for (let i = 0; i < places.length; i += 10) {
    const chunk = places.slice(i, i + 10);
    const destination = chunk[chunk.length - 1];
    const waypoints = chunk.slice(0, -1);
    const params = new URLSearchParams({ api: "1", destination, travelmode: "driving" });
    if (waypoints.length) params.set("waypoints", waypoints.join("|"));
    urls.push(`https://www.google.com/maps/dir/?${params.toString()}`);
  }
  return urls;
}

/** Vzdušná vzdialenosť v km (na odhad dĺžky trasy). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
