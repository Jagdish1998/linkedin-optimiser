import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { config } from './env.js';

/**
 * CSRF state for the OAuth round trip.
 *
 * The first version kept every issued state in a module-level `Set`. That failed
 * in three ways at once: it grew without bound, it was wiped whenever Render's
 * free tier put the process to sleep (breaking every in-flight login), and
 * because it was shared it only proved *somebody* had started a login, not that
 * **this** browser had.
 *
 * This version is stateless. The state is a signed, timestamped token; the same
 * value is also set as an `httpOnly` cookie. A callback is accepted only when the
 * signature verifies, the token is inside its TTL, and the query value matches
 * the cookie. That is a standard double-submit check: an attacker cannot forge a
 * valid signature, and cannot read or write cookies on our origin.
 */

const TTL_MS = 10 * 60 * 1000;

export const STATE_COOKIE = 'lo_oauth_state';

function sign(payload) {
  return createHmac('sha256', config.stateSecret).update(payload).digest('base64url');
}

/** `<base64url payload>.<signature>` */
export function issueState() {
  const payload = Buffer.from(
    JSON.stringify({ n: randomBytes(16).toString('base64url'), t: Date.now() })
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

/** Constant-time compare that tolerates different lengths without throwing. */
function equals(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * @returns {{ ok: true } | { ok: false, reason: string }}
 */
export function verifyState(fromQuery, fromCookie) {
  if (!fromQuery || !fromCookie) {
    return {
      ok: false,
      reason: 'Missing state. Start the sign-in from the app rather than reusing a link.',
    };
  }
  // Compared before the signature check: this is the part that ties the callback
  // to the browser that began it.
  if (!equals(fromQuery, fromCookie)) {
    return { ok: false, reason: 'State did not match this browser session.' };
  }

  const [payload, signature] = String(fromQuery).split('.');
  if (!payload || !signature) return { ok: false, reason: 'Malformed state.' };
  if (!equals(signature, sign(payload)))
    return { ok: false, reason: 'State signature did not verify.' };

  let issuedAt;
  try {
    issuedAt = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).t;
  } catch {
    return { ok: false, reason: 'Malformed state.' };
  }

  if (typeof issuedAt !== 'number' || Date.now() - issuedAt > TTL_MS) {
    return { ok: false, reason: 'Sign-in took too long. Please try again.' };
  }

  return { ok: true };
}
