import type { FastifyReply, FastifyRequest } from "fastify";
import { createDatabase, findActiveApiKey, markApiKeyUsed } from "@codeport/database";
import { hashApiKey } from "../api-keys/key-utils";

export async function requireUserSession(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<string | undefined> {
  if (!request.headers.cookie) {
    await reply.code(401).send({ error: { code: "unauthorized", message: "A valid Codeport session or API key is required." } });
    return;
  }
  try {
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (typeof value === "string") headers.set(name, value);
      else if (Array.isArray(value)) headers.set(name, value.join(", "));
    }
    const { auth } = await import("@codeport/auth");
    const session = await auth.api.getSession({ headers });
    if (!session?.user?.id) throw new Error("No active Better Auth session");
    return session.user.id;
  } catch (error) {
    request.log.warn({
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorCode: typeof error === "object" && error !== null && "code" in error ? String(error.code) : undefined,
    }, "Better Auth session verification failed.");
    await reply.code(401).send({ error: { code: "unauthorized", message: "A valid Codeport session or API key is required." } });
  }
}

/** Authenticate Better Auth sessions or scoped Codeport API keys for public API routes. */
export async function requireCodeportAccess(
  request: FastifyRequest,
  reply: FastifyReply,
  requiredPermission: string,
): Promise<string | undefined> {
  const authorization = request.headers.authorization;
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (token?.startsWith("cp_live_")) {
    if (token.length > 128) {
      await reply.code(401).send({ error: { code: "unauthorized", message: "The Codeport API key is invalid or expired." } });
      return;
    }
    const { db, client } = createDatabase();
    try {
      const key = await findActiveApiKey(db, hashApiKey(token));
      if (!key || (key.expiresAt && key.expiresAt <= new Date())) {
        await reply.code(401).send({ error: { code: "unauthorized", message: "The Codeport API key is invalid or expired." } });
        return;
      }
      if (!key.permissions.includes(requiredPermission)) {
        await reply.code(403).send({ error: { code: "insufficient_scope", message: "This API key does not allow this operation." } });
        return;
      }
      await markApiKeyUsed(db, key.id);
      return key.ownerId;
    } finally {
      await client.end();
    }
  }
  return requireUserSession(request, reply);
}
