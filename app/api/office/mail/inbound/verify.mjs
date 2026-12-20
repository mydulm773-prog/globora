import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_CLOCK_SKEW_SECONDS = 300;

/**
 * Verify a Resend/Svix webhook against the exact raw request body.
 * The secret must be the whsec_ signing secret shown by Resend.
 */
export function verifyResendSignature(payload, headers, secret, nowMs = Date.now()) {
  if (typeof payload !== "string" || !secret?.startsWith("whsec_")) return false;
  const id = headers?.id;
  const timestamp = headers?.timestamp;
  const signature = headers?.signature;
  if (!id || !timestamp || !signature) return false;

  const sentAt = Number(timestamp);
  if (!Number.isInteger(sentAt) || Math.abs(Math.floor(nowMs / 1000) - sentAt) > MAX_CLOCK_SKEW_SECONDS) return false;

  let key;
  try { key = Buffer.from(secret.slice(6), "base64"); } catch { return false; }
  if (!key.length) return false;

  const expected = createHmac("sha256", key).update(id + "." + timestamp + "." + payload, "utf8").digest();
  const candidates = signature.trim().split(/\s+/).map(part => part.split(",")).filter(([version, value]) => version === "v1" && value);
  for (const [, encoded] of candidates) {
    try {
      const supplied = Buffer.from(encoded, "base64");
      if (supplied.length === expected.length && timingSafeEqual(supplied, expected)) return true;
    } catch { /* Ignore malformed signature candidates. */ }
  }
  return false;
}
