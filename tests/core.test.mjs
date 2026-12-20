/*
 * Run with: node tests/core.test.mjs
 * Independent reference: Node.js OpenSSL AES-256-GCM, not NekoSeal's own code.
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const seal = require("../assets/seal.js");

let checks = 0;
function ok(condition, message) {
  assert.ok(condition, message);
  checks++;
}
function eq(actual, expected, message) {
  assert.deepEqual(actual, expected, message);
  checks++;
}
async function rejects(promise, code, message) {
  try {
    await promise;
  } catch (error) {
    eq(error.code, code, message + " (unexpected error: " + error.message + ")");
    return;
  }
  assert.fail(message + " (did not reject)");
}

// OpenSSL reference implementation of the supplied Python CLI's wire format.
function referenceEncrypt(key, plaintextBytes, keyId, nonce) {
  const cipher = crypto.createCipheriv("aes-256-gcm", key, nonce, { authTagLength: 16 });
  const ciphertext = Buffer.concat([cipher.update(plaintextBytes), cipher.final()]);
  const tag = cipher.getAuthTag();
  const packed = Buffer.alloc(4 + 12 + ciphertext.length + 16);
  packed.writeUInt32BE(keyId, 0);
  Buffer.from(nonce).copy(packed, 4);
  ciphertext.copy(packed, 16);
  tag.copy(packed, 16 + ciphertext.length);
  return packed.toString("base64");
}

function referenceDecrypt(key, envelopeBase64) {
  const packed = Buffer.from(envelopeBase64, "base64");
  const nonce = packed.subarray(4, 16);
  const tag = packed.subarray(packed.length - 16);
  const ciphertext = packed.subarray(16, packed.length - 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, nonce, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

const keyA = Uint8Array.from({ length: 32 }, (_, i) => i);
const rawHexA = seal.formatRawKey(keyA);
const keyB = crypto.randomBytes(32);
const cryptoKeyA = await seal.importAesKey(keyA, false);
const cryptoKeyB = await seal.importAesKey(keyB, false);

// ---------- key parsing + fingerprint ----------
eq(seal.parseRawKeyHex(rawHexA), keyA, "lowercase raw_key parses");
eq(seal.parseRawKeyHex(rawHexA.toUpperCase().replace(/(.{8})/g, "$1 ")), keyA, "uppercase + spaces parse");
eq(seal.formatRawKey(keyA), "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f", "raw_key hex format");
eq(await seal.fingerprint(keyA), crypto.createHash("sha256").update(keyA).digest("hex").slice(0, 16), "fingerprint = sha256(raw_key)[:16]");
for (const bad of ["", "00", "zz".repeat(32), "ab".repeat(31), "ab".repeat(33)]) {
  await rejects(Promise.resolve().then(() => seal.parseRawKeyHex(bad)), "INVALID_KEY_HEX", "bad raw_key: " + bad.slice(0, 12));
}
await rejects(seal.importAesKey(new Uint8Array(31), false), "INVALID_KEY_LENGTH", "31-byte AES key rejected");
await rejects(seal.importAesKey(new Uint8Array(16), false), "INVALID_KEY_LENGTH", "AES-128 downgrade rejected");

// ---------- byte/UTF-8 helpers ----------
eq([...seal.encodeText("Hi")], [0x48, 0x69], "UTF-8 bytes of Hi");
eq([...seal.encodeText("你")], [0xe4, 0xbd, 0xa0], "UTF-8 bytes of 你");
eq(seal.decodeText(seal.encodeText("\uFEFF你好")), "\uFEFF你好", "BOM preserved, not swallowed");
eq(seal.toBase64(Uint8Array.from([0, 255, 128])), "AP+A", "Base64 standard alphabet");
eq(seal.fromBase64("AP+A"), Uint8Array.from([0, 255, 128]), "Base64 decode");
await rejects(Promise.resolve().then(() => seal.encodeText("x\uD800y")), "INVALID_TEXT", "unpaired high surrogate is not lossily replaced");
await rejects(Promise.resolve().then(() => seal.encodeText("\uDC00")), "INVALID_TEXT", "unpaired low surrogate is not lossily replaced");
eq(seal.encodeText("🔐🐱👩‍💻").length, 19, "emoji + ZWJ sequence UTF-8 length");
for (const bad of ["!!!!", "abc", "A===", "AB==", "AA=A", "AP+A\nBAD!"]) {
  try {
    seal.fromBase64(bad);
    assert.fail("Base64 should reject " + bad);
  } catch (error) {
    eq(error.code, "BASE64", "invalid Base64: " + bad.slice(0, 10));
  }
}
eq(seal.fromBase64(" AP+A\n"), Uint8Array.from([0, 255, 128]), "whitespace / wrapped ciphertext accepted");

// ---------- wire envelope ----------
const fixedNonce = Uint8Array.from({ length: 12 }, (_, i) => 0xa0 + i);
const fixedBytes = Buffer.from("Hello, NekoSeal! 🔐", "utf8");
const vecPython = referenceEncrypt(Buffer.from(keyA), fixedBytes, 0x01020304, fixedNonce);
const parsed = seal.unpackCiphertext(vecPython);
eq(parsed.keyId, 0x01020304, "key_id unsigned big-endian");
eq([...parsed.nonce], [...fixedNonce], "nonce at bytes 4..15");
eq(seal.bytesToHex(parsed.tag), "c60efc3543daa4a90d5142df1eb9ea0a", "GCM tag from reference vector");
eq(parsed.ciphertextBytes, fixedBytes.length, "ciphertext has same length as UTF-8 plaintext");
eq(parsed.totalBytes, 4 + 12 + fixedBytes.length + 16, "packed byte length");
const refVectorDecrypted = await seal.decryptText(vecPython, cryptoKeyA);
eq(refVectorDecrypted.text, "Hello, NekoSeal! 🔐", "OpenSSL reference ciphertext decrypts in NekoSeal");
eq(refVectorDecrypted.envelope.keyId, 0x01020304, "reference key_id recovered");

// Fixed bytes built independently → our decoder can verify OpenSSL encryption.
for (const keyId of [1, 42, 0x01020304, 0xffffffff]) {
  const nonce = crypto.randomBytes(12);
  const bytes = Buffer.from("NekoSeal reference bytes 0123456789 abcdef", "utf8");
  const ref = referenceEncrypt(Buffer.from(keyA), bytes, keyId, nonce);
  const out = await seal.decryptText(ref, cryptoKeyA);
  eq(out.text, bytes.toString("utf8"), "reference nonce vector decrypted");
  eq(out.envelope.keyId, keyId, "key_id round trip");
  eq([...out.envelope.nonce], [...nonce], "nonce preserved");
}

// ---------- round trips in both directions ----------
const texts = [
  "",
  "Hi",
  "你好，世界！",
  "\uFEFF带 BOM 的文本也要原样回来",
  "line 1\r\nline 2\ttabbed\u0000NUL",
  "🔐🐱👩‍💻𠜎𠜱𠝹",
  "  前后空格保留  ",
  "ばにら / ﾈｺ / ᚠᚢᚦᚨᚱᚲ",
  "猫".repeat(10000) + "Nya～"
];
for (const text of texts) {
  const cipherFromCore = await seal.encryptText(text, 7, cryptoKeyA);
  const refDecrypted = referenceDecrypt(Buffer.from(keyA), cipherFromCore);
  eq(refDecrypted.toString("utf8"), text, "core → OpenSSL decrypt, lossless: " + text.slice(0, 20));
  const refCipher = referenceEncrypt(Buffer.from(keyA), Buffer.from(text, "utf8"), 7, crypto.randomBytes(12));
  const coreDecrypted = await seal.decryptText(refCipher, cryptoKeyA);
  eq(coreDecrypted.text, text, "OpenSSL → core decrypt, lossless: " + text.slice(0, 20));
}

// Randomized data plus random Unicode code points (excluding surrogates).
for (let round = 0; round < 40; round++) {
  const keyId = crypto.randomInt(1, 0x7fffffff);
  let text = "";
  for (let i = 0; i < 20; i++) {
    let cp = crypto.randomInt(0, 0x110000);
    if (cp >= 0xd800 && cp <= 0xdfff) cp = 0x20;
    text += String.fromCodePoint(cp);
  }
  const ours = await seal.encryptText(text, keyId, cryptoKeyA);
  eq(referenceDecrypt(Buffer.from(keyA), ours).toString("utf8"), text, "random UTF-8 core → OpenSSL #" + round);
  const theirs = referenceEncrypt(Buffer.from(keyB), Buffer.from(text, "utf8"), keyId, crypto.randomBytes(12));
  eq((await seal.decryptText(theirs, cryptoKeyB)).text, text, "random UTF-8 OpenSSL → core #" + round);
}

// Fresh nonce on every call → semantically same plaintext, different ciphertext.
const repeats = new Set();
for (let i = 0; i < 30; i++) repeats.add(await seal.encryptText("同一句话", 1, cryptoKeyA));
eq(repeats.size, 30, "every encryption uses a fresh nonce");
for (const c of repeats) eq((await seal.decryptText(c, cryptoKeyA)).text, "同一句话", "randomized ciphertext still decrypts");

// Empty text still has an authenticated tag; total packed is exactly 32 bytes.
const emptyCipher = await seal.encryptText("", 1, cryptoKeyA);
const emptyEnv = seal.unpackCiphertext(emptyCipher);
eq(emptyEnv.totalBytes, 32, "empty plaintext packed size = 32 bytes");
eq(emptyEnv.ciphertextBytes, 0, "empty plaintext ciphertext length 0");
eq(emptyEnv.tag.length, 16, "empty GCM authentication tag present");
eq(emptyEnv.nonce.length, 12, "empty plaintext still gets a fresh 12-byte nonce");
eq((await seal.decryptText(emptyCipher, cryptoKeyA)).text, "", "empty plaintext round trip");

// ---------- authentication / malformed envelopes ----------
const tamperedSample = await seal.encryptText("不许改我的秘密", 3, cryptoKeyA);
const baseBytes = Buffer.from(tamperedSample, "base64");
for (const [label, index] of [["nonce", 4], ["nonce-last", 15], ["ciphertext-first", 16], ["ciphertext-last", baseBytes.length - 17], ["tag-first", baseBytes.length - 16], ["tag-last", baseBytes.length - 1]]) {
  const copy = Buffer.from(baseBytes);
  copy[index] ^= 0x01;
  await rejects(seal.decryptText(copy.toString("base64"), cryptoKeyA), "AUTH_FAILED", "tampered " + label + " rejected");
}
await rejects(seal.decryptText(tamperedSample, cryptoKeyB), "AUTH_FAILED", "wrong AES-256 key rejected");
const flippedHeader = Buffer.from(baseBytes);
flippedHeader.writeUInt32BE(4, 0); // routing changes, not GCM-protected
eq(seal.unpackCiphertext(flippedHeader.toString("base64")).keyId, 4, "header is a separate routing field");
await rejects(seal.decryptText(flippedHeader.toString("base64"), cryptoKeyB), "AUTH_FAILED", "header swap routes to a different key and fails authentication");

await rejects(seal.decryptText("not a ciphertext", cryptoKeyA), "BASE64", "invalid Base64 rejected");
await rejects(seal.decryptText("AAAA", cryptoKeyA), "TOO_SHORT", "short decoded envelope rejected");
const truncated = baseBytes.subarray(0, baseBytes.length - 1);
await rejects(seal.decryptText(truncated.toString("base64"), cryptoKeyA), "AUTH_FAILED", "truncated envelope no longer authenticates");
await rejects(seal.decryptText(seal.toBase64(new Uint8Array(31)), cryptoKeyA), "TOO_SHORT", "fewer than 32 bytes cannot contain all fixed fields");
const shortCt = Buffer.concat([baseBytes.subarray(0, 16), baseBytes.subarray(baseBytes.length - 16)]);
await rejects(seal.decryptText(shortCt.toString("base64"), cryptoKeyA), "AUTH_FAILED", "missing ciphertext bytes fails authentication");

// A tag can authenticate arbitrary bytes, but plaintext is only accepted if valid UTF-8.
const invalidUtf8Plain = Buffer.from([0xff, 0xfe, 0x80]);
const invalidUtf8Cipher = referenceEncrypt(Buffer.from(keyA), invalidUtf8Plain, 9, crypto.randomBytes(12));
await rejects(seal.decryptText(invalidUtf8Cipher, cryptoKeyA), "INVALID_UTF8", "non-UTF-8 authenticated plaintext rejected");

for (const badId of [0, -1, 1.5, 0x100000000, NaN]) {
  await rejects(Promise.resolve().then(() => seal.packCiphertext(badId, new Uint8Array(28))), "INVALID_KEY_ID", "bad key_id rejected: " + badId);
}
await rejects(Promise.resolve().then(() => seal.packCiphertext(1, new Uint8Array(27))), "TOO_SHORT", "blob shorter than nonce+tag rejected");

console.log("NekoSeal core: " + checks + " checks OK");
console.log("Reference vector: " + vecPython);
console.log("Empty plaintext envelope: " + emptyCipher);
