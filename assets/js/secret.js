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
  const doorsWrap = room.querySelector("[data-secret-doors]");
  const doorBtns = Array.from(room.querySelectorAll("[data-secret-door]"));
  const contentWrap = room.querySelector("[data-secret-content]");
  const backBtn = room.querySelector("[data-secret-back]");
  const titleEl = room.querySelector("[data-secret-title]");
  const updatedEl = room.querySelector("[data-secret-updated]");
  const bodyEl = room.querySelector("[data-secret-body]");

  if (!form || !input || !submitBtn || !statusEl || !gate || !doorsWrap || !contentWrap || !bodyEl) return;

  const ROOM_LABELS = { diary: "日记", goals: "目标" };
  const emptyRoom = (id) => ({
    title: ROOM_LABELS[id],
    updatedAt: "",
    html: '<p class="secret-empty">这扇门后还没有内容。</p>',
  });

  const b64ToBytes = (b64) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  };

  let cachedVault = null;
  let decryptedRooms = null;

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

  const normalizeRooms = (payload) => {
    // Multi-room payload: { rooms: { diary, goals } }
    if (payload && payload.rooms && typeof payload.rooms === "object") {
      const rooms = {};
      for (const id of Object.keys(ROOM_LABELS)) {
        const item = payload.rooms[id];
        if (item && typeof item.html === "string") {
          rooms[id] = {
            title: item.title || ROOM_LABELS[id],
            updatedAt: item.updatedAt || "",
            html: item.html,
          };
        } else {
          rooms[id] = emptyRoom(id);
        }
      }
      return rooms;
    }
    // Backward compatibility with legacy single-room vaults: expose as diary.
    if (payload && typeof payload.html === "string") {
      return {
        diary: {
          title: payload.title || ROOM_LABELS.diary,
          updatedAt: payload.updatedAt || "",
          html: payload.html,
        },
        goals: emptyRoom("goals"),
      };
    }
    return null;
  };

  const fillDoorMeta = () => {
    for (const btn of doorBtns) {
      const id = btn.dataset.secretDoor;
      const meta = room.querySelector(`[data-secret-door-meta="${id}"]`);
      const data = decryptedRooms && decryptedRooms[id];
      if (meta) {
        meta.textContent = data ? (data.updatedAt ? `更新于 ${data.updatedAt}` : "已封存") : "";
      }
      btn.disabled = !data;
    }
  };

  const clearContent = () => {
    if (titleEl) titleEl.textContent = "";
    if (updatedEl) {
      updatedEl.textContent = "";
      updatedEl.hidden = true;
    }
    bodyEl.innerHTML = "";
  };

  const showDoors = () => {
    clearContent();
    contentWrap.hidden = true;
    gate.hidden = true;
    doorsWrap.hidden = false;
    if (lockBtn) lockBtn.hidden = false;
    if (badge) badge.textContent = "PRIVATE ROOM // UNLOCKED";
    fillDoorMeta();
    const first = doorBtns.find((btn) => !btn.disabled);
    if (first) first.focus();
  };

  const openDoor = (id) => {
    const data = decryptedRooms && decryptedRooms[id];
    if (!data) return;
    if (titleEl) titleEl.textContent = data.title || ROOM_LABELS[id] || "秘密房间";
    if (updatedEl) {
      updatedEl.textContent = data.updatedAt ? `更新于 ${data.updatedAt}` : "";
      updatedEl.hidden = !data.updatedAt;
    }
    bodyEl.innerHTML = data.html || "";
    gate.hidden = true;
    doorsWrap.hidden = true;
    contentWrap.hidden = false;
    if (lockBtn) lockBtn.hidden = false;
    if (badge) badge.textContent = "PRIVATE ROOM // UNLOCKED";
    if (backBtn) backBtn.focus();
  };

  const lockRoom = () => {
    clearContent();
    decryptedRooms = null;
    contentWrap.hidden = true;
    doorsWrap.hidden = true;
    gate.hidden = false;
    if (lockBtn) lockBtn.hidden = true;
    if (badge) badge.textContent = "PRIVATE ROOM // LOCKED";
    for (const meta of room.querySelectorAll("[data-secret-door-meta]")) meta.textContent = "";
    input.value = "";
    input.type = "password";
    if (eyeBtn) {
      eyeBtn.textContent = "显示";
      eyeBtn.setAttribute("aria-pressed", "false");
      eyeBtn.setAttribute("aria-label", "显示密钥");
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

  for (const btn of doorBtns) {
    btn.addEventListener("click", () => openDoor(btn.dataset.secretDoor));
  }

  if (backBtn) {
    backBtn.addEventListener("click", showDoors);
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
      const rooms = normalizeRooms(payload);
      if (!rooms) throw new Error("INVALID_VAULT");

      decryptedRooms = rooms;
      input.value = "";
      statusEl.textContent = "";
      showDoors();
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
    clearContent();
    decryptedRooms = null;
  });

  input.focus();
})();
