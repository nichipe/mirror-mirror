import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Accedi" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error, confirmed } = await searchParams;
  return (
    <>
      <LoginForm
        next={typeof next === "string" ? next : "/"}
        error={typeof error === "string" ? error : undefined}
        confirmed={confirmed === "1"}
      />
      <p className="mt-6 text-center text-sm text-muted">
        Non hai un account?{" "}
        <Link href="/signup" className="font-medium text-ink underline underline-offset-4">
          Registrati
        </Link>
      </p>
    </>
  );
}
