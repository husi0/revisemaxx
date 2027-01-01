"use client";
import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState } from "react";
import type { FormState } from "@/app/actions/auth";

// Wraps a server action form and shows its error or success message. What you typed stays in the boxes after an error.
export function ActionForm({
  action,
  submit,
  children,
  className = "card stack",
  danger,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  submit: string;
  children: React.ReactNode;
  className?: string;
  danger?: boolean;
}) {
  const [state, run, pending] = useActionState(async (s: FormState, f: FormData): Promise<FormState> => {
    try {
      return await action(s, f);
    } catch (e) {
      unstable_rethrow(e); // redirects travel as errors
      return { error: "That didn't go through. Check your connection and try again." };
    }
  }, undefined);
  return (
    <form
      action={run}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
      className={className}
    >
      {children}
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      {state?.ok && <p className="ok" role="status">{state.ok}</p>}
      <button className={`btn ${danger ? "danger" : "accent"}`} disabled={pending}>{pending ? "one moment" : submit}</button>
    </form>
  );
}
