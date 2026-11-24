import { redirect } from "next/navigation";

/** Anglický alias: /countdown → /odpocet v angličtine. */
export default function CountdownAlias() {
  redirect("/odpocet?lang=en");
}
