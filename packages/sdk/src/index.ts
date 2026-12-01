export * from "./generated";
export { createClient } from "./generated/client";
import { createClient } from "./generated/client";

export type CodeportClientOptions = {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
};

export function createCodeportClient(options: CodeportClientOptions = {}) {
  return createClient({
    baseUrl: options.baseUrl ?? "http://localhost:4000",
    fetch: options.fetch,
    headers: options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : undefined,
  });
}
