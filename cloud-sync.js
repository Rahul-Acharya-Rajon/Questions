(function () {
    "use strict";

    const style = document.createElement("style");
    style.textContent = `
    .exam-account { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; font-family: system-ui,sans-serif; }
    .exam-account button,.exam-account input { font: inherit; }
    .exam-account-panel { width: 280px; max-width: calc(100vw - 32px); padding: 14px; border: 1px solid #64748b55; border-radius: 14px; background: #111827; color: #fff; box-shadow: 0 10px 35px #0005; }
    .exam-account h3 { margin: 0 0 10px; font-size: 16px; }
    .exam-account input { width: 100%; box-sizing: border-box; margin: 5px 0; padding: 9px 10px; border: 1px solid #64748b; border-radius: 8px; background: #0f172a; color: #fff; }
    .exam-account-actions { display:flex; gap:8px; margin-top:8px; }
    .exam-account-actions button { flex:1; padding:8px; border:0; border-radius:8px; cursor:pointer; }
    .exam-account-status { min-height:18px; margin-top:8px; color:#cbd5e1; font-size:12px; }
    .exam-account-collapse { display:none; margin-left:auto; }
    .exam-account.is-collapsed .exam-account-panel { display:none; }
    .exam-account.is-collapsed .exam-account-collapse { display:block; }`;
    document.head.appendChild(style);

    const account = document.createElement("div");
    account.className = "exam-account";
    account.innerHTML = `
      <button type="button" class="exam-account-collapse">Account</button>
      <div class="exam-account-panel">
        <h3 id="examAccountTitle">Account sync</h3>
        <div id="examAccountForm">
          <input id="examAccountUsername" autocomplete="username" placeholder="Username" maxlength="40">
          <input id="examAccountPassword" type="password" autocomplete="current-password" placeholder="Password">
          <div class="exam-account-actions">
            <button type="button" id="examLogin">Login</button>
            <button type="button" id="examRegister">Register</button>
          </div>
        </div>
        <div id="examAccountLoggedIn" hidden>
          <div id="examAccountUser"></div>
          <div class="exam-account-actions"><button type="button" id="examSyncNow">Sync now</button><button type="button" id="examLogout">Logout</button></div>
        </div>
        <div class="exam-account-status" id="examAccountStatus"></div>
      </div>`;
    document.body.appendChild(account);

    const collapse = account.querySelector(".exam-account-collapse");
    collapse.addEventListener("click", () => account.classList.remove("is-collapsed"));
    const panel = account.querySelector(".exam-account-panel");
    panel.addEventListener("dblclick", () => account.classList.add("is-collapsed"));

    const status = document.getElementById("examAccountStatus");
    const setStatus = text => { status.textContent = text; };
    let authenticated = false;

    async function api(url, options) {
        const response = await fetch(url, Object.assign({ credentials: "same-origin" }, options));
        let body = {};
        try { body = await response.json(); } catch {}
        if (!response.ok) throw new Error(body.error || "Request failed.");
        return body;
    }

    function localSnapshot() {
        const data = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            data[key] = localStorage.getItem(key);
        }
        return data;
    }

    function applySnapshot(data) {
        if (!data || typeof data !== "object") return false;
        let changed = false;
        const keys = Object.keys(data);
        const currentKeys = [];
        for (let i = 0; i < localStorage.length; i++) currentKeys.push(localStorage.key(i));
        currentKeys.forEach(key => {
            if (data[key] !== localStorage.getItem(key)) changed = true;
        });
        keys.forEach(key => {
            if (localStorage.getItem(key) !== data[key]) changed = true;
        });
        if (!changed) return false;
        currentKeys.forEach(key => localStorage.removeItem(key));
        keys.forEach(key => localStorage.setItem(key, data[key]));
        return true;
    }

    async function upload() {
        if (!authenticated) return;
        await api("/api/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: localSnapshot() })
        });
    }

    let syncTimer;
    function scheduleSync() {
        if (!authenticated) return;
        clearTimeout(syncTimer);
        syncTimer = setTimeout(() => upload().then(() => setStatus("Saved to account.")).catch(error => setStatus(error.message)), 700);
    }

    async function syncNow() {
        setStatus("Syncing...");
        const remote = await api("/api/sync");
        if (!remote.data) {
            await upload();
        } else if (applySnapshot(remote.data)) {
            location.reload();
            return;
        }
        setStatus("Synced.");
    }

    async function refreshSession() {
        try {
            const me = await api("/api/auth/me");
            authenticated = me.authenticated;
            document.getElementById("examAccountForm").hidden = authenticated;
            document.getElementById("examAccountLoggedIn").hidden = !authenticated;
            if (authenticated) {
                document.getElementById("examAccountUser").textContent = `Logged in: ${me.username}`;
                collapse.textContent = me.username;
                await syncNow();
            }
        } catch {
            setStatus("Could not reach sync server.");
        }
    }

    async function authenticate(mode) {
        const username = document.getElementById("examAccountUsername").value.trim();
        const password = document.getElementById("examAccountPassword").value;
        try {
            await api(`/api/auth/${mode}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password })
            });
            authenticated = true;
            document.getElementById("examAccountForm").hidden = true;
            document.getElementById("examAccountLoggedIn").hidden = false;
            document.getElementById("examAccountUser").textContent = `Logged in: ${username}`;
            collapse.textContent = username;
            await syncNow();
        } catch (error) {
            setStatus(error.message);
        }
    }

    document.getElementById("examLogin").addEventListener("click", () => authenticate("login"));
    document.getElementById("examRegister").addEventListener("click", () => authenticate("register"));
    document.getElementById("examSyncNow").addEventListener("click", () => syncNow().catch(error => setStatus(error.message)));
    document.getElementById("examLogout").addEventListener("click", async () => {
        try {
            await api("/api/auth/logout", { method: "POST" });
            authenticated = false;
            document.getElementById("examAccountForm").hidden = false;
            document.getElementById("examAccountLoggedIn").hidden = true;
            collapse.textContent = "Account";
            setStatus("Logged out.");
        } catch (error) {
            setStatus(error.message);
        }
    });

    document.addEventListener("click", event => {
        if (event.target.closest("button")) scheduleSync();
    }, true);
    window.addEventListener("storage", scheduleSync);

    refreshSession();
})();
