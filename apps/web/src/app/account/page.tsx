import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const user = session?.user;
  if (!user) redirect("/auth/sign-in");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center px-6 py-12">
      <Link href="/" className="mb-8 text-sm text-zinc-600 hover:text-zinc-950">Codeport</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Your account</h1>
      <p className="mt-2 text-sm text-zinc-600">You’re signed in with Codeport’s Better Auth account.</p>
      <dl className="mt-8 divide-y divide-zinc-200 rounded-xl border border-zinc-200">
        <div className="grid gap-1 p-4 sm:grid-cols-[8rem_1fr]"><dt className="text-sm text-zinc-500">Name</dt><dd>{user.name || "—"}</dd></div>
        <div className="grid gap-1 p-4 sm:grid-cols-[8rem_1fr]"><dt className="text-sm text-zinc-500">Email</dt><dd>{user.email}</dd></div>
        <div className="grid gap-1 p-4 sm:grid-cols-[8rem_1fr]"><dt className="text-sm text-zinc-500">User ID</dt><dd className="break-all font-mono text-sm">{user.id}</dd></div>
      </dl>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/account/api-keys" className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white">Manage API keys</Link>
        <SignOutButton />
      </div>
    </main>
  );
}
