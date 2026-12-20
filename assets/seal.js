/*
 * NekoSeal core · AES-256-GCM envelope for the browser and Node.js.
 *
 * Wire format (byte-for-byte compatible with the supplied Python CLI):
 *   Base64( key_id[4, big-endian] || nonce[12] || ciphertext[n] || tag[16] )
 *
 * The key is always 32 random bytes (256 bits). No password derivation,
 * no custom key lengths, no lossy text transforms.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NekoSeal = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const KEY_ID_LEN = 4;
  const NONCE_LEN = 12;
  const TAG_LEN = 16;
  const KEY_LEN = 32;
  const IV_AND_TAG_LEN = NONCE_LEN + TAG_LEN;
  const MIN_PACKED_LEN = KEY_ID_LEN + NONCE_LEN + TAG_LEN;
  const UINT32_MAX = 0xffffffff;

  class SealError extends Error {
    constructor(code, message, detail) {
      super(message);
      this.name = "SealError";
      this.code = code;
      if (detail !== undefined) this.detail = detail;
    }
  }

  function webCrypto() {
    const api = typeof globalThis !== "undefined" ? globalThis.crypto : null;
    if (!api || !api.subtle || typeof api.getRandomValues !== "function") {
      throw new SealError("CRYPTO_UNAVAILABLE", "当前浏览器不支持 Web Crypto，无法安全加密。");
    }
    return api;
  }

  function assertBytes(value, label) {
    if (!(value instanceof Uint8Array)) throw new TypeError(label + " 必须是 Uint8Array");
  }

  function concatBytes() {
    let total = 0;
    for (let i = 0; i < arguments.length; i++) total += arguments[i].length;
    const result = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < arguments.length; i++) {
      result.set(arguments[i], offset);
      offset += arguments[i].length;
    }
    return result;
  }

  function bytesToHex(bytes) {
    assertBytes(bytes, "bytes");
    let out = "";
    for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
    return out;
  }

  function hexToBytes(hex) {
    if (typeof hex !== "string" || hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
      throw new SealError("INVALID_HEX", "这不是合法的十六进制字符串。");
    }
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  // UTF-8 is the only transformation applied to text, and it is reversible.
  // JavaScript strings may contain unpaired surrogates; TextEncoder would
  // silently replace those, so reject them instead of losing information.
  function isWellFormed(text) {
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff) {
        const next = text.charCodeAt(i + 1);
        if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
        i++;
      } else if (code >= 0xdc00 && code <= 0xdfff) {
        return false;
      }
    }
    return true;
  }

  function encodeText(text) {
    if (typeof text !== "string") throw new TypeError("明文必须是字符串");
    if (!isWellFormed(text)) {
      throw new SealError("INVALID_TEXT", "这段文字里有不成对的 UTF-16 代理项，无法无损写成 UTF-8。");
    }
    return new TextEncoder().encode(text);
  }

  function decodeText(bytes) {
    assertBytes(bytes, "bytes");
    try {
      // ignoreBOM:true keeps a leading U+FEFF as ordinary plaintext, matching
      // Python's plain .decode("utf-8") and making the round trip lossless.
      return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch (_) {
      throw new SealError("INVALID_UTF8", "解密出的字节不是合法的 UTF-8，原文可能已损坏。");
    }
  }

  function toBase64(bytes) {
    assertBytes(bytes, "bytes");
    if (typeof Buffer !== "undefined" && typeof Buffer.from === "function") {
      return Buffer.from(bytes).toString("base64");
    }
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function fromBase64(text) {
    if (typeof text !== "string") throw new SealError("BASE64", "密文串不是合法的 Base64。");
    const compact = text.replace(/\s+/g, "");
    if (!compact || compact.length % 4 !== 0 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) {
      throw new SealError("BASE64", "密文串不是合法的 Base64，可能混进了别的字符或没复制完整。");
    }
    const bytes = typeof Buffer !== "undefined" && typeof Buffer.from === "function"
      ? new Uint8Array(Buffer.from(compact, "base64"))
      : Uint8Array.from(atob(compact), (c) => c.charCodeAt(0));
    // Reject non-canonical trailing pad bits, so one envelope has one spelling.
    if (toBase64(bytes) !== compact) {
      throw new SealError("BASE64", "密文串不是规范的 Base64，请重新复制完整的密文。");
    }
    return bytes;
  }

  function assertKeyId(keyId) {
    if (!Number.isInteger(keyId) || keyId < 1 || keyId > UINT32_MAX) {
      throw new SealError("INVALID_KEY_ID", "key_id 必须是 1 到 4294967295 之间的整数。");
    }
  }

  function packCiphertext(keyId, blob) {
    assertKeyId(keyId);
    assertBytes(blob, "blob");
    if (blob.length < IV_AND_TAG_LEN) {
      throw new SealError("TOO_SHORT", "密文体太短了，可能被截断。");
    }
    const packed = new Uint8Array(KEY_ID_LEN + blob.length);
    new DataView(packed.buffer).setUint32(0, keyId, false);
    packed.set(blob, KEY_ID_LEN);
    return toBase64(packed);
  }

  function unpackCiphertext(cipherString) {
    const packed = fromBase64(cipherString);
    if (packed.length < MIN_PACKED_LEN) {
      throw new SealError("TOO_SHORT", "密文串太短了，至少要容纳 key_id、nonce 和认证标签。");
    }
    const keyId = new DataView(packed.buffer, packed.byteOffset, KEY_ID_LEN).getUint32(0, false);
    const nonce = packed.slice(KEY_ID_LEN, KEY_ID_LEN + NONCE_LEN);
    const ctAndTag = packed.slice(KEY_ID_LEN + NONCE_LEN);
    const tagStart = ctAndTag.length - TAG_LEN;
    return {
      keyId: keyId,
      nonce: nonce,
      ciphertext: ctAndTag.slice(0, tagStart),
      tag: ctAndTag.slice(tagStart),
      ctAndTag: ctAndTag,
      packed: packed,
      totalBytes: packed.length,
      ciphertextBytes: ctAndTag.length - TAG_LEN
    };
  }

  function parseRawKeyHex(input) {
    if (typeof input !== "string") {
      throw new SealError("INVALID_KEY_HEX", "raw_key 必须是 64 位十六进制字符串。");
    }
    const compact = input.replace(/\s+/g, "");
    if (!/^[0-9a-fA-F]{64}$/.test(compact)) {
      throw new SealError("INVALID_KEY_HEX", "raw_key 应为 64 位十六进制字符（每个字节两位）。");
    }
    return hexToBytes(compact);
  }

  function formatRawKey(rawKey) {
    assertBytes(rawKey, "rawKey");
    if (rawKey.length !== KEY_LEN) {
      throw new SealError("INVALID_KEY_LENGTH", "密钥必须正好是 32 字节（256 bit）。");
    }
    return bytesToHex(rawKey);
  }

  async function fingerprint(rawKey) {
    assertBytes(rawKey, "rawKey");
    if (rawKey.length !== KEY_LEN) {
      throw new SealError("INVALID_KEY_LENGTH", "密钥必须正好是 32 字节（256 bit）。");
    }
    const digest = new Uint8Array(await webCrypto().subtle.digest("SHA-256", rawKey));
    return bytesToHex(digest.slice(0, 8));
  }

  async function importAesKey(rawKey, extractable) {
    assertBytes(rawKey, "rawKey");
    if (rawKey.length !== KEY_LEN) {
      throw new SealError("INVALID_KEY_LENGTH", "密钥必须正好是 32 字节（256 bit）。");
    }
    try {
      return await webCrypto().subtle.importKey(
        "raw", rawKey, { name: "AES-GCM" }, extractable === true, ["encrypt", "decrypt"]
      );
    } catch (_) {
      throw new SealError("CRYPTO_FAILED", "Web Crypto 无法导入这把 AES 密钥。");
    }
  }

  async function encryptBytes(plaintextBytes, keyId, cryptoKey) {
    assertBytes(plaintextBytes, "plaintextBytes");
    assertKeyId(keyId);
    const api = webCrypto();
    const nonce = api.getRandomValues(new Uint8Array(NONCE_LEN));
    let sealed;
    try {
      sealed = new Uint8Array(await api.subtle.encrypt(
        { name: "AES-GCM", iv: nonce, tagLength: TAG_LEN * 8 }, cryptoKey, plaintextBytes
      ));
    } catch (_) {
      throw new SealError("ENCRYPT_FAILED", "AES-GCM 封印失败，请确认这把密钥有效。");
    }
    return packCiphertext(keyId, concatBytes(nonce, sealed));
  }

  async function encryptText(plaintext, keyId, cryptoKey) {
    return encryptBytes(encodeText(plaintext), keyId, cryptoKey);
  }

  async function decryptText(cipherString, cryptoKey) {
    const envelope = unpackCiphertext(cipherString);
    let plainBytes;
    try {
      plainBytes = new Uint8Array(await webCrypto().subtle.decrypt(
        { name: "AES-GCM", iv: envelope.nonce, tagLength: TAG_LEN * 8 },
        cryptoKey, envelope.ctAndTag
      ));
    } catch (_) {
      throw new SealError(
        "AUTH_FAILED",
        "认证失败：这把钥匙不对，或者密文被改动过。",
        envelope.keyId
      );
    }
    return { text: decodeText(plainBytes), envelope: envelope };
  }

  return Object.freeze({
    KEY_ID_LEN, NONCE_LEN, TAG_LEN, KEY_LEN, MIN_PACKED_LEN,
    SealError,
    isWellFormed, encodeText, decodeText, concatBytes,
    bytesToHex, hexToBytes, toBase64, fromBase64,
    fingerprint, formatRawKey, parseRawKeyHex,
    importAesKey, encryptBytes, encryptText, decryptText,
    packCiphertext, unpackCiphertext
  });
});
