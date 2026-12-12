// Client-side AES-256-GCM + PBKDF2-SHA256 decryption for /secret/.
// Passphrase and decrypted HTML live strictly in memory and are wiped on lock/unload.

(() => {
  const room = document.querySelector("[data-secret-room]");
  if (!room) return;

  const vaultUrl = room.dataset.vaultUrl || "/secret/vault.json";
  const badge = room.querySelector("[data-secret-badge]");
  const lockBtn = room.querySelector("[data-secret-lock]");
  const gate = room.querySelector("[data-secret-gate]");
  const form = room.querySelector("[data-secret-form]");
  const input = room.querySelector("#secret-key");
  const eyeBtn = room.querySelector("[data-secret-eye]");
  const submitBtn = room.querySelector("[data-secret-submit]");
  const statusEl = room.querySelector("[data-secret-status]");
  const contentWrap = room.querySelector("[data-secret-content]");
  const titleEl = room.querySelector("[data-secret-title]");
  const updatedEl = room.querySelector("[data-secret-updated]");
  const bodyEl = room.querySelector("[data-secret-body]");

  if (!form || !input || !submitBtn || !statusEl || !gate || !contentWrap || !bodyEl) return;

  const b64ToBytes = (b64) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  };

  let cachedVault = null;

  const loadVault = async () => {
    if (cachedVault) return cachedVault;
    const res = await fetch(vaultUrl, { cache: "no-store" });
    if (res.status === 404) {
      throw new Error("NOT_SEALED");
    }
    if (!res.ok) {
      throw new Error("FETCH_FAILED");
    }
    const data = await res.json();
    if (!data || data.v !== 1 || !data.salt || !data.iv || !data.ct) {
      throw new Error("INVALID_VAULT");
    }
    cachedVault = data;
    return data;
  };

  const decryptVault = async (vault, passphrase) => {
    const enc = new TextEncoder();
    const baseKey = await window.crypto.subtle.importKey(
      "raw",
      enc.encode(passphrase),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    const aesKey = await window.crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: b64ToBytes(vault.salt),
        iterations: Number(vault.iterations) || 600000,
        hash: "SHA-256",
      },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64ToBytes(vault.iv) },
      aesKey,
      b64ToBytes(vault.ct)
    );
    return JSON.parse(new TextDecoder().decode(plainBuf));
  };

  const lockRoom = () => {
    if (titleEl) titleEl.textContent = "";
    if (updatedEl) updatedEl.textContent = "";
    bodyEl.innerHTML = "";
    contentWrap.hidden = true;
    gate.hidden = false;
    if (lockBtn) lockBtn.hidden = true;
    if (badge) badge.textContent = "PRIVATE ROOM // LOCKED";
    input.value = "";
    input.type = "password";
    if (eyeBtn) {
      eyeBtn.textContent = "显示";
      eyeBtn.setAttribute("aria-pressed", "false");
    }
    statusEl.textContent = "";
    input.focus();
  };

  if (eyeBtn) {
    eyeBtn.addEventListener("click", () => {
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      eyeBtn.textContent = showing ? "显示" : "隐藏";
      eyeBtn.setAttribute("aria-pressed", String(!showing));
      eyeBtn.setAttribute("aria-label", showing ? "显示密钥" : "隐藏密钥");
    });
  }

  if (lockBtn) {
    lockBtn.addEventListener("click", lockRoom);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const passphrase = input.value;
    if (!passphrase) return;

    if (!window.crypto || !window.crypto.subtle) {
      statusEl.textContent = "当前环境不支持安全解密（请通过 HTTPS 或 localhost 访问）。";
      return;
    }

    submitBtn.disabled = true;
    statusEl.textContent = "验证中…";

    try {
      const vault = await loadVault();
      const payload = await decryptVault(vault, passphrase);

      if (titleEl) titleEl.textContent = payload.title || "秘密房间";
      if (updatedEl) {
        updatedEl.textContent = payload.updatedAt ? `更新于 ${payload.updatedAt}` : "";
        updatedEl.hidden = !payload.updatedAt;
      }
      bodyEl.innerHTML = payload.html || "";

      input.value = "";
      statusEl.textContent = "";
      gate.hidden = true;
      contentWrap.hidden = false;
      if (lockBtn) lockBtn.hidden = false;
      if (badge) badge.textContent = "PRIVATE ROOM // UNLOCKED";
    } catch (err) {
      if (err && err.message === "NOT_SEALED") {
        statusEl.textContent = "房间尚未封存内容。";
      } else if (err && (err.message === "FETCH_FAILED" || err.message === "INVALID_VAULT")) {
        statusEl.textContent = "无法读取加密档案，请稍后再试。";
      } else {
        statusEl.textContent = "密钥错误，无法开启。";
        input.select();
      }
    } finally {
      submitBtn.disabled = false;
    }
  });

  window.addEventListener("pagehide", () => {
    if (bodyEl) bodyEl.innerHTML = "";
  });

  input.focus();
})();
