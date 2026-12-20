/*
 * NekoSeal 猫印 — page controller.
 *
 * Real cryptography lives in seal.js; local key storage lives in vault.js.
 * This file only coordinates the UI, validation messages, focus and feedback.
 */
(function () {
  "use strict";

  const seal = window.NekoSeal;
  const Vault = window.NekoVault;

  const $ = (id) => document.getElementById(id);
  const refs = {
    body: document.body,
    themeColor: document.querySelector('meta[name="theme-color"]'),
    heroCtaText: $("hero-cta-text"),
    heroChatText: $("hero-chat-text"),
    studioTitleMain: $("studio-title-main"),
    studioIntro: $("studio-intro"),
    tabEncrypt: $("tab-encrypt"),
    tabDecrypt: $("tab-decrypt"),
    encryptKeyPicker: $("encrypt-key-picker"),
    keySelect: $("key-select"),
    decryptKeyNote: $("decrypt-key-note"),
    clearBtn: $("clear-btn"),
    inputLabel: $("input-label"),
    inputCount: $("input-count"),
    ioInput: $("io-input"),
    inputBytes: $("input-bytes"),
    actionBtn: $("action-btn"),
    actionCaption: $("action-caption"),
    outputLabel: $("output-label"),
    outputCount: $("output-count"),
    ioOutput: $("io-output"),
    outputPlaceholder: $("output-placeholder"),
    placeholderGlyph: $("placeholder-glyph"),
    placeholderTitle: $("placeholder-title"),
    placeholderHint: $("placeholder-hint"),
    placeholderAction: $("placeholder-action"),
    status: $("status"),
    statusText: $("status-text"),
    copyOutput: $("copy-output"),
    copyLabel: $("copy-label"),
    studioTipText: $("studio-tip-text"),
    rawKeyPanel: $("raw-key-panel"),
    rawKeyTitle: $("raw-key-title"),
    rawKeyHelp: $("raw-key-help"),
    rawKeyInput: $("raw-key-input"),
    rawKeySubmit: $("raw-key-submit"),
    rawKeyCancel: $("raw-key-cancel"),
    rawKeyError: $("raw-key-error"),
    keyCount: $("key-count"),
    newKeyBtn: $("new-key-btn"),
    vaultNotice: $("vault-notice"),
    vaultNoticeText: $("vault-notice-text"),
    keyList: $("key-list"),
    anatomySummary: $("anatomy-summary"),
    anatomyEmpty: $("anatomy-empty"),
    anatomyContent: $("anatomy-content"),
    anatomySource: $("anatomy-source"),
    segmentBar: $("segment-bar"),
    segmentCards: $("segment-cards"),
    anatomyFoot: $("anatomy-foot"),
    keyModal: $("key-modal"),
    keyModalX: $("key-modal-x"),
    newKeyId: $("new-key-id"),
    newKeyFp: $("new-key-fp"),
    rawKeyValue: $("raw-key-value"),
    copyRawKey: $("copy-raw-key"),
    copyRawLabel: $("copy-raw-label"),
    keyModalDone: $("key-modal-done"),
    keyModalFootnote: $("key-modal-footnote"),
    deleteModal: $("delete-modal"),
    deleteTitle: $("delete-title"),
    deleteDesc: $("delete-desc"),
    deleteCancel: $("delete-cancel"),
    deleteConfirm: $("delete-confirm"),
    toast: $("toast")
  };

  const GLYPH_LOCK = [
    '<svg viewBox="0 0 64 64" width="56" height="56" fill="none" aria-hidden="true">',
    '<rect x="14" y="30" width="36" height="25" rx="9" fill="#ffd15c" stroke="#fff3e2" stroke-width="2.5"/>',
    '<path d="M21 30v-7a11 11 0 0 1 22 0v7" stroke="#fff3e2" stroke-width="3" stroke-linecap="round"/>',
    '<circle cx="32" cy="41" r="3.8" fill="#261e29"/><path d="M32 43v6" stroke="#261e29" stroke-width="3" stroke-linecap="round"/>',
    "</svg>"
  ].join("");

  const GLYPH_OPEN = [
    '<svg viewBox="0 0 64 64" width="56" height="56" fill="none" aria-hidden="true">',
    '<rect x="14" y="30" width="36" height="25" rx="9" fill="#bfa7ff" stroke="#fff3e2" stroke-width="2.5"/>',
    '<path d="M21 30v-7a11 11 0 0 1 22 0v2" stroke="#fff3e2" stroke-width="3" stroke-linecap="round"/>',
    '<path d="M32 38v8M28 44l4-3 4 3" stroke="#261e29" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    "</svg>"
  ].join("");

  const DIRECTIONS = {
    encrypt: {
      title: "给秘密，盖个猫印吧",
      intro: "把想藏的话交给 NekoSeal：一句普通话，变成一串谁都能带走、却只有钥匙能打开的 Base64。整个过程都在这枚网页里完成。",
      inputLabel: "明文 · 想说的话",
      outputLabel: "密文 · Base64 信封",
      placeholder: "在这里写下想藏起来的话…",
      actionLabel: "封印这句话",
      actionTitle: "封印（Ctrl + Enter）",
      caption: "点我封印",
      placeholderTitle: "秘密还没封印",
      placeholderHint: "写下想说的话，再按下中间的小猫印。",
      glyph: GLYPH_LOCK,
      idleStatus: "等待封印",
      tip: "每次封印都会换一枚 12 字节随机 nonce。同一句话封印两次，密文也会长得不一样。",
      heroCta: "去封印一句",
      heroChat: "锁好啦！",
      theme: "#f7f1e5",
      successToast: (bytes) => `已盖好猫印 · ${bytes} 字节的信封`
    },
    decrypt: {
      title: "把信封，还给那句话",
      intro: "粘贴一串 Base64 信封，NekoSeal 会读取开头的 key_id，在本机找到对应钥匙，再由 Web Crypto 把原文无损还原。",
      inputLabel: "密文 · Base64 信封",
      outputLabel: "明文 · 被解开的话",
      placeholder: "粘贴 Base64 密文，换行和空格会被忽略…",
      actionLabel: "解封这封信",
      actionTitle: "解封（Ctrl + Enter）",
      caption: "点我解封",
      placeholderTitle: "信封还没拆开",
      placeholderHint: "把收到的 Base64 整串粘贴进来，key_id 会自动匹配本机钥匙。",
      glyph: GLYPH_OPEN,
      idleStatus: "等待解封",
      tip: "解封时会在 Base64 里去空白，再按 key_id 找钥匙。每把钥匙编号只增不减，删掉的编号不会复用。",
      heroCta: "去解封一封信",
      heroChat: "咔嚓，打开啦！",
      theme: "#17131c",
      successToast: () => "咔嚓——原文一字不差地回来了"
    }
  };

  const state = {
    direction: "encrypt",
    drafts: { encrypt: "", decrypt: "" },
    keys: [],
    selectedKeyId: null,
    result: null,
    errorKind: null,
    busy: false,
    creatingKey: false,
    cryptoAvailable: false,
    modal: null,
    modalPreviousFocus: null,
    pendingDeleteId: null,
    keyReveal: null
  };

  let vault = null;
  let toastTimer = 0;
  let copyResetTimer = 0;
  let rawCopyResetTimer = 0;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function formatFingerprint(fp) {
    return String(fp).replace(/[^0-9a-f]/gi, "").replace(/(.{4})/g, "$1 ").trim();
  }

  function formatRawDisplay(hex) {
    return hex.replace(/(.{8})/g, "$1 ").trim();
  }

  function formatCreated(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "时间未知";
    const p = (v) => String(v).padStart(2, "0");
    return `${date.getFullYear()}.${p(date.getMonth() + 1)}.${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`;
  }

  function charCount(value) {
    return Array.from(value).length;
  }

  function byteLabel(bytes) {
    return `${bytes.toLocaleString("en-US")} B`;
  }

  function toast(message) {
    window.clearTimeout(toastTimer);
    refs.toast.textContent = message;
    refs.toast.classList.add("is-show");
    toastTimer = window.setTimeout(() => refs.toast.classList.remove("is-show"), 2600);
  }

  function setStatus(kind, text) {
    refs.status.className = "status" + (kind ? ` is-${kind}` : "");
    refs.statusText.textContent = text;
  }

  function resetCopyLabel() {
    window.clearTimeout(copyResetTimer);
    refs.copyLabel.textContent = "复制";
  }

  function resetRawCopyLabel() {
    window.clearTimeout(rawCopyResetTimer);
    refs.copyRawLabel.textContent = "复制 raw_key";
  }

  /* ---------- direction & copy ---------- */

  function applyDirectionCopy() {
    const copy = DIRECTIONS[state.direction];
    const decrypting = state.direction === "decrypt";
    refs.body.dataset.direction = state.direction;
    if (refs.themeColor) refs.themeColor.setAttribute("content", copy.theme);
    refs.studioTitleMain.textContent = copy.title;
    refs.studioIntro.textContent = copy.intro;
    refs.inputLabel.textContent = copy.inputLabel;
    refs.outputLabel.textContent = copy.outputLabel;
    refs.ioInput.placeholder = copy.placeholder;
    refs.actionBtn.setAttribute("aria-label", copy.actionLabel);
    refs.actionBtn.title = copy.actionTitle;
    refs.actionCaption.textContent = copy.caption;
    refs.studioTipText.textContent = copy.tip;
    refs.heroCtaText.textContent = copy.heroCta;
    refs.heroChatText.textContent = copy.heroChat;
    refs.tabEncrypt.classList.toggle("is-active", !decrypting);
    refs.tabDecrypt.classList.toggle("is-active", decrypting);
    refs.tabEncrypt.setAttribute("aria-selected", String(!decrypting));
    refs.tabDecrypt.setAttribute("aria-selected", String(decrypting));
    refs.encryptKeyPicker.hidden = decrypting;
    refs.decryptKeyNote.hidden = !decrypting;
    refs.ioInput.spellcheck = false;
  }

  function showIdlePlaceholder(statusText) {
    const copy = DIRECTIONS[state.direction];
    state.result = null;
    state.errorKind = null;
    refs.ioOutput.value = "";
    refs.outputCount.textContent = "0 个字符";
    refs.outputPlaceholder.hidden = false;
    refs.placeholderGlyph.className = "placeholder-glyph";
    refs.placeholderGlyph.innerHTML = copy.glyph;
    refs.placeholderTitle.textContent = copy.placeholderTitle;
    refs.placeholderHint.textContent = copy.placeholderHint;
    refs.placeholderAction.hidden = true;
    refs.placeholderAction.removeAttribute("data-action");
    refs.copyOutput.disabled = true;
    resetCopyLabel();
    setStatus("", statusText || copy.idleStatus);
  }

  function updateInputStats() {
    const value = refs.ioInput.value;
    refs.inputCount.textContent = `${charCount(value)} 个字符`;
    if (state.direction === "encrypt") {
      if (!seal || !seal.isWellFormed(value)) {
        refs.inputBytes.textContent = "UTF-8 · 含孤立代理项";
        return;
      }
      refs.inputBytes.textContent = `UTF-8 · ${byteLabel(seal.encodeText(value).length)}`;
    } else {
      const compact = value.replace(/\s+/g, "");
      refs.inputBytes.textContent = compact
        ? `Base64 · ${compact.length.toLocaleString("en-US")} 个有效字符`
        : "Base64 · 0 个有效字符";
    }
  }

  function setDirection(direction, options) {
    const opts = options || {};
    if (direction !== "encrypt" && direction !== "decrypt") return;
    if (state.modal || state.busy) return;
    if (direction === state.direction) return;

    const previousDirection = state.direction;
    state.drafts[previousDirection] = refs.ioInput.value;
    let carriedCipher = "";
    if (direction === "decrypt" && state.drafts.decrypt === "" &&
        state.result && state.result.mode === "encrypt") {
      carriedCipher = state.result.text;
      state.drafts.decrypt = carriedCipher;
    }

    state.direction = direction;
    refs.ioInput.value = state.drafts[direction];
    hideRawPanel(true);
    applyDirectionCopy();
    renderAnatomy(null);
    showIdlePlaceholder();
    updateInputStats();
    if (opts.announce !== false) {
      toast(direction === "encrypt" ? "回到封印台：把话藏进信封" : "来到解封台：把信封还原成人话");
    }
  }

  function clearAll() {
    if (state.busy || state.modal) return;
    state.drafts[state.direction] = "";
    refs.ioInput.value = "";
    hideRawPanel(true);
    renderAnatomy(null);
    showIdlePlaceholder();
    updateInputStats();
    toast("已清空输入与结果");
    refs.ioInput.focus({ preventScroll: true });
  }

  function onInputChange() {
    state.drafts[state.direction] = refs.ioInput.value;
    updateInputStats();
    if (state.result || state.errorKind !== null) {
      renderAnatomy(null);
      showIdlePlaceholder(state.direction === "encrypt"
        ? "输入已更新 · 等待重新封印"
        : "输入已更新 · 等待重新解封");
    }
    hideRawPanel(true);
  }

  /* ---------- keyring ---------- */

  function renderVaultNotice() {
    if (!vault) {
      refs.body.dataset.vault = "unavailable";
      refs.vaultNotice.classList.add("is-warning");
      refs.vaultNoticeText.textContent = "钥匙圈没能启动。请刷新页面，或换一个支持 IndexedDB 的现代浏览器。";
      return;
    }
    if (vault.persistent) {
      refs.body.dataset.vault = "persistent";
      refs.vaultNotice.classList.remove("is-warning");
      refs.vaultNoticeText.textContent = "钥匙圈保存在这台设备的浏览器里（IndexedDB）。这里只留不可导出的 CryptoKey 和公开指纹，raw_key 不落盘。";
    } else {
      refs.body.dataset.vault = "session";
      refs.vaultNotice.classList.add("is-warning");
      refs.vaultNoticeText.textContent = "这个浏览器现在只能把钥匙圈放在本次会话的内存里（IndexedDB 不可用）。刷新或关闭页面后钥匙会消失，请务必先抄好 raw_key！";
    }
  }

  function renderKeyPicker() {
    const select = refs.keySelect;
    select.replaceChildren();
    if (state.keys.length === 0) {
      const option = el("option", null, "还没有钥匙");
      option.value = "";
      select.append(option);
      select.disabled = true;
      return;
    }
    select.disabled = false;
    for (const key of state.keys) {
      const option = el("option", null, `#${key.id} · ${formatFingerprint(key.fingerprint)}`);
      option.value = String(key.id);
      select.append(option);
    }
    if (!state.keys.some((key) => key.id === state.selectedKeyId)) {
      state.selectedKeyId = state.keys[state.keys.length - 1].id;
    }
    select.value = String(state.selectedKeyId);
  }

  function renderKeys() {
    refs.keyCount.textContent = `${state.keys.length} 把钥匙`;
    if (state.keys.length === 0) {
      refs.keyList.innerHTML = [
        '<div class="key-empty">',
        '<span class="key-empty-icon" aria-hidden="true">🔑</span>',
        "<strong>钥匙圈还空空的</strong>",
        "<p>先让 NekoSeal 用系统的安全随机数生成一把 256 位钥匙。raw_key 只会在那一刻出现一次。</p>",
        '<button class="btn btn-primary btn-small" id="empty-new-key-btn" type="button">生成第一把钥匙</button>',
        "</div>"
      ].join("");
      return;
    }
    refs.keyList.innerHTML = state.keys.map((key) => {
      const selected = key.id === state.selectedKeyId;
      const fp = formatFingerprint(key.fingerprint);
      return [
        `<article class="key-card${selected ? " is-selected" : ""}" data-key-id="${key.id}">`,
        '<div class="key-card-top">',
        `<span class="key-id"><span>KEY</span><strong>#${key.id}</strong></span>`,
        `<span class="key-state"><i></i>${selected ? "封印使用中" : "待命中"}</span>`,
        "</div>",
        `<div class="key-fp"><span class="key-fp-label">指纹 · FINGERPRINT</span><code>${fp}</code></div>`,
        `<div class="key-meta"><span>AES-256-GCM · 256 bit</span><time datetime="${String(key.created)}">${formatCreated(key.created)}</time></div>`,
        '<div class="key-actions">',
        `<button class="use-key-btn" type="button" data-action="use-key" data-key-id="${key.id}" aria-pressed="${selected}">${selected ? "正在用这把封印" : "用它封印"}</button>`,
        `<button class="remove-key-btn" type="button" data-action="remove-key" data-key-id="${key.id}" aria-label="移除钥匙 #${key.id}">取下</button>`,
        "</div></article>"
      ].join("");
    }).join("");
  }

  function selectKey(id) {
    if (!vault || !vault.has(id)) return;
    if (state.selectedKeyId === id) {
      toast(`钥匙 #${id} 已经在用于封印`);
      return;
    }
    state.selectedKeyId = id;
    renderKeyPicker();
    renderKeys();
    toast(`已把钥匙 #${id} 设为封印钥匙`);
  }

  async function createNewKey() {
    if (state.creatingKey || state.busy) return null;
    if (!state.cryptoAvailable || !vault) {
      toast("当前环境不能安全生成密钥，请换用支持 Web Crypto 的现代浏览器。");
      return null;
    }
    state.creatingKey = true;
    refs.newKeyBtn.disabled = true;
    refs.newKeyBtn.setAttribute("aria-busy", "true");
    try {
      const created = await vault.addKey();
      state.keys = vault.list();
      state.selectedKeyId = created.meta.id;
      renderVaultNotice();
      renderKeys();
      renderKeyPicker();
      openKeyModal(created.meta, created.rawHex);
      return created.meta;
    } catch (error) {
      console.error("NekoSeal: key generation failed", error);
      let message = "生成钥匙时出了点问题，请刷新后重试。";
      if (error && error.code === "KEY_ID_EXHAUSTED") message = "钥匙编号用完了，清除本站数据后才能重新开始。";
      if (error && error.code === "CRYPTO_UNAVAILABLE") message = "当前环境不支持安全随机数与 Web Crypto，不能生成钥匙。";
      toast(message);
      return null;
    } finally {
      state.creatingKey = false;
      refs.newKeyBtn.disabled = !state.cryptoAvailable;
      refs.newKeyBtn.removeAttribute("aria-busy");
    }
  }

  function openKeyModal(meta, rawHex) {
    state.keyReveal = { meta, rawHex };
    refs.newKeyId.textContent = `#${meta.id}`;
    refs.newKeyFp.textContent = formatFingerprint(meta.fingerprint);
    refs.rawKeyValue.textContent = formatRawDisplay(rawHex);
    resetRawCopyLabel();
    refs.keyModalFootnote.textContent = vault && vault.persistent
      ? "关闭后 raw_key 会立即从页面上抹掉，不会保存在网页里。"
      : "本次会话只能把钥匙留在内存里；关掉页面后它就消失了，请务必先抄好 raw_key。";
    refs.keyModal.hidden = false;
    showModal("key", refs.keyModalDone);
  }

  function closeKeyModal(done) {
    if (state.modal !== "key") return;
    const hadKey = Boolean(state.keyReveal);
    refs.keyModal.hidden = true;
    refs.rawKeyValue.textContent = "";
    refs.newKeyId.textContent = "—";
    refs.newKeyFp.textContent = "—";
    resetRawCopyLabel();
    state.keyReveal = null;
    hideModal("key");
    if (hadKey) {
      toast(done ? "钥匙已收进本机钥匙圈，raw_key 已从页面抹掉" : "窗口已关闭，raw_key 已从页面上抹掉");
    }
  }

  function openDeleteModal(id) {
    const key = state.keys.find((item) => item.id === id);
    if (!key) return;
    state.pendingDeleteId = id;
    refs.deleteTitle.textContent = `要取下 #${id} 这把钥匙吗？`;
    refs.deleteDesc.textContent = `#${id} · 指纹 ${formatFingerprint(key.fingerprint)}。取下后，本机就再也找不到这把钥匙；用它封好的密文，只能靠你备份的 raw_key 解封。此操作不可撤销。`;
    refs.deleteModal.hidden = false;
    showModal("delete", refs.deleteCancel);
  }

  function closeDeleteModal() {
    if (state.modal !== "delete") return;
    refs.deleteModal.hidden = true;
    state.pendingDeleteId = null;
    hideModal("delete");
  }

  async function confirmDelete() {
    if (state.modal !== "delete" || state.pendingDeleteId === null) return;
    const id = state.pendingDeleteId;
    if (!vault) return;
    refs.deleteConfirm.disabled = true;
    refs.deleteCancel.disabled = true;
    refs.deleteConfirm.textContent = "正在移除…";
    try {
      const removed = await vault.remove(id);
      state.keys = vault.list();
      if (state.selectedKeyId === id) {
        state.selectedKeyId = state.keys.length ? state.keys[state.keys.length - 1].id : null;
      }
      renderKeys();
      renderKeyPicker();
      refs.deleteModal.hidden = true;
      state.pendingDeleteId = null;
      hideModal("delete", refs.newKeyBtn);
      toast(removed ? `钥匙 #${id} 已取下 · 这个编号不会再用` : "这把钥匙已经不在钥匙圈里了");
    } catch (error) {
      console.error("NekoSeal: key removal failed", error);
      toast("移除钥匙时出了点问题，请刷新后重试。");
      hideModal("delete");
    } finally {
      refs.deleteConfirm.disabled = false;
      refs.deleteCancel.disabled = false;
      refs.deleteConfirm.textContent = "确认移除";
    }
  }

  /* ---------- modals & focus ---------- */

  function showModal(name, focusTarget) {
    state.modalPreviousFocus = document.activeElement instanceof HTMLElement && document.activeElement.isConnected
      ? document.activeElement
      : refs.newKeyBtn;
    state.modal = name;
    refs.body.classList.add("modal-open");
    window.setTimeout(() => {
      if (state.modal === name && focusTarget) focusTarget.focus({ preventScroll: true });
    }, 0);
  }

  function hideModal(name, fallback) {
    if (state.modal === name) state.modal = null;
    if (state.modal) return;
    refs.body.classList.remove("modal-open");
    const previous = state.modalPreviousFocus;
    state.modalPreviousFocus = null;
    const target = previous && previous.isConnected ? previous : (fallback || refs.newKeyBtn);
    window.setTimeout(() => {
      if (target && target.isConnected) target.focus({ preventScroll: true });
    }, 0);
  }

  function focusableInside(root) {
    const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(root.querySelectorAll(selector)).filter((node) =>
      node.getClientRects().length > 0 && node.getAttribute("aria-hidden") !== "true"
    );
  }

  function onDocumentKeydown(event) {
    if (!state.modal) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (state.modal === "key") closeKeyModal(false);
      else if (state.modal === "delete") closeDeleteModal();
      return;
    }
    if (event.key !== "Tab") return;
    const root = state.modal === "key" ? refs.keyModal : refs.deleteModal;
    const items = focusableInside(root);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------- raw_key fallback ---------- */

  function clearRawError() {
    refs.rawKeyError.hidden = true;
    refs.rawKeyError.textContent = "";
    refs.rawKeyInput.removeAttribute("aria-invalid");
  }

  function showRawError(message) {
    refs.rawKeyError.textContent = message;
    refs.rawKeyError.hidden = false;
    refs.rawKeyInput.setAttribute("aria-invalid", "true");
  }

  function showRawPanel(focusInput) {
    refs.rawKeyPanel.hidden = false;
    clearRawError();
    if (focusInput) {
      const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      refs.rawKeyPanel.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      window.setTimeout(() => refs.rawKeyInput.focus({ preventScroll: true }), 0);
    }
  }

  function hideRawPanel(clearInput) {
    refs.rawKeyPanel.hidden = true;
    clearRawError();
    if (clearInput) refs.rawKeyInput.value = "";
  }

  /* ---------- anatomy ---------- */

  function clearAnatomy() {
    refs.anatomyEmpty.hidden = false;
    refs.anatomyContent.hidden = true;
    refs.anatomySummary.textContent = "等你封印或解封一条消息";
    refs.segmentBar.replaceChildren();
    refs.segmentCards.replaceChildren();
    refs.anatomySource.replaceChildren();
    refs.anatomyFoot.replaceChildren();
  }

  function buildSegCard(type, name, size, value, note) {
    const card = el("div", `seg-card type-${type}`);
    const head = el("div", "seg-card-head");
    head.append(el("strong", null, name), el("span", null, size));
    card.append(head, el("span", "seg-card-value", value), el("span", "seg-card-note", note));
    return card;
  }

  function renderAnatomy(envelope, info) {
    if (!envelope) {
      clearAnatomy();
      return;
    }
    const meta = info || {};
    const n = envelope.ciphertextBytes;
    const total = envelope.totalBytes;
    const mode = meta.mode || "inspect";
    const modeLabel = mode === "encrypt" ? "新信封" : mode === "decrypt" ? "已解封 · 信封" : "收到的信封";

    refs.anatomyEmpty.hidden = true;
    refs.anatomyContent.hidden = false;
    refs.anatomySummary.textContent = `${modeLabel} · ${total} 字节 · key #${envelope.keyId}`;

    refs.anatomySource.replaceChildren();
    let sourceText;
    if (mode === "encrypt" && Number.isInteger(meta.plainBytes)) {
      sourceText = `刚刚封印的内容 · 原文 ${meta.plainBytes} B → 密文 ${n} B → 整封信封 ${total} B`;
    } else if (mode === "decrypt" && Number.isInteger(meta.plainBytes)) {
      sourceText = `刚刚解封的内容 · 密文 ${n} B → 原文 ${meta.plainBytes} B → 整封信封 ${total} B`;
    } else {
      sourceText = `收到的信封 · 密文 ${n} B + 认证标签 16 B + 固定头 16 B = 整封信封 ${total} B`;
    }
    if (meta.usedRaw) sourceText += " · raw_key 临时解封（未写入钥匙圈）";
    refs.anatomySource.append(el("strong", null, sourceText));

    refs.segmentBar.replaceChildren();
    const segments = [
      { cls: "c-key", label: "ID", bytes: 4, title: `key_id · 4 字节 · #${envelope.keyId}` },
      { cls: "c-nonce", label: "N", bytes: 12, title: "nonce · 12 字节" },
      { cls: "c-secret", label: "C", bytes: n, title: `ciphertext · ${n} 字节` },
      { cls: "c-tag", label: "T", bytes: 16, title: "tag · 16 字节" }
    ];
    for (const seg of segments) {
      const bar = el("div", `seg ${seg.cls}`, seg.label);
      bar.style.flexGrow = String(Math.max(seg.bytes, 0.25));
      bar.style.flexBasis = "0px";
      bar.title = seg.title;
      refs.segmentBar.append(bar);
    }

    refs.segmentCards.replaceChildren();
    refs.segmentCards.append(
      buildSegCard("key", "key_id", "4 B · 大端", `0x${envelope.keyId.toString(16).padStart(8, "0")}`,
        `十进制的 #${envelope.keyId}，用来寻找本机钥匙；它只是寻址编号，不是秘密。`),
      buildSegCard("nonce", "nonce", "12 B · 随机", seal.bytesToHex(envelope.nonce),
        "每次封印都会重新随机抽取，同一句话封两次也不会复用。"),
      buildSegCard("secret", "ciphertext", `${byteLabel(n)}`,
        n === 0 ? "（空）" : seal.bytesToHex(envelope.ciphertext.slice(0, 24)) + (n > 24 ? "…" : ""),
        n === 0
          ? "原文是 0 字节，所以这里什么也没有；GCM 仍然认证了整只信封。"
          : `AES-256-GCM 密文，长度等于原文的 UTF-8 字节数。${n > 24 ? "这里只预览前 24 字节。" : ""}`),
      buildSegCard("tag", "tag", "16 B · 认证", seal.bytesToHex(envelope.tag),
        "认证标签：密文、nonce、tag 任一被改动，解封都会认证失败。")
    );

    refs.anatomyFoot.replaceChildren();
    const sum = el("strong", null, `4 + 12 + ${n} + 16 = ${total} 字节`);
    refs.anatomyFoot.append(sum, "：整串 Base64 解码后就是上面这些字节。Base64 只是打包，真正的保密来自 AES-256-GCM。");
  }

  /* ---------- encrypt / decrypt ---------- */

  function beginBusy(text) {
    state.busy = true;
    state.result = null;
    state.errorKind = null;
    refs.ioOutput.value = "";
    refs.outputCount.textContent = "0 个字符";
    refs.outputPlaceholder.hidden = true;
    refs.placeholderAction.hidden = true;
    refs.copyOutput.disabled = true;
    resetCopyLabel();
    renderAnatomy(null);
    refs.actionBtn.disabled = true;
    refs.actionBtn.classList.add("is-busy");
    refs.tabEncrypt.disabled = true;
    refs.tabDecrypt.disabled = true;
    refs.clearBtn.disabled = true;
    setStatus("busy", text);
  }

  function finishBusy() {
    state.busy = false;
    refs.actionBtn.disabled = !state.cryptoAvailable;
    refs.actionBtn.classList.remove("is-busy");
    refs.tabEncrypt.disabled = false;
    refs.tabDecrypt.disabled = false;
    refs.clearBtn.disabled = false;
  }

  function showSuccess(result, statusText) {
    state.result = result;
    state.errorKind = null;
    refs.ioOutput.value = result.text;
    refs.outputCount.textContent = `${charCount(result.text)} 个字符`;
    refs.placeholderAction.hidden = true;
    refs.placeholderAction.removeAttribute("data-action");
    if (result.text.length === 0) {
      refs.outputPlaceholder.hidden = false;
      refs.placeholderGlyph.className = "placeholder-glyph is-empty";
      refs.placeholderGlyph.textContent = "✓";
      refs.placeholderTitle.textContent = "解封成功，里面是一句空话";
      refs.placeholderHint.textContent = "原文确实是 0 字节的空字符串。认证已经通过，不是没有解开。";
    } else {
      refs.outputPlaceholder.hidden = true;
    }
    refs.copyOutput.disabled = false;
    resetCopyLabel();
    setStatus("success", statusText);
  }

  function showError(title, hint, statusText, options) {
    const opts = options || {};
    state.result = null;
    state.errorKind = opts.kind || "error";
    refs.ioOutput.value = "";
    refs.outputCount.textContent = "0 个字符";
    refs.copyOutput.disabled = true;
    resetCopyLabel();
    refs.outputPlaceholder.hidden = false;
    refs.placeholderGlyph.className = "placeholder-glyph is-error";
    refs.placeholderGlyph.textContent = "!";
    refs.placeholderTitle.textContent = title;
    refs.placeholderHint.textContent = hint;
    if (opts.action) {
      refs.placeholderAction.hidden = false;
      refs.placeholderAction.textContent = opts.action.label;
      refs.placeholderAction.dataset.action = opts.action.kind;
    } else {
      refs.placeholderAction.hidden = true;
      refs.placeholderAction.removeAttribute("data-action");
    }
    setStatus("error", statusText);
  }

  function describeError(error, phase) {
    const code = error && typeof error.code === "string" ? error.code : "";
    if (code === "BASE64") {
      return {
        title: "这封信的 Base64 读不懂",
        hint: "可能混进了非 Base64 字符，或者复制时少了结尾的 = 与个别字符。请重新复制完整密文。",
        status: "解封失败 · Base64 格式不对"
      };
    }
    if (code === "TOO_SHORT") {
      return {
        title: "信封太短了，还没装齐",
        hint: "一只信封至少要有 4 字节 key_id、12 字节 nonce 和 16 字节 tag。看起来密文没有复制完整。",
        status: "解封失败 · 信封不完整"
      };
    }
    if (code === "INVALID_UTF8") {
      return {
        title: "原文不是合法的 UTF-8",
        hint: "信封通过了认证，但里面不是能无损还原的 UTF-8 文本。这份数据可能来自别的程序。",
        status: "解封失败 · 原文编码异常"
      };
    }
    if (code === "AUTH_FAILED") {
      return {
        title: "认证失败，原文没有被放出来",
        hint: "钥匙不对，或者 nonce、密文、tag 被改动过。GCM 不会在认证失败时放出半个字。也可以输入 raw_key 排查是否是钥匙编号对错了。",
        status: "解封失败 · 认证未通过",
        kind: "auth-failed",
        action: { label: "用 raw_key 再试一次", kind: "raw" }
      };
    }
    if (code === "INVALID_TEXT") {
      return {
        title: "这句话里有无法无损保存的字符",
        hint: "输入里有孤立的 UTF-16 代理项，UTF-8 不能编码它。请删掉那个异常字符，或重新输入这句话。",
        status: "封印失败 · 文本编码异常"
      };
    }
    if (code === "KEY_ID_EXHAUSTED") {
      return {
        title: "钥匙编号用完了",
        hint: "这几乎不可能发生：本机已经生成了 2³²−1 把钥匙。清除本站数据后可以重新开始。",
        status: "钥匙圈已满"
      };
    }
    if (phase === "encrypt" && (code === "ENCRYPT_FAILED" || code === "CRYPTO_FAILED")) {
      return {
        title: "封印没有完成",
        hint: "浏览器拒绝了这次加密操作。请确认页面运行在 HTTPS 或 localhost 的安全上下文里，再刷新重试。",
        status: "封印失败 · 加密器异常"
      };
    }
    if (code === "CRYPTO_UNAVAILABLE" || code === "INVALID_KEY_LENGTH") {
      return {
        title: "这个环境暂时不能完成加密",
        hint: "NekoSeal 需要支持 Web Crypto 的现代浏览器，并通过 HTTPS 或 localhost 打开。页面没有上传任何文字，也没有降级成不安全的算法。",
        status: "无法调用 Web Crypto"
      };
    }
    console.error("NekoSeal: unexpected operation failure", error);
    return {
      title: "出现了一个没预料到的小故障",
      hint: "操作没有完成，请刷新页面后再试。你的原文和钥匙没有被上传。",
      status: phase === "encrypt" ? "封印失败 · 未知错误" : "解封失败 · 未知错误"
    };
  }

  function handleOperationError(error, phase, envelope) {
    const info = describeError(error, phase);
    showError(info.title, info.hint, info.status, { kind: info.kind, action: info.action });
  }

  async function runEncrypt() {
    let keyId = state.selectedKeyId;
    if (!keyId || !vault || !vault.has(keyId)) {
      const created = await createNewKey();
      if (!created) return;
      keyId = state.selectedKeyId;
    }
    const cryptoKey = vault.getCryptoKey(keyId);
    if (!cryptoKey) {
      showError("这把钥匙暂时打不开", "钥匙圈里找不到选中的密钥。请在下方重新生成一把钥匙再试。", "封印失败 · 钥匙不可用");
      return;
    }
    const plaintext = refs.ioInput.value;
    beginBusy("正在封印…");
    try {
      const ciphertext = await seal.encryptText(plaintext, keyId, cryptoKey);
      const envelope = seal.unpackCiphertext(ciphertext);
      const plainBytes = seal.encodeText(plaintext).length;
      state.result = {
        mode: "encrypt",
        text: ciphertext,
        envelope,
        plainBytes,
        usedRaw: false
      };
      showSuccess(state.result, `封印成功 · ${envelope.totalBytes} B 信封 · key #${keyId}`);
      renderAnatomy(envelope, { mode: "encrypt", plainBytes });
      hideRawPanel(true);
      toast(plaintext.length === 0
        ? "空句子也封好啦：里面只有随机 nonce、认证标签和 key_id。"
        : DIRECTIONS.encrypt.successToast(envelope.totalBytes));
    } catch (error) {
      handleOperationError(error, "encrypt", null);
    } finally {
      finishBusy();
    }
  }

  async function runDecrypt(keyOverride, keyInfo) {
    const raw = refs.ioInput.value;
    if (raw.trim() === "") {
      renderAnatomy(null);
      showError("先把信封放进左边吧", "在输入框粘贴一整串 Base64 密文，再点中间的小印章。", "还没有密文可解封", { kind: "empty" });
      return;
    }
    beginBusy("正在解封…");
    let envelope = null;
    try {
      envelope = seal.unpackCiphertext(raw);
      renderAnatomy(envelope, { mode: "inspect" });
      const cryptoKey = keyOverride || vault.getCryptoKey(envelope.keyId);
      if (!cryptoKey) {
        showError(
          "钥匙圈里没有这把钥匙",
          `这封信的 key_id 是 #${envelope.keyId}，但本机钥匙圈里没有它。可以回到原设备解封，或输入它的 64 位十六进制 raw_key 临时解封。`,
          `缺少钥匙 #${envelope.keyId}`,
          { kind: "missing-key", action: { label: "用 raw_key 临时解封", kind: "raw" } }
        );
        return;
      }
      const result = await seal.decryptText(raw, cryptoKey);
      const plainBytes = seal.encodeText(result.text).length;
      state.result = {
        mode: "decrypt",
        text: result.text,
        envelope: result.envelope,
        plainBytes,
        usedRaw: Boolean(keyOverride),
        keyFingerprint: keyInfo ? keyInfo.fingerprint : null
      };
      showSuccess(state.result, keyOverride
        ? "解封成功 · raw_key 认证通过"
        : `解封成功 · key #${envelope.keyId} · 原文已还原`);
      renderAnatomy(result.envelope, { mode: "decrypt", plainBytes, usedRaw: Boolean(keyOverride) });
      hideRawPanel(true);
      toast(keyOverride
        ? `已用 raw_key 解封 · 指纹 ${formatFingerprint(keyInfo.fingerprint)} · 未写入钥匙圈`
        : DIRECTIONS.decrypt.successToast());
    } catch (error) {
      handleOperationError(error, "decrypt", envelope);
    } finally {
      finishBusy();
    }
  }

  async function runHeroAction() {
    if (state.busy || state.modal) return;
    if (!state.cryptoAvailable || !vault) {
      const code = state.cryptoAvailable ? "CRYPTO_FAILED" : "CRYPTO_UNAVAILABLE";
      const error = seal ? new seal.SealError(code, "当前环境无法使用 Web Crypto。") : { code: "CRYPTO_UNAVAILABLE" };
      const info = describeError(error, state.direction);
      showError(info.title, info.hint, info.status, { kind: info.kind });
      return;
    }
    if (state.direction === "encrypt") await runEncrypt();
    else await runDecrypt();
  }

  async function handleRawDecrypt() {
    if (state.busy || state.modal) return;
    let rawBytes;
    let cryptoKey;
    let fp;
    try {
      rawBytes = seal.parseRawKeyHex(refs.rawKeyInput.value);
    } catch (error) {
      showRawError(error.message || "raw_key 应为 64 位十六进制字符。");
      refs.rawKeyInput.focus({ preventScroll: true });
      return;
    }
    clearRawError();
    try {
      cryptoKey = await seal.importAesKey(rawBytes, false);
      fp = await seal.fingerprint(rawBytes);
    } catch (error) {
      showRawError((error && error.message) || "这把 raw_key 暂时无法导入，请检查后重试。");
      return;
    }
    refs.rawKeyInput.value = "";
    hideRawPanel(true);
    await runDecrypt(cryptoKey, { fingerprint: fp });
  }

  /* ---------- clipboard ---------- */

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Permission denied or an unfocused document: try the selection fallback.
      }
    }
    const scratch = document.createElement("textarea");
    scratch.value = text;
    scratch.setAttribute("readonly", "");
    scratch.style.position = "fixed";
    scratch.style.top = "0";
    scratch.style.left = "-9999px";
    scratch.style.opacity = "0";
    document.body.appendChild(scratch);
    scratch.focus();
    scratch.select();
    scratch.setSelectionRange(0, text.length);
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (_) {
      copied = false;
    }
    scratch.remove();
    return copied;
  }

  async function copyOutput() {
    if (!state.result || state.busy) return;
    const wasCipher = state.result.mode === "encrypt";
    const ok = await copyText(state.result.text);
    if (!ok) {
      toast("复制没有成功，请选中右侧文本手动复制。");
      return;
    }
    window.clearTimeout(copyResetTimer);
    refs.copyLabel.textContent = "已复制 ✓";
    copyResetTimer = window.setTimeout(() => {
      refs.copyLabel.textContent = "复制";
    }, 1800);
    toast(wasCipher ? "密文信封已复制，把它带走吧" : "原文已复制，别贴错地方哦");
  }

  async function copyRawKey() {
    if (!state.keyReveal) return;
    const ok = await copyText(state.keyReveal.rawHex);
    if (!ok) {
      toast("复制没有成功，请手动选中 raw_key 抄写。");
      return;
    }
    window.clearTimeout(rawCopyResetTimer);
    refs.copyRawLabel.textContent = "已复制 ✓ 收好它";
    rawCopyResetTimer = window.setTimeout(() => {
      refs.copyRawLabel.textContent = "复制 raw_key";
    }, 1800);
    toast("raw_key 已复制，请放进只有你知道的安全地方");
  }

  /* ---------- events & boot ---------- */

  function bindEvents() {
    refs.tabEncrypt.addEventListener("click", () => setDirection("encrypt"));
    refs.tabDecrypt.addEventListener("click", () => setDirection("decrypt"));
    refs.keySelect.addEventListener("change", () => {
      const id = Number(refs.keySelect.value);
      if (Number.isInteger(id) && vault && vault.has(id)) {
        state.selectedKeyId = id;
        renderKeys();
        renderKeyPicker();
      }
    });
    refs.ioInput.addEventListener("input", onInputChange);
    refs.ioInput.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        runHeroAction();
      }
    });
    refs.actionBtn.addEventListener("click", runHeroAction);
    refs.clearBtn.addEventListener("click", clearAll);
    refs.copyOutput.addEventListener("click", copyOutput);
    refs.rawKeySubmit.addEventListener("click", handleRawDecrypt);
    refs.rawKeyCancel.addEventListener("click", () => {
      hideRawPanel(true);
      refs.ioInput.focus({ preventScroll: true });
    });
    refs.rawKeyInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        handleRawDecrypt();
      }
    });
    refs.rawKeyInput.addEventListener("input", clearRawError);

    refs.placeholderAction.addEventListener("click", () => {
      if (refs.placeholderAction.dataset.action === "raw") showRawPanel(true);
      else refs.ioInput.focus({ preventScroll: true });
    });

    document.getElementById("examples").addEventListener("click", (event) => {
      const button = event.target.closest("[data-example]");
      if (!button || state.busy) return;
      refs.ioInput.value = button.dataset.example;
      onInputChange();
      refs.ioInput.focus({ preventScroll: true });
      refs.ioInput.setSelectionRange(refs.ioInput.value.length, refs.ioInput.value.length);
    });

    refs.newKeyBtn.addEventListener("click", () => { createNewKey(); });
    refs.keyList.addEventListener("click", (event) => {
      if (event.target.closest("#empty-new-key-btn")) {
        createNewKey();
        return;
      }
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const id = Number(button.dataset.keyId);
      if (!Number.isInteger(id) || !vault || !vault.has(id)) return;
      if (button.dataset.action === "use-key") {
        selectKey(id);
      } else if (button.dataset.action === "remove-key") {
        openDeleteModal(id);
      }
    });

    refs.keyModalX.addEventListener("click", () => closeKeyModal(false));
    refs.keyModalDone.addEventListener("click", () => closeKeyModal(true));
    refs.keyModal.querySelector(".modal-backdrop").addEventListener("click", () => closeKeyModal(false));
    refs.copyRawKey.addEventListener("click", copyRawKey);
    refs.deleteCancel.addEventListener("click", closeDeleteModal);
    refs.deleteConfirm.addEventListener("click", confirmDelete);
    refs.deleteModal.querySelector(".modal-backdrop").addEventListener("click", closeDeleteModal);
    document.addEventListener("keydown", onDocumentKeydown);
  }

  async function init() {
    if (!seal || !Vault) {
      refs.body.dataset.vault = "unavailable";
      refs.vaultNotice.classList.add("is-warning");
      refs.vaultNoticeText.textContent = "核心脚本没有加载成功。请确认 assets/seal.js 与 assets/vault.js 和本页面放在一起，然后刷新。";
      refs.newKeyBtn.disabled = true;
      refs.actionBtn.disabled = true;
      refs.keyCount.textContent = "0 把钥匙";
      refs.keyList.innerHTML = '<div class="key-empty"><span class="key-empty-icon" aria-hidden="true">!</span><strong>钥匙圈没能启动</strong><p>缺少必要的脚本文件，请重新下载完整项目后再打开。</p></div>';
      return;
    }
    state.cryptoAvailable = Boolean(
      window.crypto && window.crypto.subtle && window.crypto.getRandomValues &&
      typeof window.crypto.subtle.encrypt === "function" &&
      typeof window.crypto.subtle.decrypt === "function"
    );
    if (!state.cryptoAvailable) {
      renderVaultNotice();
      refs.body.dataset.vault = "unavailable";
      refs.vaultNotice.classList.add("is-warning");
      refs.vaultNoticeText.textContent = "这个页面现在不能调用 Web Crypto（需要 HTTPS 或 localhost，并使用现代浏览器）。原文不会被上传，也不会被降级成不安全的加密。";
      refs.newKeyBtn.disabled = true;
      refs.actionBtn.disabled = true;
      refs.keyCount.textContent = "0 把钥匙";
      refs.keyList.innerHTML = '<div class="key-empty"><span class="key-empty-icon" aria-hidden="true">!</span><strong>当前环境不支持 Web Crypto</strong><p>请通过 HTTPS 或 localhost 打开 NekoSeal，或在浏览器设置中允许本站使用 JavaScript。没有安全随机数和 AES-GCM，就不能生成可靠的密钥。</p></div>';
      applyDirectionCopy();
      updateInputStats();
      showIdlePlaceholder();
      renderAnatomy(null);
      setStatus("error", "无法调用 Web Crypto · 请改用 HTTPS 或 localhost");
      return;
    }

    try {
      vault = new Vault();
      await vault.init();
    } catch (error) {
      console.error("NekoSeal: vault initialization failed", error);
      vault = null;
    }
    state.keys = vault ? vault.list() : [];
    state.selectedKeyId = state.keys.length ? state.keys[state.keys.length - 1].id : null;
    renderVaultNotice();
    renderKeys();
    renderKeyPicker();
    applyDirectionCopy();
    updateInputStats();
    showIdlePlaceholder();
    renderAnatomy(null);
  }

  bindEvents();
  init();
})();
