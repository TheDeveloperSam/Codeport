import { describe, expect, it } from "vitest";
import { isPublicAddress, validatePublicSourceUrl } from "../src/url-safety";

describe("source URL security", () => {
  it("rejects local, private, and reserved IP targets", async () => {
    for (const url of [
      "http://127.0.0.1/",
      "http://10.0.0.4/",
      "http://169.254.169.254/latest/meta-data/",
      "http://[::1]/",
      "http://[fd00::1]/",
      "http://service.local/",
    ]) {
      await expect(validatePublicSourceUrl(url)).rejects.toThrow();
    }
  });

  it("rejects credentials and non-web ports", async () => {
    await expect(validatePublicSourceUrl("https://user:pass@example.com")).rejects.toThrow(/credentials/);
    await expect(validatePublicSourceUrl("https://example.com:8443")).rejects.toThrow(/ports/);
  });

  it("rejects a public hostname if DNS returns even one non-public address", async () => {
    await expect(validatePublicSourceUrl("https://example.com", async () => [
      { address: "93.184.216.34", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ])).rejects.toThrow(/resolves to a private/);
  });

  it("accepts public targets only when all resolved addresses are public", async () => {
    const url = await validatePublicSourceUrl("https://example.com/path", async () => [
      { address: "93.184.216.34", family: 4 },
      { address: "2606:2800:220:1:248:1893:25c8:1946", family: 6 },
    ]);
    expect(url.hostname).toBe("example.com");
    expect(isPublicAddress("8.8.8.8")).toBe(true);
    expect(isPublicAddress("192.168.1.1")).toBe(false);
  });
});
