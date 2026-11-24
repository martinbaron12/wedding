import "./odpocet.css";
import { countdownFontVariables } from "./fonts";

/** Sekcia bezplatných odpočtov — vlastné písma a animácie ozdôb. */
export default function CountdownLayout({ children }: LayoutProps<"/odpocet">) {
  return <div className={`${countdownFontVariables} flex-1 flex flex-col`}>{children}</div>;
}
