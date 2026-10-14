import { getRsvpForm } from "@/app/lib/rsvp-form-server";

import FormPreview from "./FormPreview";

export const dynamic = "force-dynamic";

/** Náhľad formulára v iframe editora (/editor/potvrdenie). */
export default async function FormPreviewPage() {
  return <FormPreview initialForm={await getRsvpForm()} />;
}
