"use client";

import Link from "next/link";

export function VerifyEmailForm() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <Link href="/" className="mb-8 text-sm text-zinc-600 hover:text-zinc-950">Codeport</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Check your email</h1>
      <p className="mt-2 text-sm text-zinc-600">Email verification is not enabled for Codeport accounts yet.</p>
      <Link className="mt-6 text-sm font-medium underline" href="/auth/sign-in">Back to sign in</Link>
    </main>
  );
}
