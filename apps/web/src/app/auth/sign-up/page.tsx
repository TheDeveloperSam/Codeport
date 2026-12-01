"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

export default function SignUpPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();

    try {
      const result = await authClient.signUp.email({ email, password, name });
      if (result.error) {
        setError(result.error.message || "Unable to create your account.");
        return;
      }
      router.push("/account");
      router.refresh();
    } catch {
      setError("Unable to create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <Link href="/" className="mb-8 text-sm text-zinc-600 hover:text-zinc-950">Codeport</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-2 text-sm text-zinc-600">Create a Codeport account with email and password.</p>
      <form onSubmit={submit} className="mt-8 space-y-5">
        <label className="block text-sm font-medium">Name
          <input name="name" autoComplete="name" required className="mt-2 block w-full rounded-lg border border-zinc-300 px-3 py-2.5 font-normal" />
        </label>
        <label className="block text-sm font-medium">Email
          <input name="email" type="email" autoComplete="email" required className="mt-2 block w-full rounded-lg border border-zinc-300 px-3 py-2.5 font-normal" />
        </label>
        <label className="block text-sm font-medium">Password
          <input name="password" type="password" autoComplete="new-password" minLength={12} required className="mt-2 block w-full rounded-lg border border-zinc-300 px-3 py-2.5 font-normal" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-zinc-900 px-4 py-3 font-medium text-white disabled:opacity-60">
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="mt-6 text-sm text-zinc-600">Already registered? <Link className="font-medium text-zinc-950 underline" href="/auth/sign-in">Sign in</Link></p>
    </main>
  );
}
