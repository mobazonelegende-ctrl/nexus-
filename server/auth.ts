import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import { pool } from "./db.js";

const authSecret = process.env.AUTH_SECRET;
if (!authSecret || Buffer.byteLength(authSecret) < 32) {
  throw new Error("AUTH_SECRET doit être configuré avec au moins 32 octets aléatoires.");
}

const secret = new TextEncoder().encode(authSecret);

export async function createAccessToken(userId: string, username: string) {
  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await pool.query(
    "insert into public.user_sessions (id, user_id, expires_at) values ($1, $2, $3)",
    [sessionId, userId, expiresAt],
  );
  return new SignJWT({ username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setJti(sessionId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, secret);
  if (!payload.sub || typeof payload.username !== "string" || !payload.jti) {
    throw new Error("Jeton d’accès invalide.");
  }
  return { id: payload.sub, username: payload.username, sessionId: payload.jti };
}

export type AuthenticatedRequest = Request & {
  user?: { id: string; username: string; sessionId: string };
};

export async function requireAuth(
  request: AuthenticatedRequest,
  response: Response,
  next: NextFunction,
) {
  const header = request.header("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) {
    response.status(401).json({ error: "Connexion requise." });
    return;
  }
  let identity: Awaited<ReturnType<typeof verifyAccessToken>>;
  try {
    identity = await verifyAccessToken(token);
  } catch {
    response.status(401).json({ error: "Session expirée. Reconnectez-vous." });
    return;
  }
  try {
    const session = await pool.query(
      "select 1 from public.user_sessions where id = $1 and user_id = $2 and expires_at > now()",
      [identity.sessionId, identity.id],
    );
    if (!session.rowCount) {
      response.status(401).json({ error: "Session expirée. Reconnectez-vous." });
      return;
    }
    request.user = identity;
    next();
  } catch (error) {
    next(error);
  }
}
