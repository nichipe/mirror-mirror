import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Registrati" };

export default function SignupPage() {
  return (
    <>
      <SignupForm />
      <p className="mt-6 text-center text-sm text-muted">
        Hai già un account?{" "}
        <Link href="/login" className="font-medium text-ink underline underline-offset-4">
          Accedi
        </Link>
      </p>
    </>
  );
}
