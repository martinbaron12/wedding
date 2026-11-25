import { requirePlatformAdminPage } from "@/app/lib/auth";
import { getTemplateCatalog } from "@/app/odpocet/lib/template-settings";

import TemplateAdmin from "./TemplateAdmin";

export const metadata = { title: "Admin · Odpočet", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Admin šablón pre /odpocet: viditeľnosť, poradie, odznaky, vlastné šablóny. */
export default async function CountdownAdminPage() {
  await requirePlatformAdminPage("/odpocet/admin");
  return <TemplateAdmin initial={await getTemplateCatalog()} primary="countdown" />;
}
