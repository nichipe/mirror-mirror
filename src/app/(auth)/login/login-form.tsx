"use client";

import { useActionState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { login, type FormState } from "../actions";

const ERRORS: Record<string, string> = {
  link: "Il link non è valido o è scaduto. Prova ad accedere.",
  profile: "Non è stato possibile caricare il tuo profilo. Riprova ad accedere tra poco.",
};

export function LoginForm({
  next,
  error,
  confirmed,
}: {
  next: string;
  error?: string;
  confirmed: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(login, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      {error && !state.error && ERRORS[error] && <Alert tone="error">{ERRORS[error]}</Alert>}
      {confirmed && !state.error && (
        <Alert tone="success">Email confermata! Ora puoi accedere.</Alert>
      )}
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="next" value={next} />
      <Field label="Username o email">
        <Input
          name="identifier"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          defaultValue={state.values?.identifier}
        />
      </Field>
      <Field label="Password">
        <PasswordInput name="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" disabled={pending} className="mt-2">
        {pending ? "Accesso in corso…" : "Accedi"}
      </Button>
    </form>
  );
}
