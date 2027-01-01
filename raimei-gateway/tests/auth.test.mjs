import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { verifyFirebaseIdToken, readBearerToken } from "../src/auth.js";

globalThis.crypto ||= webcrypto;

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}

async function createToken(privateKey, kid, claims, header = { alg: "RS256", typ: "JWT", kid }) {
  const encodedHeader = base64url(JSON.stringify(header));
  const encodedClaims = base64url(JSON.stringify(claims));
  const data = new TextEncoder().encode(encodedHeader + "." + encodedClaims);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, data);
  return encodedHeader + "." + encodedClaims + "." + base64url(signature);
}

test("Firebase ID token verifier accepts a correctly signed token for the configured project", async () => {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  Object.assign(jwk, { kid: "test-key", alg: "RS256", use: "sig" });
  const now = 1900000000;
  const token = await createToken(pair.privateKey, "test-key", {
    aud: "raimei-test", iss: "https://securetoken.google.com/raimei-test",
    sub: "uid-123", exp: now + 3600, iat: now, auth_time: now
  });
  const identity = await verifyFirebaseIdToken(token, "raimei-test", async () => ({
    ok: true, json: async () => ({ keys: [jwk] })
  }), now);
  assert.equal(identity.uid, "uid-123");
});

test("Firebase ID token verifier rejects wrong audience and invalid signatures", async () => {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  Object.assign(jwk, { kid: "test-key", alg: "RS256", use: "sig" });
  const now = 1900000000;
  const token = await createToken(pair.privateKey, "test-key", {
    aud: "wrong-project", iss: "https://securetoken.google.com/wrong-project",
    sub: "uid-123", exp: now + 3600, iat: now, auth_time: now
  });
  await assert.rejects(() => verifyFirebaseIdToken(token, "raimei-test", async () => ({
    ok: true, json: async () => ({ keys: [jwk] })
  }), now), /INVALID_TOKEN/);
});

test("bearer token parser is case-insensitive and rejects missing credentials", () => {
  assert.equal(readBearerToken(new Request("https://example.test", {
    headers: { authorization: "Bearer abc.def.ghi" }
  })), "abc.def.ghi");
  assert.equal(readBearerToken(new Request("https://example.test")), "");
});

test("Firebase JWKS cache is shared across request wrappers for one transport", async () => {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  Object.assign(jwk, { kid: "shared-cache-key", alg: "RS256", use: "sig" });
  let jwksFetches = 0;
  const transport = async (url) => {
    jwksFetches += 1;
    assert.equal(String(url), "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      status: 200,
      headers: { "cache-control": "public, max-age=3600" }
    });
  };
  const scoped = () => {
    const wrapper = async (...args) => transport(...args);
    wrapper.cacheKey = transport;
    return wrapper;
  };
  const now = 1900000000;
  const claims = {
    aud: "raimei-test", iss: "https://securetoken.google.com/raimei-test",
    sub: "uid-123", exp: now + 3600, iat: now, auth_time: now
  };
  const firstToken = await createToken(pair.privateKey, "shared-cache-key", claims);
  const secondToken = await createToken(pair.privateKey, "shared-cache-key", { ...claims, sub: "uid-456" });
  assert.equal((await verifyFirebaseIdToken(firstToken, "raimei-test", scoped(), now)).uid, "uid-123");
  assert.equal((await verifyFirebaseIdToken(secondToken, "raimei-test", scoped(), now)).uid, "uid-456");
  assert.equal(jwksFetches, 1);
});
