"use client";

import { useSyncExternalStore } from "react";

/**
 * Vráti `true` po hydratácii na klientovi, `false` počas SSR renderu.
 *
 * Nahrádza starý pattern:
 *   const [mounted, setMounted] = useState(false);
 *   useEffect(() => setMounted(true), []);
 *
 * ktorý ESLint pravidlo `react-hooks/set-state-in-effect` označuje ako
 * anti-pattern (setState v effect-e spôsobuje kaskádové rendery).
 *
 * `useSyncExternalStore` je React-native spôsob rozlíšenia server vs
 * client renderu — server použije `getServerSnapshot` (false), client
 * po hydratácii `getSnapshot` (true), bez extra setState kola.
 *
 * Viď https://react.dev/reference/react/useSyncExternalStore#subscribing-to-a-browser-api
 *
 * Používa sa v modaloch, ktoré cez `createPortal` potrebujú `document.body`
 * — počas SSR by prístup k nemu spadol, preto na serveri modal vôbec
 * nerendrujeme (vraciame `null`).
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}

// Konštanty mimo funkcie, aby sa referencia neregenerovala pri každom
// renderi (useSyncExternalStore inak zbytočne re-subscribe-uje).
const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;
