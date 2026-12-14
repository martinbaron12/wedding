"use client";

import "leaflet/dist/leaflet.css";

import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";

/**
 * Mapy osobného pozývania — OpenStreetMap cez Leaflet (zadarmo, bez kľúča).
 * Leaflet siaha na `window`, preto sa načíta až v prehliadači.
 */

const SLOVAKIA: [number, number] = [48.7, 19.6];
const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function useLeaflet(container: React.RefObject<HTMLDivElement | null>, onReady?: (map: Leaflet.Map, L: typeof Leaflet) => void) {
  const [state, setState] = useState<{ map: Leaflet.Map; L: typeof Leaflet } | null>(null);
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  });
  useEffect(() => {
    let map: Leaflet.Map | null = null;
    let cancelled = false;
    import("leaflet").then((mod) => {
      const L = mod.default;
      if (cancelled || !container.current) return;
      map = L.map(container.current, { zoomControl: true, scrollWheelZoom: true }).setView(SLOVAKIA, 7);
      L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
      ready.current?.(map, L);
      setState({ map, L });
      // Mapa v meniacom sa rozložení (mobil / desktop, modal) — prepočítať rozmery.
      observer = new ResizeObserver(() => map?.invalidateSize());
      observer.observe(container.current);
    });
    let observer: ResizeObserver | null = null;
    return () => {
      cancelled = true;
      observer?.disconnect();
      map?.remove();
    };
  }, [container]);
  return state;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function pinHtml(label: string, color: string, done: boolean, selected: boolean): string {
  const size = selected ? 38 : 30;
  return `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${done ? "#059669" : color};color:#fff;display:flex;align-items:center;justify-content:center;font:600 ${selected ? 15 : 13}px/1 system-ui,sans-serif;border:3px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,.35)${selected ? ",0 0 0 4px " + color + "55" : ""}">${done ? "✓" : esc(label)}</div>`;
}

export type MapPoint = {
  id: number;
  lat: number;
  lng: number;
  /** Číslo zastávky v rámci dňa ("" = nenaplánovaná). */
  label: string;
  color: string;
  done: boolean;
  title: string;
  sub: string;
};

export type MapRoute = { key: string; color: string; coords: [number, number][] };

/** Prehľadová mapa: očíslované zastávky a trasy dní. */
export function VisitMap({
  points,
  routes,
  selectedId,
  onSelect,
  className,
}: {
  points: MapPoint[];
  routes: MapRoute[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const leaflet = useLeaflet(ref);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const markers = useRef(new Map<number, Leaflet.Marker>());
  const fitKey = useRef("");
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  });

  useEffect(() => {
    if (!leaflet) return;
    const { map, L } = leaflet;
    layer.current?.remove();
    const group = L.layerGroup().addTo(map);
    layer.current = group;
    markers.current.clear();

    for (const r of routes) {
      if (r.coords.length < 2) continue;
      L.polyline(r.coords, { color: r.color, weight: 4, opacity: 0.75, dashArray: "8 8" }).addTo(group);
    }
    for (const p of points) {
      const selected = p.id === selectedId;
      const size = selected ? 38 : 30;
      const marker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({ html: pinHtml(p.label || "•", p.color, p.done, selected), className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
        zIndexOffset: selected ? 1000 : 0,
        title: p.title,
      })
        .bindPopup(`<strong>${esc(p.title)}</strong>${p.sub ? `<br><span style="color:#64748b">${esc(p.sub)}</span>` : ""}`)
        .on("click", () => select.current(p.id))
        .addTo(group);
      markers.current.set(p.id, marker);
    }

    // Výrez mapy prispôsobíme, iba keď sa zmení množina bodov (nie pri výbere).
    const key = points.map((p) => `${p.id}:${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join("|");
    if (key !== fitKey.current) {
      fitKey.current = key;
      if (points.length === 1) map.setView([points[0].lat, points[0].lng], 13);
      else if (points.length > 1) map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])), { padding: [40, 40], maxZoom: 14 });
    }
  }, [leaflet, points, routes, selectedId]);

  useEffect(() => {
    if (!leaflet || selectedId === null) return;
    const m = markers.current.get(selectedId);
    if (!m) return;
    leaflet.map.panTo(m.getLatLng(), { animate: true });
    m.openPopup();
  }, [leaflet, selectedId]);

  return <div ref={ref} className={className} role="region" aria-label="Mapa návštev" />;
}

/** Výber polohy v detaile pozvánky: klik na mapu alebo potiahnutie špendlíka. */
export function PickMap({
  value,
  onPick,
  className,
}: {
  value: { lat: number; lng: number } | null;
  onPick: (lat: number, lng: number) => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });
  const leaflet = useLeaflet(ref, (map) => {
    map.on("click", (e: Leaflet.LeafletMouseEvent) => pick.current(e.latlng.lat, e.latlng.lng));
  });
  const marker = useRef<Leaflet.Marker | null>(null);

  useEffect(() => {
    if (!leaflet) return;
    const { map, L } = leaflet;
    if (!value) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (!marker.current) {
      marker.current = L.marker([value.lat, value.lng], {
        draggable: true,
        icon: L.divIcon({ html: pinHtml("📍", "#e11d48", false, true), className: "", iconSize: [38, 38], iconAnchor: [19, 19] }),
      })
        .on("dragend", () => {
          const p = marker.current!.getLatLng();
          pick.current(p.lat, p.lng);
        })
        .addTo(map);
      map.setView([value.lat, value.lng], Math.max(map.getZoom(), 15));
    } else {
      const cur = marker.current.getLatLng();
      if (Math.abs(cur.lat - value.lat) > 1e-7 || Math.abs(cur.lng - value.lng) > 1e-7) {
        marker.current.setLatLng([value.lat, value.lng]);
        map.setView([value.lat, value.lng], Math.max(map.getZoom(), 15));
      }
    }
  }, [leaflet, value]);

  return <div ref={ref} className={className} role="region" aria-label="Poloha na mape — klikni pre výber" />;
}
