(function initJsonBinSync() {
    "use strict";

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initJsonBinSync, { once: true });
        return;
    }

    const API_ROOT = "https://api.jsonbin.io/v3";
    const runtimeConfig = window.JSONBIN_CONFIG || {};
    const rememberedBinId = localStorage.getItem("jsonbinSync.binId") || "";
    let activeBinId = runtimeConfig.binId || rememberedBinId;
    const encoder = new TextEncoder();
    const storageKeys = {
        username: "jsonbinSync.username",
        accessKey: "jsonbinSync.accessKey",
        binId: "jsonbinSync.binId"
    };

    if (document.getElementById("jsonbinProfileWidget")) return;

    const style = document.createElement("style");
    style.textContent = `
    #jsonbinProfileWidget{position:fixed;right:16px;bottom:16px;z-index:2147483000;font:14px system-ui,sans-serif}
    #jsonbinProfileButton{width:46px;height:46px;border:0;border-radius:50%;background:#2563eb;color:#fff;cursor:pointer;box-shadow:0 8px 24px #0006;font-size:20px}
    #jsonbinProfileModal[hidden]{display:none} #jsonbinProfileModal{position:fixed;inset:0;background:#0008;display:grid;place-items:center;padding:18px}
    #jsonbinProfileCard{width:340px;max-width:100%;box-sizing:border-box;padding:18px;border-radius:14px;background:#111827;color:#fff;box-shadow:0 20px 60px #0008}
    #jsonbinProfileCard h3{margin:0 0 12px;font-size:18px} #jsonbinProfileCard label{display:block;margin-top:9px;color:#cbd5e1;font-size:12px}
    #jsonbinProfileCard input{width:100%;box-sizing:border-box;margin-top:5px;padding:9px;border:1px solid #64748b;border-radius:8px;background:#0f172a;color:#fff}
    #jsonbinProfileActions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px} #jsonbinProfileActions button,#jsonbinCloseProfile{padding:9px;border:0;border-radius:8px;cursor:pointer}
    #jsonbinProfileStatus{min-height:18px;margin-top:10px;color:#cbd5e1;font-size:12px;overflow-wrap:anywhere}
    #jsonbinCloseProfile{width:100%;margin-top:8px;background:#334155;color:#fff}`;
    document.head.appendChild(style);

    const widget = document.createElement("div");
    widget.id = "jsonbinProfileWidget";
    widget.innerHTML = `
      <button type="button" id="jsonbinProfileButton" aria-label="Open cloud account" title="Cloud account">👤</button>
      <div id="jsonbinProfileModal" hidden>
        <div id="jsonbinProfileCard" role="dialog" aria-modal="true" aria-labelledby="jsonbinProfileTitle">
          <h3 id="jsonbinProfileTitle">Cloud account</h3>
          <label>JSONBin ID<input id="jsonbinBinId" autocomplete="off" placeholder="JSONBin Bin ID"></label>
          <label>Username<input id="jsonbinUsername" autocomplete="username" maxlength="40"></label>
          <label>Password<input id="jsonbinPassword" type="password" autocomplete="current-password"></label>
          <label>Bin access key<input id="jsonbinKey" type="password" autocomplete="off"></label>
          <div id="jsonbinProfileActions">
            <button type="button" id="jsonbinLogin">Login / create</button>
            <button type="button" id="jsonbinUpload">Sync to cloud</button>
            <button type="button" id="jsonbinDownload">Sync from cloud</button>
            <button type="button" id="jsonbinLogout">Logout</button>
          </div>
          <div id="jsonbinProfileStatus">Configure your JSONBin Bin ID and access key.</div>
          <button type="button" id="jsonbinCloseProfile">Close</button>
        </div>
      </div>`;
    document.body.appendChild(widget);

    const modal = document.getElementById("jsonbinProfileModal");
    const status = document.getElementById("jsonbinProfileStatus");
    const usernameInput = document.getElementById("jsonbinUsername");
    const passwordInput = document.getElementById("jsonbinPassword");
    const keyInput = document.getElementById("jsonbinKey");
    const binIdInput = document.getElementById("jsonbinBinId");
    let activeAccount = null;

    const setStatus = (text) => { status.textContent = text; };
    const openModal = () => {
        modal.hidden = false;
        passwordInput.value = "";
        if (!binIdInput.value.trim() || !keyInput.value.trim()) {
            (!binIdInput.value.trim() ? binIdInput : keyInput).focus();
        } else {
            usernameInput.focus();
        }
    };
    const closeModal = () => { modal.hidden = true; };

    document.getElementById("jsonbinProfileButton").addEventListener("click", openModal);
    document.getElementById("jsonbinCloseProfile").addEventListener("click", closeModal);
    modal.addEventListener("click", (event) => {
        if (event.target === modal) closeModal();
    });

    binIdInput.value = activeBinId;
    usernameInput.value = localStorage.getItem(storageKeys.username) || "";
    keyInput.value = runtimeConfig.apiKey || localStorage.getItem(storageKeys.accessKey) || "";

    function saveRememberedInfo() {
        activeBinId = binIdInput.value.trim();
        localStorage.setItem(storageKeys.binId, activeBinId);
        localStorage.setItem(storageKeys.username, usernameInput.value.trim().toLowerCase());
        localStorage.setItem(storageKeys.accessKey, keyInput.value.trim());
        setStatus(activeBinId ? `Bin: ${activeBinId}` : "Configure your JSONBin Bin ID and access key.");
    }

    binIdInput.addEventListener("change", saveRememberedInfo);
    usernameInput.addEventListener("change", saveRememberedInfo);
    keyInput.addEventListener("change", saveRememberedInfo);

    function snapshot() {
        const data = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (Object.values(storageKeys).includes(key)) continue;
            data[key] = localStorage.getItem(key);
        }
        return data;
    }

    function apiKey() {
        const key = keyInput.value.trim();
        if (key) localStorage.setItem(storageKeys.accessKey, key);
        return key;
    }

    function requestHeaders(json) {
        const value = {};
        const key = apiKey();
        if (key) value["X-Access-Key"] = key;
        if (json) value["Content-Type"] = "application/json";
        return value;
    }

    function bytesToHex(bytes) {
        return Array.from(bytes).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    }

    async function passwordVerifier(username, password, legacy) {
        const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
        const salt = encoder.encode(legacy ? "jsonbin-sync-salt-v1" : `jsonbin-sync:${username.toLowerCase()}`);
        const bits = await crypto.subtle.deriveBits({
            name: "PBKDF2",
            hash: "SHA-256",
            salt,
            iterations: 120000
        }, material, 256);
        return bytesToHex(new Uint8Array(bits));
    }

    async function oldPasswordVerifier(username, password) {
        const seedMaterial = await crypto.subtle.importKey(
            "raw",
            encoder.encode(username.toLowerCase()),
            "PBKDF2",
            false,
            ["deriveBits"]
        );
        const seedBits = await crypto.subtle.deriveBits({
            name: "PBKDF2",
            hash: "SHA-256",
            salt: encoder.encode("jsonbin-sync-salt-v1"),
            iterations: 120000
        }, seedMaterial, 128);
        const salt = new Uint8Array(seedBits);
        const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
        const bits = await crypto.subtle.deriveBits({
            name: "PBKDF2",
            hash: "SHA-256",
            salt,
            iterations: 120000
        }, material, 256);
        return bytesToHex(new Uint8Array(bits));
    }

    function normalizeRecord(record) {
        if (!record || typeof record !== "object") return { accounts: {} };
        if (record.accounts && typeof record.accounts === "object") return record;
        return { accounts: {} };
    }

    async function downloadRecord() {
        saveRememberedInfo();
        if (!activeBinId) throw new Error("JSONBin Bin ID required.");
        const response = await fetch(`${API_ROOT}/b/${activeBinId}/latest`, {
            headers: requestHeaders(false),
            cache: "no-store"
        });
        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                throw new Error(`Cloud read denied (${response.status}). Check Bin access key permissions and privacy.`);
            }
            throw new Error(`Cloud read failed (${response.status}).`);
        }
        const envelope = await response.json();
        return normalizeRecord(envelope.record || envelope);
    }

    async function uploadRecord(record) {
        saveRememberedInfo();
        if (!activeBinId) throw new Error("JSONBin Bin ID required.");
        const key = apiKey();
        if (!key) throw new Error("Bin access key required.");
        const response = await fetch(`${API_ROOT}/b/${activeBinId}`, {
            method: "PUT",
            headers: requestHeaders(true),
            body: JSON.stringify(record)
        });
        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                throw new Error(`Cloud write denied (${response.status}). Check that the Bin access key can update this Bin.`);
            }
            throw new Error(`Cloud write failed (${response.status}).`);
        }
    }

    async function loginOrCreate() {
        const username = usernameInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        if (!/^[a-z0-9_.-]{3,40}$/.test(username)) throw new Error("Username must be 3-40 letters, numbers, . _ or -.");
        if (password.length < 6) throw new Error("Password must be at least 6 characters.");

        const record = await downloadRecord();
        const account = record.accounts[username];
        const verifier = await passwordVerifier(username, password, false);
        if (account) {
            const legacyVerifier = await passwordVerifier(username, password, true);
            const oldVerifier = await oldPasswordVerifier(username, password);
            if (account.verifier !== verifier && account.verifier !== legacyVerifier && account.verifier !== oldVerifier) {
                throw new Error("Wrong username or password.");
            }
            if (account.verifier !== verifier) {
                account.verifier = verifier;
                await uploadRecord(record);
            }
        } else {
            record.accounts[username] = { verifier, payload: {} };
            await uploadRecord(record);
        }
        activeAccount = username;
        saveRememberedInfo();
        passwordInput.value = "";
        setStatus(`Logged in: ${username}`);
    }

    async function syncToCloud() {
        if (!activeAccount) throw new Error("Login or create account first.");
        const record = await downloadRecord();
        const account = record.accounts[activeAccount];
        if (!account) throw new Error("Cloud account not found.");
        account.payload = snapshot();
        await uploadRecord(record);
        setStatus("Saved questions synced to cloud.");
    }

    async function syncFromCloud() {
        if (!activeAccount) throw new Error("Login or create account first.");
        const record = await downloadRecord();
        const account = record.accounts[activeAccount];
        if (!account || !account.payload || typeof account.payload !== "object") throw new Error("No cloud data found.");
        const rememberedUsername = localStorage.getItem(storageKeys.username);
        const rememberedKey = localStorage.getItem(storageKeys.accessKey);
        const rememberedBinId = localStorage.getItem(storageKeys.binId);
        for (let i = localStorage.length - 1; i >= 0; i--) {
            localStorage.removeItem(localStorage.key(i));
        }
        Object.entries(account.payload).forEach(([key, value]) => localStorage.setItem(key, value));
        if (rememberedUsername) localStorage.setItem(storageKeys.username, rememberedUsername);
        if (rememberedKey) localStorage.setItem(storageKeys.accessKey, rememberedKey);
        if (rememberedBinId) localStorage.setItem(storageKeys.binId, rememberedBinId);
        setStatus("Cloud data synced. Reloading...");
        location.reload();
    }

    document.getElementById("jsonbinLogin").addEventListener("click", () => loginOrCreate().catch((error) => setStatus(error.message)));
    document.getElementById("jsonbinUpload").addEventListener("click", () => syncToCloud().catch((error) => setStatus(error.message)));
    document.getElementById("jsonbinDownload").addEventListener("click", () => syncFromCloud().catch((error) => setStatus(error.message)));
    document.getElementById("jsonbinLogout").addEventListener("click", () => {
        activeAccount = null;
        passwordInput.value = "";
        setStatus("Logged out.");
    });
})();
