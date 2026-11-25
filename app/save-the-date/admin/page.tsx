import { requirePlatformAdminPage } from "@/app/lib/auth";
import TemplateAdmin from "@/app/odpocet/admin/TemplateAdmin";
import { getTemplateCatalog } from "@/app/odpocet/lib/template-settings";

export const metadata = { title: "Admin · Save the Date", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Admin šablón pre /save-the-date (rovnaké nastavenia ako /odpocet/admin, predvolene filter Save the Date). */
export default async function SaveTheDateAdminPage() {
  await requirePlatformAdminPage("/save-the-date/admin");
  return <TemplateAdmin initial={await getTemplateCatalog()} primary="save-the-date" />;
}
