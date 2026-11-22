(() => {
  "use strict";
  const PROJECT_URL = "https://gdrwyagoaubskachzysj.supabase.co";
  const PUBLIC_KEY = "sb_publishable_mdLkGq5P9NyPiATtybMQ_w_KakNOsJP";
  const NAMES = Object.freeze({
    "9d74c368-68f1-4e0d-8e78-b057d4354a19": "Lexie",
    "f36aeee9-66dd-4453-b8ed-257fc8af3008": "Edis"
  });
  const BUCKET = "betweenus-photos";
  let client, member = null, epoch = 0, sessionRequest = 0, pending = 0;
  let finishReady;
  const ready = new Promise(resolve => { finishReady = resolve; });
  const $ = id => document.getElementById(id);
  const errorText = error => error?.message || "Could not connect. Please try again.";
  const check = result => { if (result.error) throw result.error; return result.data; };
  const signal = () => window.dispatchEvent(new CustomEvent("bu-auth", { detail: member }));

  // The public key identifies the project. Database and Storage policies enforce access.
  const api = window.BetweenUs = {
    ready,
    get member() { return member; },
    get epoch() { return epoch; },
    get client() { return client; },
    nameFor: id => NAMES[id] || "Unknown",
    async requireMember() {
      await ready;
      if (!member) throw new Error("Please sign in to our little world first.");
      return { ...member };
    },
    async listPhotos() {
      await api.requireMember();
      return listAll("bu_photos", "*");
    },
    async thumbnailURLs(paths) {
      await api.requireMember();
      if (!paths.length) return [];
      const results = [];
      for (let i = 0; i < paths.length; i += 100) {
        results.push(...check(await client.storage.from(BUCKET).createSignedUrls(paths.slice(i, i + 100), 3600)));
      }
      if (results.some(item => !item.signedUrl)) throw new Error("Some photos could not load. Please refresh the album.");
      return results;
    },
    async downloadPhoto(path) {
      await api.requireMember();
      return check(await client.storage.from(BUCKET).download(path));
    },
    async addPhoto(record) {
      return writing(async owner => {
        const root = `${owner.id}/${record.id}`;
        const imagePath = `${root}/image.jpg`, thumbnailPath = `${root}/thumbnail.jpg`;
        const uploaded = [];
        let metadataStarted = false;
        try {
          check(await client.storage.from(BUCKET).upload(imagePath, record.image, { contentType: "image/jpeg", upsert: false }));
          uploaded.push(imagePath);
          check(await client.storage.from(BUCKET).upload(thumbnailPath, record.thumbnail, { contentType: "image/jpeg", upsert: false }));
          uploaded.push(thumbnailPath);
          if (member?.id !== owner.id) throw new Error("Your sign-in changed. Please sign in again.");
          metadataStarted = true;
          check(await client.from("bu_photos").insert({
            id: record.id, author_id: owner.id, caption: record.caption,
            image_path: imagePath, thumbnail_path: thumbnailPath,
            width: record.width, height: record.height
          }).select("id").single());
        } catch (error) {
          // A lost response may follow a committed insert. Keep its images in that case.
          let mayClean = !metadataStarted;
          if (metadataStarted) {
            const found = await client.from("bu_photos").select("id").eq("id", record.id).maybeSingle();
            if (!found.error && found.data) return;
            mayClean = !found.error && !found.data;
          }
          if (mayClean && uploaded.length) await client.storage.from(BUCKET).remove(uploaded);
          throw error;
        }
      });
    },
    async removePhoto(photo) {
      return writing(async owner => {
        if (photo.authorId !== owner.id) throw new Error("You can remove your own photos only.");
        // Delete metadata first so an uncertain response never leaves a visible broken photo.
        check(await client.from("bu_photos").delete().eq("id", photo.id).eq("author_id", owner.id).select("id").single());
        const removed = await client.storage.from(BUCKET).remove([photo.imagePath, photo.thumbnailPath]);
        return removed.error ? "Photo removed. File cleanup can be retried later." : "Photo removed.";
      });
    },
    async saveReplay(record) {
      return writing(async owner => {
        const clean = cleanReplay(record);
        check(await client.from("bu_replays").insert({ id: clean.id, author_id: owner.id, record: clean }));
      });
    },
    async replayHeads() {
      await api.requireMember();
      return listAll("bu_replays", "id,author_id,created_at");
    },
    async listReplays() {
      await api.requireMember();
      const rows = await listAll("bu_replays", "id,author_id,created_at,record");
      return rows.map(row => ({ ...cleanReplay(row.record), author: NAMES[row.author_id], createdAt: Date.parse(row.created_at) }));
    },
    async getSettings() {
      await api.requireMember();
      return check(await client.from("bu_settings").select("city,meeting,anniversary").eq("id", true).single());
    },
    async saveSettings(value) {
      return writing(async () => check(await client.from("bu_settings").update(value).eq("id", true).select("city,meeting,anniversary").single()));
    }
  };

  function cleanReplay(record) {
    if (!record || record.version !== 1 || !Array.isArray(record.events) ||
        !Number.isFinite(record.duration) || record.duration < 0 || !Number.isFinite(record.seed) ||
        !/^[0-9a-f-]{36}$/i.test(record.id) || !Number.isFinite(record.createdAt)) {
      throw new Error("This replay could not be read.");
    }
    let last = 0;
    const events = record.events.map(event => {
      if (!Number.isFinite(event.t) || event.t < last || event.t > record.duration) throw new Error("Invalid replay timing.");
      last = event.t;
      if (event.type === "fog") return { t: event.t, type: "fog", on: Boolean(event.on) };
      if (event.type !== "line" || ![event.x1, event.y1, event.x2, event.y2].every(Number.isFinite)) throw new Error("Invalid replay stroke.");
      return { t: event.t, type: "line", x1: event.x1, y1: event.y1, x2: event.x2, y2: event.y2 };
    });
    const clean = { version: 1, id: record.id, createdAt: record.createdAt, seed: record.seed, duration: record.duration, events };
    if (new Blob([JSON.stringify(clean)]).size > 8 * 1024 * 1024) throw new Error("This replay is too long. Save a shorter message.");
    return clean;
  }
  async function listAll(table, fields) {
    const owner = await api.requireMember();
    const items = [];
    for (let start = 0; ; start += 200) {
      const batch = check(await client.from(table).select(fields).order("created_at", { ascending: false }).order("id").range(start, start + 199));
      if (member?.id !== owner.id) throw new Error("Your sign-in changed.");
      items.push(...batch);
      if (batch.length < 200) return items;
    }
  }
  async function writing(task) {
    const owner = await api.requireMember();
    pending++; updateSessionUI();
    try { return await task(owner); }
    finally { pending--; updateSessionUI(); }
  }
  async function timedFetch(input, options = {}) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    const original = options.signal;
    if (original?.aborted) abort();
    original?.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(abort, 30000);
    try { return await fetch(input, { ...options, signal: controller.signal }); }
    finally { clearTimeout(timer); original?.removeEventListener("abort", abort); }
  }
  function loadScript(url, test) {
    if (test()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const timer = setTimeout(() => { script.remove(); reject(new Error("Loading timed out. Check your internet connection and refresh.")); }, 30000);
      script.src = url;
      script.onload = () => { clearTimeout(timer); test() ? resolve() : reject(new Error("The connection library could not start.")); };
      script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error("Could not load the connection library. Check your internet connection and refresh.")); };
      document.head.appendChild(script);
    });
  }
  let trackingScript;
  api.loadTracking = () => trackingScript ||= loadScript("https://cdn.jsdelivr.net/npm/ml5@1.4.0/dist/ml5.min.js", () => Boolean(window.ml5)).catch(error => { trackingScript = null; throw error; });

  // The sign-in gate is a convenience; private data is also protected on the server.
  const style = document.createElement("style");
  style.textContent = `
    body[data-bu-locked]>.sidebar,body[data-bu-locked]>.mobile-header,body[data-bu-locked]>.main,body[data-bu-locked]>.bottom-nav,body[data-bu-locked]>.skip-link{display:none!important}
    .bu-login{min-height:100svh;padding:36px 20px;display:grid;place-items:center;background:radial-gradient(ellipse at 20% 20%,#eee2f0,transparent 60%),radial-gradient(ellipse at 90% 90%,#f5dfdf,transparent 60%),#faf7f3}
    .bu-login[hidden]{display:none}
    .bu-login-card{width:min(100%,420px);padding:36px;border:1px solid #e5d8df;border-radius:26px;background:#fffcf9;box-shadow:0 12px 60px #62496b10}
    .bu-login-card>img{display:block;width:145px;height:auto;margin:0 auto 20px}
    .bu-login-card h1{font:36px Georgia,serif;text-align:center;color:#503647;letter-spacing:-1px}
    .bu-login-card>p{text-align:center;margin:12px 0 28px;color:#806c78;font-size:16px;line-height:1.6}
    .bu-login-card label{display:block;margin:18px 0 8px;font-size:15px;color:#503647}
    .bu-login-card input{box-sizing:border-box;width:100%;min-height:48px;padding:12px;border:1px solid #d9c9dc;border-radius:12px;background:#fffdfb;color:#503647;font:inherit}
    .bu-login-card .button{margin-top:24px;width:100%}
    .bu-login-card .bu-login-error{font-size:14px;text-align:left;margin:16px 0 0;color:#8b435e;overflow-wrap:anywhere}
    .bu-account{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:20px 24px;margin-top:20px;border:1px solid #e6dcd9;border-radius:20px;background:#fcf9f6}
    .bu-account p{font-size:16px;margin:0;color:#62496b}
    .bu-account button{font:inherit;font-size:14px;color:#62496b;border:1px solid #d9c9dc;border-radius:11px;background:#eee3ef;padding:11px 17px;min-height:44px}
    .bu-login-card button:disabled,.bu-account button:disabled{opacity:.55;cursor:wait}
    @media(max-width:480px){.bu-login-card{padding:28px 24px}}
  `;
  document.head.appendChild(style);
  const login = document.createElement("section"); login.className = "bu-login";
  login.setAttribute("aria-labelledby", "bu-login-title");
  login.innerHTML = `<form class="bu-login-card" id="bu-login-form">
    <img src="assets/couple-avatar.png" alt="Lexie and Edis">
    <h1 id="bu-login-title">Between Us</h1><p>A private world for Lexie & Edis.</p>
    <label for="bu-email">Email</label><input id="bu-email" name="email" type="email" autocomplete="username" required>
    <label for="bu-password">Password</label><input id="bu-password" name="password" type="password" autocomplete="current-password" required>
    <button class="button" id="bu-sign-in" type="submit" disabled>Connecting…</button>
    <p class="bu-login-error" id="bu-login-error" role="status"></p>
  </form>`;
  document.body.prepend(login);
  const account = document.createElement("div"); account.className = "bu-account";
  account.innerHTML = `<p id="bu-account-name"></p><button id="bu-sign-out" type="button">Sign out</button>`;
  $("view-profile").appendChild(account);
  document.body.setAttribute("data-bu-locked", "");
  function updateSessionUI() {
    $("bu-account-name").textContent = member ? `Signed in as ${member.name}` : "";
    $("bu-sign-out").disabled = pending > 0;
    $("bu-sign-out").textContent = pending ? "Saving…" : "Sign out";
  }
  function lock() {
    member = null; epoch++;
    document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
    document.body.setAttribute("data-bu-locked", ""); login.hidden = false;
    updateSessionUI(); signal();
  }
  async function acceptSession(session) {
    const request = ++sessionRequest;
    if (!session) { if (member) lock(); return; }
    const name = NAMES[session.user.id];
    if (!name) {
      lock(); throw new Error("This account is not part of Lexie and Edis’s space.");
    }
    if (member?.id === session.user.id) return;
    // Verify that setup completed and the backend grants access to this account.
    const row = check(await client.from("bu_members").select("id,name").eq("id", session.user.id).single());
    if (request !== sessionRequest) return;
    if (row.name !== name) throw new Error("The account names need to be checked in the project setup.");
    member = { id: row.id, name }; epoch++;
    document.body.removeAttribute("data-bu-locked"); login.hidden = true;
    $("bu-password").value = ""; $("bu-login-error").textContent = "";
    updateSessionUI(); signal();
  }
  $("bu-login-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!client) return;
    const button = $("bu-sign-in"); button.disabled = true; button.textContent = "Signing in…";
    $("bu-login-error").textContent = "";
    try {
      const data = check(await client.auth.signInWithPassword({ email: $("bu-email").value.trim(), password: $("bu-password").value }));
      await acceptSession(data.session);
    } catch (error) { $("bu-login-error").textContent = errorText(error); }
    finally { button.disabled = false; button.textContent = "Sign in"; }
  });
  $("bu-sign-out").addEventListener("click", async () => {
    if (pending) return;
    $("bu-sign-out").disabled = true;
    try { check(await client.auth.signOut({ scope: "local" })); lock(); }
    catch (error) { $("bu-account-name").textContent = `Could not sign out. ${errorText(error)}`; }
    finally { $("bu-sign-out").disabled = false; }
  });
  (async () => {
    try {
      await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.8/dist/umd/supabase.js", () => Boolean(window.supabase));
      client = window.supabase.createClient(PROJECT_URL, PUBLIC_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        global: { fetch: timedFetch }
      });
      client.auth.onAuthStateChange((_event, session) => {
        // Keep database requests outside the SDK's auth callback lock.
        setTimeout(() => acceptSession(session).catch(error => { lock(); $("bu-login-error").textContent = errorText(error); }), 0);
      });
      const data = check(await client.auth.getSession());
      await acceptSession(data.session);
      $("bu-sign-in").disabled = false; $("bu-sign-in").textContent = "Sign in";
    } catch (error) { $("bu-login-error").textContent = errorText(error); $("bu-sign-in").textContent = "Refresh to reconnect"; }
    finally { finishReady(); }
  })();
})();
