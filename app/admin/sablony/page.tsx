import { requirePlatformAdminPage } from "@/app/lib/auth";
import { getTemplateCatalog } from "@/app/odpocet/lib/template-settings";

import TemplateAdmin from "./TemplateAdmin";

export const metadata = { title: "Šablóny · admin", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Admin platformy: ktoré šablóny odpočtov vidno, ich poradie a odznaky. */
export default async function TemplateAdminPage() {
  await requirePlatformAdminPage("/admin/sablony");
  return <TemplateAdmin initial={await getTemplateCatalog()} />;
}
