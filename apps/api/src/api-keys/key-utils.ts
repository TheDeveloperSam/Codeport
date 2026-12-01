import { createHash, randomBytes, randomUUID } from "node:crypto";

export function generateApiKey() {
  const secret = randomBytes(32).toString("base64url");
  const value = `cp_live_${secret}`;
  return {
    id: randomUUID(),
    value,
    prefix: value.slice(0, 15),
    hash: hashApiKey(value),
  };
}

export function hashApiKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
