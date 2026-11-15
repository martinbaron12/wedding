import type { ReactNode } from "react";

import type { GiftIconId, GiftItem } from "@/app/lib/page-blocks";

/**
 * Piktogramy pre prvok „Dary“ — jednoduché čiarové ikony (24×24),
 * farbu berú z `currentColor`, takže sedia k téme aj na tmavom bloku.
 */
const PATHS: Record<GiftIconId, ReactNode> = {
  envelope: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3.5 7l8.5 6 8.5-6" />
    </>
  ),
  "envelope-heart": (
    <>
      <path d="M21 11V7.5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h7" />
      <path d="M3.5 7l8.5 6 8.5-6" />
      <path d="M18 21s-3.5-2-3.5-4.4a1.8 1.8 0 0 1 3.5-.7 1.8 1.8 0 0 1 3.5.7C21.5 19 18 21 18 21z" />
    </>
  ),
  money: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.8" />
      <path d="M6 9.5v.01M18 14.5v.01" />
    </>
  ),
  coins: (
    <>
      <ellipse cx="9" cy="6.5" rx="5.5" ry="2.5" />
      <path d="M3.5 6.5v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4" />
      <path d="M3.5 10.5v4c0 1.4 2.5 2.5 5.5 2.5 1 0 1.9-.1 2.7-.3" />
      <ellipse cx="16" cy="14.5" rx="4.5" ry="2" />
      <path d="M11.5 14.5v3c0 1.1 2 2 4.5 2s4.5-.9 4.5-2v-3" />
    </>
  ),
  piggy: (
    <>
      <path d="M19 10.5c-.6-2.9-3.4-5-7-5-4.1 0-7.5 2.7-7.5 6.2 0 1.9 1 3.6 2.6 4.7V19h2.6v-1.6c.7.2 1.5.3 2.3.3s1.6-.1 2.3-.3V19h2.6v-2.6c.8-.6 1.4-1.3 1.8-2.1H21v-3.8h-2z" />
      <path d="M10 5.7V4.5h4v1.2" />
      <path d="M15.5 10v.01" />
      <path d="M4.5 11.5C3.4 11.5 2.5 10.6 2.5 9.5" />
    </>
  ),
  plane: (
    <>
      <path d="M21.5 3.5L10.5 13.5" />
      <path d="M21.5 3.5l-6.5 17-4.5-7-7.5-4z" />
    </>
  ),
  house: (
    <>
      <path d="M3 11l9-7.5 9 7.5" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M5 12v8.5h14V12M12 8v12.5" />
      <path d="M12 8C10.5 8 7.5 7.5 7.5 5.5c0-1.2 1-2 2.1-1.8C11.2 4 12 6.5 12 8zm0 0c1.5 0 4.5-.5 4.5-2.5 0-1.2-1-2-2.1-1.8C12.8 4 12 6.5 12 8z" />
    </>
  ),
  "no-gift": (
    <>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M5 12v8.5h14V12M12 8v12.5" />
      <path d="M12 8C10.5 8 7.5 7.5 7.5 5.5c0-1.2 1-2 2.1-1.8C11.2 4 12 6.5 12 8zm0 0c1.5 0 4.5-.5 4.5-2.5 0-1.2-1-2-2.1-1.8C12.8 4 12 6.5 12 8z" />
      <path d="M2.5 2.5l19 19" />
    </>
  ),
  pot: (
    <>
      <path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" />
      <path d="M2 10h2M20 10h2M9 10V8.5a3 3 0 0 1 6 0V10" />
      <path d="M2.5 2.5l19 19" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />,
  ring: (
    <>
      <circle cx="12" cy="15" r="6" />
      <path d="M9.5 5.5L12 3l2.5 2.5L12 9z" />
    </>
  ),
  box: (
    <>
      <path d="M3.5 9h17v11h-17z" />
      <path d="M2.5 5.5h19V9h-19z" />
      <path d="M9 13.5h6" />
      <path d="M10 3.5l2 2 2-2" />
    </>
  ),
  champagne: (
    <>
      <path d="M7 2.5h5l-.5 6.5a2 2 0 0 1-4 0z" />
      <path d="M9.5 11v8M7 20.5h5" />
      <path d="M15 4l1-1.5M17.5 6l1.5-.5M17 2.5v.01M20 3v.01" />
    </>
  ),
  smile: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 14.5c1 1.4 2.4 2 4 2s3-.6 4-2" />
      <path d="M9 9.5v.01M15 9.5v.01" />
    </>
  ),
};

export default function GiftIcon({ icon, className = "w-7 h-7" }: { icon: GiftIconId; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[icon]}
    </svg>
  );
}

/**
 * Piktogram položky „Dary“: vstavaný, alebo vlastný nahratý obrázok.
 * Vlastný so zafarbením sa vykreslí ako maska vyplnená `currentColor`
 * (tvar z priehľadnosti obrázka), bez zafarbenia ako obyčajný obrázok.
 */
export function GiftPictogram({ gift, className = "w-7 h-7" }: { gift: GiftItem; className?: string }) {
  if (!gift.iconUrl) return <GiftIcon icon={gift.icon} className={className} />;
  if (gift.tint === false) {
    // eslint-disable-next-line @next/next/no-img-element -- malá ikona z Blobu, next/image netreba
    return <img src={gift.iconUrl} alt="" className={`${className} object-contain`} />;
  }
  const mask = `url("${gift.iconUrl.replace(/"/g, "%22")}") center / contain no-repeat`;
  return (
    <span
      aria-hidden="true"
      className={`${className} inline-block bg-current`}
      style={{ mask, WebkitMask: mask }}
    />
  );
}
