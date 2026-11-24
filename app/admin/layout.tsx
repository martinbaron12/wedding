import "../odpocet/odpocet.css";
import { countdownFontVariables } from "../odpocet/fonts";

/** Admin platformy — písma odpočtov kvôli náhľadom šablón. */
export default function PlatformAdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className={`${countdownFontVariables} flex-1 flex flex-col`}>{children}</div>;
}
