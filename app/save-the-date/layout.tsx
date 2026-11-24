import "../odpocet/odpocet.css";
import { countdownFontVariables } from "../odpocet/fonts";

/** Rovnaké písma a animácie ozdôb ako /odpocet. */
export default function SaveTheDateLayout({ children }: LayoutProps<"/save-the-date">) {
  return <div className={`${countdownFontVariables} flex-1 flex flex-col`}>{children}</div>;
}
