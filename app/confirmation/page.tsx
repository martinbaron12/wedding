import { getRsvpForm } from "@/app/lib/rsvp-form-server";

import ConfirmationFlow from "./ConfirmationFlow";

export default async function ConfirmationPage() {
  // Texty a polia formulára sú nastaviteľné v /editor/potvrdenie.
  const form = await getRsvpForm();
  return <ConfirmationFlow form={form} />;
}
