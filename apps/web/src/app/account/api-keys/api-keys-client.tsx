"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";

type ApiKey = {
  id: string;
  name: string;
  prefix: string;
  permissions: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

type CreateKeyResponse = { key: ApiKey; secret: string };
const apiBaseUrl = process.env.NEXT_PUBLIC_CODEPORT_API_URL;

async function authorizedFetch(path: string, init?: RequestInit) {
  if (!apiBaseUrl) throw new Error("The Codeport API URL is not configured for this app.");
  return fetch(`${apiBaseUrl.replace(/\/$/, "")}${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    credentials: "include",
  });
}

export function ApiKeysClient() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const refreshKeys = useCallback(async () => {
    const response = await authorizedFetch("/v1/api-keys");
    if (!response.ok) throw new Error(`Could not load API keys (HTTP ${response.status}).`);
    const result = (await response.json()) as { keys: ApiKey[] };
    setKeys(result.keys);
  }, []);

  useEffect(() => {
    refreshKeys().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not load API keys."))
      .finally(() => setLoading(false));
  }, [refreshKeys]);

  async function createKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSecret("");
    setBusy(true);
    try {
      const response = await authorizedFetch("/v1/api-keys", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error(`Could not create this API key (HTTP ${response.status}).`);
      const result = (await response.json()) as CreateKeyResponse;
      setSecret(result.secret);
      setName("");
      await refreshKeys();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create this API key.");
    } finally {
      setBusy(false);
    }
  }

  async function revokeKey(id: string) {
    setError("");
    setBusy(true);
    try {
      const response = await authorizedFetch(`/v1/api-keys/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`Could not revoke this API key (HTTP ${response.status}).`);
      setSecret("");
      await refreshKeys();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not revoke this API key.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-6 py-16">
      <Link href="/account" className="text-sm text-zinc-600 underline">Back to account</Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">API keys</h1>
      <p className="mt-2 text-sm text-zinc-600">Create credentials for the Codeport API. A new secret is shown only once.</p>

      <form onSubmit={createKey} className="mt-8 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="key-name">Key name</label>
        <input id="key-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} placeholder="Key name, such as Local development" className="min-h-11 flex-1 rounded-lg border border-zinc-300 px-3" />
        <button disabled={busy} className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-60">Create API key</button>
      </form>

      {error && <p role="alert" className="mt-5 text-sm text-red-700">{error}</p>}
      {secret && <section aria-live="polite" className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4">
        <h2 className="font-semibold">Copy this key now</h2>
        <p className="mt-1 text-sm text-zinc-700">Codeport will not show the full secret again.</p>
        <code className="mt-3 block overflow-x-auto rounded bg-white p-3 text-sm">{secret}</code>
        <button className="mt-3 text-sm font-medium underline" onClick={() => navigator.clipboard.writeText(secret)}>Copy key</button>
      </section>}

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Active keys</h2>
        {loading ? <p className="mt-4 text-sm text-zinc-600">Loading keys…</p> : keys.length === 0 ? <p className="mt-4 text-sm text-zinc-600">No API keys yet.</p> : (
          <ul className="mt-4 divide-y divide-zinc-200 rounded-xl border border-zinc-200">
            {keys.map((key) => <li key={key.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{key.name}</p>
                <p className="mt-1 font-mono text-sm text-zinc-600">{key.prefix}…</p>
              </div>
              <button disabled={busy} onClick={() => revokeKey(key.id)} className="self-start rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50 disabled:opacity-60">Revoke</button>
            </li>)}
          </ul>
        )}
      </section>
    </main>
  );
}
