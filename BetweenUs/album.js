(() => {
  "use strict";
  const page = document.getElementById("view-album");
  const placeholder = page?.querySelector(".next-page");
  if (!placeholder) return;
  const $ = id => document.getElementById(id);
  const authors = ["Lexie", "Edis"];
  const cloud = window.BetweenUs;
  const dateLabel = time => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(time));

  const style = document.createElement("style");
  style.textContent = `
    .album-tools{padding:24px;border:1px solid #e6dcd9;border-radius:23px;background:#fcf9f6}
    .album-upload-row{display:grid;grid-template-columns:170px minmax(150px,1fr) auto;gap:16px;align-items:end}
    .album-tools label{margin:0 0 8px;font-size:14px}
    .album-tools input,.album-tools select{background:#fffcfa}
    .album-add{min-height:48px;white-space:nowrap}
    .album-tools button:disabled{opacity:.5;cursor:default}
    .album-note,.album-status{font-size:14px;line-height:1.7;color:#806c78;margin:14px 0 0}
    .album-status:empty{display:none}
    .album-summary{display:flex;justify-content:space-between;align-items:center;gap:16px;margin:26px 0 18px;flex-wrap:wrap}
    .album-filters{display:flex;gap:6px;padding:5px;border-radius:14px;background:#eee7ef}
    .album-filters button{border:0;background:transparent;color:#806c78;font:inherit;font-size:14px;border-radius:10px;padding:10px 19px;min-height:42px}
    .album-filters button[aria-pressed="true"]{background:#fffaf7;color:#62496b;box-shadow:0 2px 8px #5036470b}
    .album-count{font-size:14px;color:#806c78}
    .album-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
    .album-card{padding:0;border:1px solid #e6dcd9;border-radius:19px;background:#fffcf9;overflow:hidden;color:#503647;font:inherit;text-align:left;min-width:0;transition:transform .18s ease}
    .album-card:hover{transform:translateY(-3px)}
    .album-card img{width:100%;aspect-ratio:1;object-fit:cover;background:#eee4ef;display:block}
    .album-card-copy{display:block;padding:15px 16px 17px}
    .album-card-author{display:block;font-size:14px;font-weight:600;color:#795c80}
    .album-card-caption{display:block;font-size:15px;line-height:1.5;margin-top:7px;overflow-wrap:anywhere}
    .album-card-date{display:block;font-size:12px;color:#947e8b;margin-top:8px}
    .album-empty{padding:65px 25px;text-align:center;border:1px dashed #d9c9dc;border-radius:23px;background:linear-gradient(135deg,#f4edf5,#faf0ed)}
    .album-empty .icon{width:42px;height:42px;color:#a28aa6;margin:0 auto 18px}
    .album-empty h2{font-size:24px;font-weight:500;letter-spacing:-.6px}
    .album-empty p{margin-top:12px;color:#806c78;line-height:1.7;font-size:15px}
    .album-progress{width:100%;margin-top:15px;accent-color:#795c80;height:8px;display:block}
    .album-more{margin:22px auto 0;display:flex}
    .album-viewer{width:min(1000px,calc(100% - 28px));max-height:calc(100svh - 28px);padding:20px;border-radius:23px;background:#fcf9f6}
    .album-viewer-top{display:flex;align-items:center;justify-content:space-between;gap:15px;margin-bottom:14px}
    .album-viewer-top h2{font-size:20px;font-weight:500}
    .album-viewer-count{font-size:14px;color:#806c78;margin-left:auto}
    .album-viewer-stage{position:relative;display:grid;place-items:center;min-height:200px;height:min(60svh,630px);border-radius:15px;overflow:hidden;background:#eee7ef;touch-action:pan-y}
    .album-viewer-stage img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
    .album-viewer-loading{color:#806c78;padding:25px;text-align:center;line-height:1.6}
    .album-viewer-controls{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:14px}
    .album-viewer-controls button{min-height:44px;padding:10px 17px;border:1px solid #d9c9dc;border-radius:11px;background:#eee3ef;color:#62496b;font:inherit;font-size:14px}
    .album-viewer-controls button:disabled{opacity:.4;cursor:default}
    .album-viewer-controls .album-remove{margin-left:auto;background:transparent;color:#946779;border-color:transparent}
    .album-viewer-caption{font-size:16px;line-height:1.6;margin-top:17px;overflow-wrap:anywhere}
    .album-viewer-meta{font-size:13px;color:#806c78;margin:7px 0 0;line-height:1.6}
    .album-viewer-status{font-size:14px;color:#946779;line-height:1.6;margin-top:10px}
    @media(max-width:1100px){.album-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.album-upload-row{grid-template-columns:145px minmax(140px,1fr)}.album-add{grid-column:1/-1}}
    @media(max-width:699px){.album-tools{padding:18px}.album-upload-row{grid-template-columns:1fr}.album-add{width:100%}.album-grid{gap:12px}.album-card{border-radius:15px}.album-card-copy{padding:12px}.album-card-caption{font-size:14px}.album-filters button{padding:10px 16px}.album-viewer{padding:14px}.album-viewer-stage{height:50svh}.album-viewer-controls{gap:6px}.album-viewer-controls button{padding:10px 12px}.album-viewer-top h2{font-size:18px}}
    @media(max-width:359px){.album-grid{grid-template-columns:1fr}}
    @media(prefers-reduced-motion:reduce){.album-card{transition:none}}
  `;
  document.head.appendChild(style);
  const box = document.createElement("div");
  box.innerHTML = `
    <section class="album-tools" aria-label="Add photos">
      <div class="album-upload-row">
        <div><label for="album-author">Photo from</label><div class="select-wrap"><select id="album-author"><option>Lexie</option><option>Edis</option></select></div></div>
        <div><label for="album-caption">A little caption (optional)</label><input id="album-caption" type="text" maxlength="160" placeholder="Something worth remembering…"></div>
        <button id="album-add" type="button" class="button album-add">Add Photos</button>
      </div>
      <input id="album-files" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple hidden aria-label="Choose photos">
      <progress id="album-progress" class="album-progress" max="1" value="0" hidden aria-label="Photo upload progress"></progress>
      <p class="album-note">Our shared little moments. Your photos are signed with your name.</p>
      <p id="album-status" class="album-status" role="status"></p>
    </section>
    <div class="album-summary">
      <div class="album-filters" role="group" aria-label="Filter photos">
        <button type="button" data-album-filter="All" aria-pressed="true">All</button>
        <button type="button" data-album-filter="Lexie" aria-pressed="false">Lexie</button>
        <button type="button" data-album-filter="Edis" aria-pressed="false">Edis</button>
      </div>
      <div><button id="album-refresh" class="button secondary-button" type="button">Refresh</button><p id="album-count" class="album-count">Opening your album…</p></div>
    </div>
    <div id="album-grid" class="album-grid"></div>
    <div id="album-empty" class="album-empty" hidden>
      <svg class="icon" aria-hidden="true"><use href="#i-album"/></svg>
      <h2 id="album-empty-title">Our story starts here.</h2>
      <p id="album-empty-copy">Add a photo of a little moment you want to keep.</p>
    </div>
    <button id="album-more" type="button" class="button album-more" hidden>Show more</button>`;
  placeholder.replaceWith(box);
  const viewer = document.createElement("dialog");
  viewer.id = "album-viewer"; viewer.className = "album-viewer";
  viewer.setAttribute("aria-labelledby", "album-viewer-title");
  viewer.innerHTML = `
    <div class="album-viewer-top"><h2 id="album-viewer-title">A little memory</h2><span id="album-viewer-count" class="album-viewer-count"></span><button id="album-close" type="button" class="icon-button" aria-label="Close photo"><svg class="icon" aria-hidden="true"><use href="#i-close"/></svg></button></div>
    <div id="album-viewer-stage" class="album-viewer-stage"><p id="album-viewer-loading" class="album-viewer-loading" role="status">Opening photo…</p><img id="album-viewer-image" alt="" hidden></div>
    <p id="album-viewer-caption" class="album-viewer-caption"></p>
    <p id="album-viewer-meta" class="album-viewer-meta"></p>
    <div class="album-viewer-controls"><button id="album-previous" type="button">Previous</button><button id="album-next" type="button">Next</button><button id="album-remove" class="album-remove" type="button">Remove Photo</button></div>
    <p id="album-viewer-status" class="album-viewer-status" role="status"></p>`;
  document.body.appendChild(viewer);

  let photos = [], filter = "All", visibleCount = 24;
  let remoteSignature = "", thumbnailExpires = 0, loading = false;
  let uploading = false, removing = false, loadVersion = 0;
  let gridURLs = [], photoURL = null, photoVersion = 0, currentId = null;
  let viewerList = [], viewIndex = 0, swipe = null;
  async function read(store, id) {
    if (store === "photos") {
      const photo = photos.find(item => item.id === id);
      if (!photo) throw new Error("This photo could not be found. Refresh the album.");
      return { image: await cloud.downloadPhoto(photo.imagePath) };
    }
    const version = cloud.epoch;
    const rows = await cloud.listPhotos();
    const signature = JSON.stringify(rows);
    if (signature === remoteSignature && Date.now() < thumbnailExpires) return photos;
    const urls = await cloud.thumbnailURLs(rows.map(row => row.thumbnail_path));
    if (version !== cloud.epoch) throw new Error("Your sign-in changed.");
    const byPath = new Map(urls.map(item => [item.path, item.signedUrl]));
    remoteSignature = signature; thumbnailExpires = Date.now() + 50 * 60000;
    return rows.map(row => ({
      id: row.id, authorId: row.author_id, author: cloud.nameFor(row.author_id),
      caption: row.caption, addedAt: Date.parse(row.created_at), width: row.width, height: row.height,
      imagePath: row.image_path, thumbnailPath: row.thumbnail_path,
      thumbnailURL: byPath.get(row.thumbnail_path)
    }));
  }
  async function writePhoto(record, remove = false) {
    if (remove) return cloud.removePhoto(photos.find(photo => photo.id === record.id));
    return cloud.addPhoto(record);
  }
  const allowedPhoto = file => /^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) || (!file.type && /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name));
  function fitSize(width, height, limit) {
    const ratio = Math.min(1, limit / Math.max(width, height));
    return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
  }
  async function preparePhoto(file, author, caption) {
    if (!allowedPhoto(file)) throw new Error("Choose a JPG, PNG, WebP, or supported HEIC photo.");
    if (file.size > 30 * 1024 * 1024) throw new Error("This photo is larger than 30 MB.");
    const url = URL.createObjectURL(file);
    const image = new Image();
    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("This photo could not open. Try a JPG or PNG copy."));
        image.src = url;
      });
      const width = image.naturalWidth, height = image.naturalHeight;
      if (!width || !height || width * height > 65000000) throw new Error("This photo is too large to process here.");
      async function resized(limit, quality) {
        const size = fitSize(width, height, limit);
        const c = document.createElement("canvas"); c.width = size.width; c.height = size.height;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#faf7f3"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(image, 0, 0, c.width, c.height);
        const blob = await new Promise((resolve, reject) => c.toBlob(value => value ? resolve(value) : reject(new Error("Could not prepare this photo.")), "image/jpeg", quality));
        c.width = c.height = 1;
        return blob;
      }
      const full = await resized(1800, .9), thumbnail = await resized(420, .8);
      const size = fitSize(width, height, 1800);
      return { id: window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`, author, caption, addedAt: Date.now(), width: size.width, height: size.height, image: full, thumbnail };
    } finally { image.onload = image.onerror = null; URL.revokeObjectURL(url); }
  }
  function revokeGridURLs() { gridURLs.forEach(url => URL.revokeObjectURL(url)); gridURLs = []; }
  function releasePhoto() {
    $("album-viewer-image").removeAttribute("src");
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = null;
  }
  const filtered = () => photos.filter(photo => filter === "All" || photo.author === filter);
  function renderGrid() {
    revokeGridURLs(); const grid = $("album-grid"); grid.replaceChildren();
    const list = filtered();
    $("album-count").textContent = `${list.length} ${list.length === 1 ? "memory" : "memories"}`;
    $("album-empty").hidden = list.length > 0;
    $("album-empty-title").textContent = filter === "All" ? "Our story starts here." : `A little space for ${filter}.`;
    $("album-empty-copy").textContent = filter === "All" ? "Add a photo of a little moment you want to keep." : `No photos from ${filter} yet.`;
    $("album-more").hidden = list.length <= visibleCount;
    for (const photo of list.slice(0, visibleCount)) {
      const card = document.createElement("button"); card.type = "button"; card.className = "album-card";
      card.setAttribute("aria-label", `Open photo from ${photo.author}${photo.caption ? `: ${photo.caption}` : ""}`);
      const img = document.createElement("img"); const url = photo.thumbnailURL;
      img.src = url; img.alt = photo.caption || `A moment from ${photo.author}`; img.loading = "lazy"; img.decoding = "async";
      const body = document.createElement("span"); body.className = "album-card-copy";
      const author = document.createElement("span"); author.className = "album-card-author"; author.textContent = `From ${photo.author}`;
      const caption = document.createElement("span"); caption.className = "album-card-caption"; caption.textContent = photo.caption || "A little moment";
      const date = document.createElement("span"); date.className = "album-card-date"; date.textContent = `Added ${dateLabel(photo.addedAt)}`;
      body.append(author, caption, date); card.append(img, body);
      card.addEventListener("click", () => openPhoto(photo.id)); grid.append(card);
    }
  }
  async function loadPhotos() {
    if (!cloud.member || loading || uploading || document.hidden) return;
    loading = true;
    const version = ++loadVersion;
    try {
      const items = await read("metadata"); if (version !== loadVersion) return;
      const changed = photos !== items;
      photos = items.filter(p => authors.includes(p.author) && p.thumbnailURL).sort((a, b) => b.addedAt - a.addedAt || a.id.localeCompare(b.id));
      if (changed || !$("album-grid").children.length) renderGrid();
    } catch (error) {
      if (version !== loadVersion) return;
      $("album-count").textContent = "Album unavailable";
      $("album-status").textContent = `Could not open the album. ${error.message || "Please check your connection."}`;
    } finally {
      loading = false;
      if (version !== loadVersion && cloud.member) loadPhotos();
    }
  }
  function uploadButtons() {
    $("album-add").disabled = uploading || !cloud.member;
    $("album-add").textContent = uploading ? "Adding photos…" : "Add Photos";
    $("album-author").disabled = true;
    $("album-author").value = cloud.member?.name || "Lexie";
    $("album-caption").disabled = uploading || !cloud.member;
  }
  $("album-add").addEventListener("click", () => { if (!uploading) $("album-files").click(); });
  $("album-files").addEventListener("change", async () => {
    const files = [...$("album-files").files]; $("album-files").value = "";
    if (!files.length || uploading || !cloud.member) return;
    const ownerId = cloud.member.id;
    const author = cloud.member.name, caption = $("album-caption").value.trim();
    if (!authors.includes(author)) return;
    uploading = true; uploadButtons();
    const progress = $("album-progress"); progress.max = files.length; progress.value = 0; progress.hidden = false;
    let added = 0; const failures = [];
    for (const [index, file] of files.entries()) {
      $("album-status").textContent = `Adding photo ${index + 1} of ${files.length}…`;
      try {
        const record = await preparePhoto(file, author, caption);
        if (cloud.member?.id !== ownerId) throw new Error("Your sign-in changed. Please sign in again.");
        await writePhoto(record); added++;
      }
      catch (error) { failures.push(`${file.name}: ${error.name === "QuotaExceededError" ? "Browser storage is full." : error.message || "Could not save this photo."}`); }
      progress.value = index + 1;
    }
    uploading = false;
    if (added && cloud.member?.id === ownerId) { filter = "All"; updateFilters(); visibleCount = 24; await loadPhotos(); }
    $("album-status").textContent = `${added ? `${added} ${added === 1 ? "photo" : "photos"} added. ` : ""}${failures.length ? `${failures.length} could not be added. ${failures.slice(0, 2).join(" ")}` : "Saved for both of us."}`;
    if (!failures.length) $("album-caption").value = "";
    uploading = false; progress.hidden = true; uploadButtons();
  });
  function updateFilters() {
    box.querySelectorAll("[data-album-filter]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.albumFilter === filter)));
  }
  box.querySelectorAll("[data-album-filter]").forEach(button => button.addEventListener("click", () => {
    filter = button.dataset.albumFilter; visibleCount = 24; updateFilters(); renderGrid();
  }));
  $("album-more").addEventListener("click", () => { visibleCount += 24; renderGrid(); });

  async function showPhoto(index) {
    if (!viewerList.length || removing) return;
    viewIndex = Math.max(0, Math.min(viewerList.length - 1, index));
    const photo = viewerList[viewIndex], version = ++photoVersion; currentId = photo.id;
    releasePhoto(); $("album-viewer-image").hidden = true;
    $("album-viewer-loading").hidden = false; $("album-viewer-loading").textContent = "Opening photo…";
    $("album-viewer-status").textContent = "";
    $("album-viewer-count").textContent = `${viewIndex + 1} / ${viewerList.length}`;
    $("album-viewer-caption").textContent = photo.caption || "A little moment, kept together.";
    $("album-viewer-meta").textContent = `From ${photo.author} · Added ${dateLabel(photo.addedAt)}`;
    $("album-remove").hidden = photo.authorId !== cloud.member?.id;
    $("album-previous").disabled = viewIndex === 0; $("album-next").disabled = viewIndex === viewerList.length - 1;
    try {
      const stored = await read("photos", photo.id);
      if (version !== photoVersion || !viewer.open) return;
      if (!(stored?.image instanceof Blob)) throw new Error("This photo could not be found.");
      photoURL = URL.createObjectURL(stored.image);
      const image = $("album-viewer-image");
      image.onload = () => { if (version === photoVersion) { image.hidden = false; $("album-viewer-loading").hidden = true; } };
      image.onerror = () => { if (version === photoVersion) $("album-viewer-loading").textContent = "This photo could not display."; };
      image.alt = photo.caption || `A photo from ${photo.author}`; image.src = photoURL;
    } catch (error) { if (version === photoVersion) $("album-viewer-loading").textContent = error.message || "Could not open this photo."; }
  }
  function openPhoto(id) {
    viewerList = filtered().slice(); const index = viewerList.findIndex(p => p.id === id);
    if (index < 0) return;
    viewer.showModal(); showPhoto(index);
  }
  function cleanupViewer() {
    photoVersion++; currentId = null; swipe = null;
    $("album-viewer-image").onload = $("album-viewer-image").onerror = null;
    releasePhoto(); viewerList = [];
  }
  $("album-close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("close", cleanupViewer);
  viewer.addEventListener("click", event => {
    const rect = viewer.getBoundingClientRect();
    if (event.target === viewer && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) viewer.close();
  });
  $("album-previous").addEventListener("click", () => showPhoto(viewIndex - 1));
  $("album-next").addEventListener("click", () => showPhoto(viewIndex + 1));
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); showPhoto(viewIndex + (event.key === "ArrowRight" ? 1 : -1)); }
  });
  $("album-viewer-stage").addEventListener("pointerdown", event => {
    if (event.pointerType === "touch") swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  $("album-viewer-stage").addEventListener("pointerup", event => {
    if (!swipe || swipe.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y; swipe = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) showPhoto(viewIndex + (dx < 0 ? 1 : -1));
  });
  $("album-viewer-stage").addEventListener("pointercancel", () => { swipe = null; });
  $("album-remove").addEventListener("click", async () => {
    if (!currentId || removing) return;
    if (!window.confirm("Remove this photo from our shared album? This cannot be undone.")) return;
    const id = currentId, index = viewIndex; removing = true;
    $("album-remove").disabled = true; $("album-previous").disabled = $("album-next").disabled = true;
    try {
      await writePhoto({ id }, true);
      photos = photos.filter(p => p.id !== id); viewerList = viewerList.filter(p => p.id !== id); renderGrid();
      removing = false;
      if (viewer.open && currentId === id && viewerList.length) await showPhoto(Math.min(index, viewerList.length - 1));
      else if (viewer.open && !viewerList.length) viewer.close();
    } catch (error) { $("album-viewer-status").textContent = `Could not remove photo. ${error.message || "Please try again."}`; }
    finally {
      removing = false; $("album-remove").disabled = false;
      $("album-previous").disabled = viewIndex === 0; $("album-next").disabled = viewIndex >= viewerList.length - 1;
    }
  });
  window.addEventListener("hashchange", () => {
    if (location.hash !== "#album" && viewer.open) viewer.close();
    if (location.hash === "#album" && !uploading) loadPhotos();
  });
  window.addEventListener("pagehide", () => { if (viewer.open) viewer.close(); });
  $("album-refresh").addEventListener("click", () => loadPhotos());
  function resetAccount() {
    loadVersion++; remoteSignature = ""; thumbnailExpires = 0;
    photos = []; filter = "All"; visibleCount = 24;
    if (viewer.open) viewer.close();
    cleanupViewer(); updateFilters(); renderGrid(); uploadButtons();
    $("album-status").textContent = ""; $("album-caption").value = "";
    if (cloud.member) loadPhotos();
  }
  window.addEventListener("bu-auth", resetAccount);
  cloud.ready.then(() => { uploadButtons(); if (cloud.member) loadPhotos(); });
  setInterval(() => { if (location.hash === "#album" && !document.hidden && !viewer.open) loadPhotos(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && location.hash === "#album") loadPhotos(); });
})();
/* END OF ALBUM.JS */
