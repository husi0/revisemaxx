import type { Metadata } from "next";
import { resetPassword } from "@/app/actions/auth";
import { ActionForm } from "@/components/form";
import { Solo } from "@/components/solo";
import { PASSWORD_HINT } from "@/lib/rules";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <Solo><div className="narrow">
      <h1>choose a new password</h1>
      <ActionForm action={resetPassword} submit="save password">
        <input type="hidden" name="token" value={token ?? ""} />
        <label htmlFor="password">new password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} aria-describedby="pwhint" />
        <p id="pwhint" className="mut small">Use {PASSWORD_HINT}.</p>
      </ActionForm>
    </div></Solo>
  );
}
