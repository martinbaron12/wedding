import { redirect } from "next/navigation";

/** Anglický alias: /countdown → /save-the-date v angličtine. */
export default function CountdownAlias() {
  redirect("/save-the-date?lang=en");
}
