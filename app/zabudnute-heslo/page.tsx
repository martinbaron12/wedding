import AuthShell from "@/app/components/AuthShell";
import { requirePlatformHost } from "@/app/lib/wedding";

import ForgotPasswordForm from "./ForgotPasswordForm";

export const metadata = {
  title: "Zabudnuté heslo",
};

export default async function ForgotPasswordPage() {
  await requirePlatformHost();
  return (
    <AuthShell
      title="Zabudnuté heslo"
      intro="Zadaj e-mail svojho účtu, pošleme ti odkaz na nastavenie nového hesla."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
