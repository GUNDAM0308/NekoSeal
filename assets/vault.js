/*
 * NekoVault — a tiny local keyring for NekoSeal.
 *
 * Each 256-bit raw key is imported as a NON-EXTRACTABLE Web Crypto AES-GCM key.
 * Only that CryptoKey and public metadata (id, fingerprint, created) are kept
 * in IndexedDB. The raw hex is returned once by addKey() and never stored.
 *
 * Browsers do not expose the OS keyring to web pages, so IndexedDB is the
 * local vault. If IndexedDB cannot store CryptoKey (private mode / opaque
 * origin), the vault degrades to session-only memory and says so explicitly.
 */
(function (root) {
  "use strict";

  const seal = root.NekoSeal;
  const DB_NAME = "nekoseal-vault";
  const DB_VERSION = 1;
  const KEY_STORE = "keys";
  const META_STORE = "settings";
  const NEXT_ID_KEY = "nextId";

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("IndexedDB request failed"));
    });
  }

  function transactionDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed"));
      tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    });
  }

  class NekoVault {
    constructor() {
      this.db = null;
      this.persistent = false;
      this.reason = "not-initialized";
      this.nextId = 1;
      this._records = new Map();
      this._queue = Promise.resolve();
    }

    async init() {
      if (typeof indexedDB === "undefined") {
        this.reason = "indexeddb-unavailable";
        return this;
      }
      try {
        this.db = await new Promise((resolve, reject) => {
          const request = indexedDB.open(DB_NAME, DB_VERSION);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(KEY_STORE)) {
              db.createObjectStore(KEY_STORE, { keyPath: "id" });
            }
            if (!db.objectStoreNames.contains(META_STORE)) {
              db.createObjectStore(META_STORE, { keyPath: "key" });
            }
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error || new Error("Unable to open vault"));
          request.onblocked = () => reject(new Error("Vault upgrade is blocked by another tab"));
        });
      } catch (_) {
        this.reason = "indexeddb-open-failed";
        this.db = null;
        return this;
      }

      try {
        const tx = this.db.transaction([KEY_STORE, META_STORE], "readonly");
        const recordsRequest = tx.objectStore(KEY_STORE).getAll();
        const nextRequest = tx.objectStore(META_STORE).get(NEXT_ID_KEY);
        const records = await requestResult(recordsRequest);
        const next = await requestResult(nextRequest);
        let maxId = 0;
        for (const record of records) {
          if (!record || !Number.isInteger(record.id) || !record.key) continue;
          this._records.set(record.id, {
            id: record.id,
            fingerprint: String(record.fingerprint || ""),
            created: String(record.created || ""),
            key: record.key
          });
          maxId = Math.max(maxId, record.id);
        }
        const savedNext = next && Number.isInteger(next.value) ? next.value : 1;
        this.nextId = Math.min(0xffffffff + 1, Math.max(savedNext, maxId + 1, 1));
        this.persistent = true;
        this.reason = "indexeddb";
      } catch (_) {
        this.reason = "indexeddb-read-failed";
        this.persistent = false;
        this.db = null;
        this._records.clear();
      }
      return this;
    }

    _enqueue(task) {
      const run = this._queue.then(task, task);
      this._queue = run.catch(() => {});
      return run;
    }

    async _writeInitial(id, record) {
      if (!this.persistent || !this.db) return false;
      try {
        const tx = this.db.transaction([KEY_STORE, META_STORE], "readwrite");
        tx.objectStore(KEY_STORE).put(record);
        tx.objectStore(META_STORE).put({ key: NEXT_ID_KEY, value: id + 1 });
        await transactionDone(tx);
        return true;
      } catch (_) {
        // DataCloneError (CryptoKey unsupported), quota, private-mode eviction…
        this.persistent = false;
        this.db = null;
        this.reason = "indexeddb-write-failed";
        return false;
      }
    }

    /**
     * Create a fresh, non-customisable 256-bit key.
     * Resolves to {meta, rawHex}. rawHex is the ONLY chance to back it up.
     */
    addKey() {
      return this._enqueue(async () => {
        const api = globalThis.crypto;
        if (!api || !api.subtle || !api.getRandomValues) {
          throw new seal.SealError("CRYPTO_UNAVAILABLE", "当前浏览器不支持安全随机数与 Web Crypto。");
        }
        if (this.nextId > 0xffffffff) {
          throw new seal.SealError("KEY_ID_EXHAUSTED", "本机密钥编号已用完。");
        }
        const raw = api.getRandomValues(new Uint8Array(seal.KEY_LEN));
        const key = await seal.importAesKey(raw, false);
        const fp = await seal.fingerprint(raw);
        const id = this.nextId;
        const created = new Date().toISOString();
        const record = { id, fingerprint: fp, created, key };
        // Advance before the async write so a failed write can never reuse an id.
        this.nextId++;
        await this._writeInitial(id, record);
        this._records.set(id, record);
        return {
          meta: { id, fingerprint: fp, created },
          rawHex: seal.formatRawKey(raw)
        };
      });
    }

    getCryptoKey(id) {
      const record = this._records.get(id);
      return record ? record.key : null;
    }

    has(id) {
      return this._records.has(id);
    }

    list() {
      return Array.from(this._records.values())
        .sort((a, b) => a.id - b.id)
        .map(({ id, fingerprint, created }) => ({ id, fingerprint, created }));
    }

    remove(id) {
      return this._enqueue(async () => {
        if (!this._records.has(id)) return false;
        if (this.persistent && this.db) {
          const tx = this.db.transaction(KEY_STORE, "readwrite");
          tx.objectStore(KEY_STORE).delete(id);
          await transactionDone(tx);
        }
        this._records.delete(id);
        // nextId is deliberately never decremented: deleted ids are not reused.
        return true;
      });
    }
  }

  root.NekoVault = NekoVault;
})(typeof globalThis !== "undefined" ? globalThis : window);
