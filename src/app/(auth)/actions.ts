"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeUsername, safeNext, validateSignup } from "@/lib/validation";

export type FormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string | undefined>;
  values?: Record<string, string>;
};

const INVALID_CREDENTIALS = "Username/email o password non corretti.";

async function emailFromUsername(username: string) {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", username.replace(/[\%_]/g, "\$&"))
    .maybeSingle();
  if (!profile) return null;
  const { data } = await admin.auth.admin.getUserById(profile.id);
  return data.user?.email ?? null;
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));
  const values = { identifier };

  if (!identifier || !password) {
    return { error: "Compila tutti i campi.", values };
  }

  const email = identifier.includes("@")
    ? identifier.toLowerCase()
    : await emailFromUsername(normalizeUsername(identifier));

  if (!email) return { error: INVALID_CREDENTIALS, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Devi prima confermare l'email: controlla la tua casella di posta.", values };
    }
    return { error: INVALID_CREDENTIALS, values };
  }

  redirect(next);
}

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = {
    username: normalizeUsername(String(formData.get("username") ?? "")),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  };
  const values = { username: input.username, email: input.email };

  const fieldErrors = validateSignup(input);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const admin = createAdminClient();
  const { data: taken } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", input.username.replace(/[\%_]/g, "\$&"))
    .maybeSingle();
  if (taken) return { fieldErrors: { username: "Username già in uso." }, values };

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { username: input.username },
      emailRedirectTo: `${siteUrl}/auth/confirm?next=/`,
    },
  });

  if (error) {
    if (error.code === "weak_password") {
      return { fieldErrors: { password: "Password troppo debole." }, values };
    }
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      return { fieldErrors: { email: "Email già registrata." }, values };
    }
    return { error: "Registrazione non riuscita. Riprova.", values };
  }

  // Conferma email disattivata su Supabase → sessione già attiva
  if (data.session) redirect("/");

  return {
    success: `Ti abbiamo inviato un'email a ${input.email}. Apri il link per attivare l'account, poi accedi.`,
  };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
