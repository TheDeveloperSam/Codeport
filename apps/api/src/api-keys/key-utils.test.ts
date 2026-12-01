import { describe, expect, it } from "vitest";
import { generateApiKey, hashApiKey } from "./key-utils";

describe("API key generation", () => {
  it("generates unique secrets and stores only a one-way digest", () => {
    const first = generateApiKey();
    const second = generateApiKey();

    expect(first.value).toMatch(/^cp_live_[A-Za-z0-9_-]+$/);
    expect(first.value).not.toBe(second.value);
    expect(first.hash).toBe(hashApiKey(first.value));
    expect(first.hash).not.toContain(first.value);
    expect(first.hash).toHaveLength(64);
  });
});
