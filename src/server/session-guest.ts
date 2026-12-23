import { insertUser } from "~/server/db";
import { hashPassword, randomId, signSession } from "~/server/auth";
import { currentUserId, readSessionToken, setSessionCookie } from "~/server/session-helpers";

export interface EnsuredSession {
  userId: string;
  isGuest: boolean;
  setCookie?: string;
}

/**
 * Resolve the signed-in user ID from the session cookie, or optionally mint
 * a guest account with the standard 5 free starter credits so visitors can
 * try Jyotiṣa Chat and wallet top-ups without sign-up friction.
 */
export async function resolveOrCreateSession(
  request: Request,
  createIfMissing: boolean,
): Promise<EnsuredSession | null> {
  const token = await readSessionToken(request);
  if (token) {
    const uid = await currentUserId(request, token);
    if (uid) return { userId: uid, isGuest: false };
    if (!createIfMissing) return null;
  }
  if (!createIfMissing) return null;

  const userId = randomId();
  const guestEmail = `guest_${userId.slice(0, 8)}@gogaji.local`;
  const passwordHash = await hashPassword(randomId());
  const created = await insertUser({
    id: userId,
    email: guestEmail,
    password_hash: passwordHash,
  });
  if (!created.ok) return null;

  const sessionToken = await signSession(userId);
  const cookie = await setSessionCookie(sessionToken, request);
  return {
    userId,
    isGuest: true,
    setCookie: typeof cookie === "string" ? cookie : undefined,
  };
}
