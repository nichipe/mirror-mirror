"use client";

import { useActionState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { PASSWORD_MIN } from "@/lib/validation";
import { signup, type FormState } from "../actions";

export function SignupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signup, {});
  const fe = state.fieldErrors ?? {};

  if (state.success) return <Alert tone="success">{state.success}</Alert>;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <Field label="Username" error={fe.username} hint="Lettere minuscole, numeri, punto o underscore.">
        <Input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={3}
          maxLength={30}
          required
          defaultValue={state.values?.username}
        />
      </Field>
      <Field label="Email" error={fe.email}>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.values?.email}
        />
      </Field>
      <Field label="Password" error={fe.password} hint={`Almeno ${PASSWORD_MIN} caratteri.`}>
        <PasswordInput name="password" autoComplete="new-password" minLength={PASSWORD_MIN} required />
      </Field>
      <Field label="Conferma password" error={fe.confirm}>
        <PasswordInput name="confirm" autoComplete="new-password" required />
      </Field>
      <Button type="submit" disabled={pending} className="mt-2">
        {pending ? "Registrazione…" : "Crea account"}
      </Button>
    </form>
  );
}
