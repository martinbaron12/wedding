import ComingSoon from "@/app/components/ComingSoon";
import { canViewWedding } from "@/app/lib/auth";
import { getRsvpForm } from "@/app/lib/rsvp-form-server";
import { requireWedding } from "@/app/lib/wedding";

import ConfirmationFlow from "./ConfirmationFlow";

export default async function ConfirmationPage() {
  // Texty a polia formulára sú nastaviteľné v /editor/potvrdenie.
  const wedding = await requireWedding();
  if (!(await canViewWedding(wedding))) return <ComingSoon name={wedding.name} />;
  const form = await getRsvpForm(wedding.id);
  return <ConfirmationFlow form={form} />;
}
