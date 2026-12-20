import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyResendSignature } from "./verify.mjs";

const raw = JSON.stringify({ type: "email.received", data: { email_id: "email_123" } });
const secret = "whsec_" + Buffer.from("local-test-signing-key").toString("base64");
const id = "msg_123";
const timestamp = "1797811200";
const now = Number(timestamp) * 1000;
const signature = "v1," + createHmac("sha256", Buffer.from(secret.slice(6), "base64"))
  .update(id + "." + timestamp + "." + raw).digest("base64");
const headers = { id, timestamp, signature };

test("accepts a valid Resend signature for the unchanged raw body", () => {
  assert.equal(verifyResendSignature(raw, headers, secret, now), true);
});

test("rejects a modified payload", () => {
  assert.equal(verifyResendSignature(raw + " ", headers, secret, now), false);
});

test("rejects stale webhook timestamps", () => {
  assert.equal(verifyResendSignature(raw, headers, secret, now + 301_000), false);
});

test("rejects missing headers and malformed secrets", () => {
  assert.equal(verifyResendSignature(raw, { id, timestamp }, secret, now), false);
  assert.equal(verifyResendSignature(raw, headers, "not-a-secret", now), false);
});
