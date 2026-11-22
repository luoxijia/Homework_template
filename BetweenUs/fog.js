(() => {
  "use strict";

  const page = document.getElementById("view-fog");
  const old = page?.querySelector(".next-page");
  if (!old) return;
  const W = 1000, H = 750;
  const $ = id => document.getElementById(id);
  const cloud = window.BetweenUs;
  const canvas = (w = W, h = H) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  };
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const round = n => Math.round(n * 100) / 100;
  const formatTime = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
  const dateLabel = date => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(date));
  const seedValue = () => Math.floor(Math.random() * 4294967296);
  function randomGenerator(seed) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* Replayable glass. Its state contains no camera or audio data. */
  class Glass {
    constructor(target, seed) {
      this.ctx = target.getContext("2d");
      this.mask = canvas(); this.ink = this.mask.getContext("2d");
      this.texture = canvas();
      this.time = 0; this.level = 0; this.breathing = false; this.travel = 0;
      const random = randomGenerator(seed);
      const tx = this.texture.getContext("2d");
      for (let i = 0; i < 15000; i++) {
        tx.fillStyle = random() > .5 ? "rgba(255,255,255,.13)" : "rgba(105,90,115,.045)";
        tx.fillRect(random() * W, random() * H, 1.3, 1.3);
      }
      this.drops = Array.from({ length: 115 }, (_, i) => ({
        x: random() * W, y: random() * H,
        r: i < 12 ? 4 + random() * 4 : 1 + random() * 2.5,
        speed: i < 6 ? 3 + random() * 9 : 0, seed: random() * 6.28
      }));
    }
    advance(time) {
      const dt = Math.max(0, time - this.time) / 1000;
      if (dt === 0) return;
      const start = this.level;
      if (this.breathing) {
        const rise = Math.min(dt, (1 - start) * 2.4);
        this.level = Math.min(1, start + dt / 2.4);
        this.travel += start * rise + rise * rise / 4.8 + (dt - rise);
        const ink = this.ink;
        ink.save(); ink.globalCompositeOperation = "destination-out";
        ink.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * 1.8)})`;
        ink.fillRect(0, 0, W, H); ink.restore();
      } else this.travel += start * dt;
      this.time = time;
    }
    apply(event) {
      this.advance(event.t);
      if (event.type === "fog") this.breathing = event.on;
      if (event.type === "line") {
        const ink = this.ink;
        ink.save(); ink.globalCompositeOperation = "source-over";
        ink.strokeStyle = ink.fillStyle = "white";
        ink.shadowColor = "white"; ink.shadowBlur = 3;
        ink.lineWidth = 24; ink.lineCap = "round";
        ink.beginPath(); ink.moveTo(event.x1, event.y1); ink.lineTo(event.x2, event.y2); ink.stroke();
        ink.beginPath(); ink.arc(event.x2, event.y2, 12, 0, Math.PI * 2); ink.fill(); ink.restore();
      }
    }
    render(drawCamera = null) {
      const ctx = this.ctx, level = this.level;
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      if (level <= 0) return;
      if (drawCamera) {
        ctx.save(); ctx.globalAlpha = level * .8; ctx.filter = "blur(9px)";
        drawCamera(ctx); ctx.restore();
      }
      const haze = ctx.createRadialGradient(W * .5, H * .6, 30, W * .5, H * .5, W * .8);
      haze.addColorStop(0, `rgba(248,242,249,${level * .86})`);
      haze.addColorStop(1, `rgba(227,219,234,${level * .7})`);
      ctx.fillStyle = haze; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = level; ctx.drawImage(this.texture, 0, 0);
      for (const d of this.drops) {
        const y = ((d.y + d.speed * this.travel + 12) % (H + 24)) - 12;
        const x = d.x + (d.speed ? Math.sin(y / 65 + d.seed) * 1.5 : 0);
        const r = d.r * (.5 + level * .5);
        if (d.speed) {
          ctx.beginPath(); ctx.moveTo(x, y - r * 4); ctx.lineTo(x, y);
          ctx.strokeStyle = "rgba(255,255,255,.15)"; ctx.lineWidth = r * .65; ctx.stroke();
        }
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.25, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(111,104,133,.10)"; ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = .8; ctx.stroke();
        ctx.beginPath(); ctx.arc(x - r * .25, y - r * .4, Math.max(.6, r * .24), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(this.mask, 0, 0); ctx.globalCompositeOperation = "source-over";
    }
  }

  /* Store only the explicitly whitelisted replay timeline in our shared space. */
  async function storeReplay(record) {
    await cloud.saveReplay(record);
  }
  async function getReplays() {
    return cloud.listReplays();
  }
  function makeRecord(seed, events, duration) {
    const clean = events.map(event => event.type === "fog"
      ? { t: event.t, type: "fog", on: Boolean(event.on) }
      : { t: event.t, type: "line", x1: event.x1, y1: event.y1, x2: event.x2, y2: event.y2 });
    clean.push({ t: duration, type: "fog", on: false });
    return {
      version: 1, id: window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
      createdAt: Date.now(), seed, duration, events: clean
    };
  }

  const style = document.createElement("style");
  style.textContent = `
    .air-workspace{max-width:900px;padding:22px;border:1px solid #e6dcd9;border-radius:24px;background:#fcf9f6}
    .air-tabs{display:flex;gap:6px;padding:5px;border-radius:14px;background:#eee7ef;margin-bottom:20px;width:max-content}
    .air-tabs button{border:0;background:transparent;border-radius:10px;padding:12px 24px;font:inherit;color:#806c78}
    .air-tabs button[aria-selected="true"]{background:#fffcfa;color:#62496b;box-shadow:0 2px 8px #5036470b}
    .air-stage{position:relative;aspect-ratio:4/3;overflow:hidden;border-radius:18px;background:linear-gradient(135deg,#eee4ef,#f4e5e8)}
    .air-stage video,.air-stage canvas{position:absolute;inset:0;width:100%;height:100%}
    .air-stage video{object-fit:cover;transform:scaleX(-1)}
    .air-stage canvas{pointer-events:none}
    .air-empty{position:absolute;inset:0;display:grid;place-content:center;text-align:center;color:#806c78;font-size:18px;padding:20px}
    .air-controls{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
    .air-controls button,.air-memory button,.air-more{min-height:46px;padding:10px 18px;border:1px solid #d9c9dc;border-radius:12px;background:#eee3ef;color:#62496b;font:inherit;font-size:14px}
    .air-controls .air-primary{background:#795c80;color:white}
    .air-controls button:disabled{opacity:.45;cursor:default}
    .air-status,.air-hint,.air-memory p{margin-top:15px;font-size:14px;color:#806c78;line-height:1.7}
    .air-stage.air-replay-stage,.air-memory-preview{background:radial-gradient(ellipse at 50% 55%,#d7c9e4,#b9a7cc)}
    .air-memory-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:18px}
    .air-memory{border:1px solid #e6dcd9;border-radius:18px;overflow:hidden;background:#fffaf8}
    .air-memory-preview{display:block;width:100%;height:auto;aspect-ratio:4/3}
    .air-memory-body{padding:17px}
    .air-memory h3{font-size:16px;font-weight:500;margin:0}
    .air-memory p{margin:6px 0 14px;font-size:13px}
    .air-replay-top{display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:14px}
    .air-replay-top h2{font-size:20px;font-weight:500;margin:0}
    .air-replay-top button{background:transparent;border:0;font:inherit;color:#795c80;min-height:44px}
    .air-progress{display:flex;align-items:center;gap:12px;margin-top:15px}
    .air-progress input{min-width:0;flex:1;min-height:35px;padding:0;border:0;accent-color:#795c80}
    .air-progress span{white-space:nowrap;font-size:13px;color:#806c78;font-variant-numeric:tabular-nums}
    .air-more{margin-top:18px}
    @media(max-width:699px){.air-workspace{padding:14px}.air-memory-grid{grid-template-columns:1fr}.air-controls button{flex:1 1 auto}.air-tabs button{padding:12px 20px}}
  `;
  document.head.appendChild(style);
  const box = document.createElement("div");
  box.className = "air-workspace";
  box.innerHTML = `
    <div class="air-tabs" role="tablist" aria-label="Fog Window">
      <button id="air-create-tab" role="tab" aria-selected="true" aria-controls="air-create" tabindex="0">Create</button>
      <button id="air-memories-tab" role="tab" aria-selected="false" aria-controls="air-memories" tabindex="-1">Memories</button>
    </div>
    <section id="air-create" role="tabpanel" aria-labelledby="air-create-tab">
      <div class="air-stage">
        <video id="air-video" autoplay muted playsinline aria-label="Camera preview"></video>
        <div id="air-empty" class="air-empty">A little window between us. ♡</div>
        <canvas id="air-fog" width="1000" height="750" aria-label="Condensation glass"></canvas>
        <canvas id="air-cursor" width="1000" height="750" aria-hidden="true"></canvas>
      </div>
      <div class="air-controls">
        <button class="air-primary" id="air-start" type="button">Start Camera</button>
        <button id="air-clear" type="button" disabled>Clear Window</button>
        <button id="air-stop" type="button" disabled>Stop Camera</button>
        <button class="air-primary" id="air-save" type="button" disabled>Save Replay</button>
      </div>
      <p id="air-status" class="air-status" role="status">Start your camera to begin.</p>
      <p id="air-save-status" class="air-status" role="status" hidden></p>
      <p class="air-hint">Hold your mouth open to slowly fog the glass.<br>Pinch firmly to write. Open your fingers to pause.</p>
      <p class="air-hint">Replay saves your writing and fog effects only. No camera footage or audio.</p>
    </section>
    <section id="air-memories" role="tabpanel" aria-labelledby="air-memories-tab" hidden>
      <p class="air-hint">Little traces of love, shared between us.</p>
      <button id="air-refresh" class="air-more" type="button">Refresh Memories</button>
      <p id="air-memory-status" class="air-status" role="status"></p>
      <div id="air-memory-grid" class="air-memory-grid"></div>
      <button id="air-more" class="air-more" type="button" hidden>Show more</button>
      <section id="air-player" hidden aria-label="Replay player">
        <div class="air-replay-top"><h2 id="air-replay-title">A little love</h2><button id="air-close-player" type="button">Back to Memories</button></div>
        <div class="air-stage air-replay-stage"><canvas id="air-playback" width="1000" height="750" aria-label="Writing replay on lavender glass"></canvas></div>
        <div class="air-controls"><button id="air-play" class="air-primary" type="button">Play</button><button id="air-restart" type="button">Restart</button></div>
        <div class="air-progress"><input id="air-seek" type="range" min="0" max="1000" value="0" aria-label="Replay position"><span id="air-play-time">0:00 / 0:00</span></div>
        <p class="air-hint">Just the glass, your words, and the way you wrote them.</p>
      </section>
    </section>`;
  old.replaceWith(box);

  const video = $("air-video");
  const cursor = $("air-cursor").getContext("2d");
  const input = canvas(640, 480), inputCtx = input.getContext("2d");
  let seed = seedValue(), glass = new Glass($("air-fog"), seed);
  let events = [], origin = null, recordedTime = 0, lastSavedCount = 0, saving = false;
  let modelsPromise, stream, active = false, busy = false, run = 0;
  let mouthSince = null, mouthSeen = 0;
  let pinching = false, pinchSince = null, pinchFrames = 0;
  let smooth = null, previous = null, handSeen = 0;
  let animation = 0, lastFrame = 0, inferenceTail = Promise.resolve();
  let memoryRequest = 0, memoryItems = [], visibleCount = 12;
  let replay = null, playbackGlass = null, playbackIndex = 0, playbackPosition = 0;
  let playing = false, playbackFrame = 0, playbackStart = 0;
  const hasWriting = () => events.some(event => event.type === "line");
  const timeNow = () => Math.max(glass.time, origin === null ? recordedTime : performance.now() - origin);

  function emit(event) {
    if (origin === null && event.type === "fog" && event.on) origin = performance.now() - recordedTime;
    if (origin === null) return;
    const entry = { ...event, t: round(timeNow()) };
    glass.apply(entry); events.push(entry); buttons();
  }
  function setBreathing(on) {
    if (glass.breathing !== on) emit({ type: "fog", on });
  }
  function resetPen() {
    pinching = false; pinchSince = null; pinchFrames = 0;
    previous = smooth = null; cursor.clearRect(0, 0, W, H);
  }
  function newWindow() {
    seed = seedValue(); glass = new Glass($("air-fog"), seed);
    events = []; origin = null; recordedTime = 0; lastSavedCount = 0;
    $("air-save-status").hidden = true;
    mouthSince = null; resetPen(); glass.render(); buttons();
  }
  function cover(context, mirrored = false) {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) return;
    const scale = Math.max(context.canvas.width / w, context.canvas.height / h);
    context.save();
    if (mirrored) { context.translate(context.canvas.width, 0); context.scale(-1, 1); }
    context.drawImage(video, (context.canvas.width - w * scale) / 2,
      (context.canvas.height - h * scale) / 2, w * scale, h * scale);
    context.restore();
  }
  function renderGlass(now) {
    if (!active) return;
    if (now - lastFrame >= 30) {
      lastFrame = now;
      if (now - mouthSeen > 1000) setBreathing(false);
      if (now - handSeen > 320) resetPen();
      glass.advance(timeNow()); glass.render(context => cover(context, true));
    }
    animation = requestAnimationFrame(renderGlass);
  }
  function checkMouth(face) {
    const p = face?.keypoints;
    if (!p?.[291]) { mouthSince = null; setBreathing(false); return "Face not found"; }
    const now = performance.now(); mouthSeen = now;
    const ratio = distance(p[13], p[14]) / Math.max(distance(p[61], p[291]), 1);
    if (ratio > .25) {
      if (mouthSince === null) mouthSince = now;
      const ready = now - mouthSince > 350;
      setBreathing(ready);
      return ready ? "Glass is slowly fogging…" : "Hold your mouth open…";
    }
    mouthSince = null; setBreathing(false); return "Mouth ready";
  }
  function checkHand(hand) {
    const p = hand?.keypoints;
    if (!p?.[17] || (hand.confidence ?? 1) < .8) { resetPen(); return "Show one hand clearly"; }
    const now = performance.now(); handSeen = now;
    const palm = Math.max(distance(p[5], p[17]), distance(p[0], p[9]), 1);
    if (palm < 35) { resetPen(); return "Bring your hand a little closer"; }
    const ratio = distance(p[4], p[8]) / palm;
    const wasPinching = pinching;
    if (ratio > .34) { pinching = false; pinchSince = null; pinchFrames = 0; previous = null; }
    else if (!pinching && ratio < .22) {
      if (pinchSince === null) pinchSince = now;
      pinchFrames++; if (pinchFrames >= 2 && now - pinchSince >= 80) pinching = true;
    } else if (!pinching) { pinchSince = null; pinchFrames = 0; }
    const point = { x: (1 - p[8].x / 640) * W, y: p[8].y / 480 * H };
    if (point.x < 0 || point.x > W || point.y < 0 || point.y > H) { resetPen(); return "Keep your hand in view"; }
    if (smooth && distance(smooth, point) > 110) { resetPen(); smooth = point; return "Move your hand slowly"; }
    smooth = smooth ? { x: smooth.x + (point.x - smooth.x) * .65, y: smooth.y + (point.y - smooth.y) * .65 } : point;
    cursor.clearRect(0, 0, W, H); cursor.beginPath();
    cursor.arc(smooth.x, smooth.y, pinching ? 10 : 7, 0, Math.PI * 2);
    cursor.fillStyle = pinching ? "#795c80" : "#fff9ff"; cursor.fill();
    cursor.strokeStyle = "#795c80"; cursor.lineWidth = 2; cursor.stroke();
    if (!wasPinching || !pinching) previous = null;
    if (pinching && glass.level > .06) {
      const from = previous || smooth;
      emit({ type: "line", x1: round(from.x), y1: round(from.y), x2: round(smooth.x), y2: round(smooth.y) });
      previous = { ...smooth };
    } else previous = null;
    return pinching ? (glass.level > .06 ? "Writing" : "Open your mouth to add fog") : "Pen lifted · pinch firmly to write";
  }
  function loadModels() {
    if (!modelsPromise) modelsPromise = (async () => {
      await cloud.loadTracking();
      if (!window.ml5?.faceMesh || !window.ml5?.handPose) throw new Error("ml5 did not load. Refresh with an internet connection.");
      const face = await ml5.faceMesh({ maxFaces: 1, refineLandmarks: false, flipped: false });
      const hand = await ml5.handPose({ maxHands: 1, modelType: "full", flipped: false });
      await Promise.all([face.ready, hand.ready]); return { face, hand };
    })().catch(error => { modelsPromise = null; throw error; });
    return modelsPromise;
  }
  function buttons() {
    $("air-start").disabled = busy || active || saving || !cloud.member;
    $("air-stop").disabled = (!busy && !active) || saving;
    $("air-clear").disabled = saving || (!active && !events.length);
    $("air-save").disabled = saving || !cloud.member || !hasWriting() || events.length === lastSavedCount;
    $("air-save").textContent = saving ? "Saving…" : "Save Replay";
  }
  function stop(message = "Your camera is off. Your writing is still here.") {
    setBreathing(false); recordedTime = timeNow(); origin = null;
    run++; active = busy = false; cancelAnimationFrame(animation);
    stream?.getTracks().forEach(track => track.stop()); stream = null; video.srcObject = null;
    $("air-empty").hidden = events.length > 0;
    resetPen(); glass.render(); buttons(); $("air-status").textContent = message;
  }
  async function detectLoop(models, token) {
    let tick = 0, mouthStatus = "Mouth ready";
    try {
      while (active && token === run) {
        await inferenceTail; if (!active || token !== run) return;
        const task = (async () => {
          if (!video.videoWidth || video.readyState < 2) return;
          cover(inputCtx); const started = performance.now();
          const hands = await models.hand.detect(input);
          if (!active || token !== run) return;
          let handStatus;
          if (performance.now() - started > 450) { resetPen(); handStatus = "Tracking slowly · move gently"; }
          else handStatus = checkHand(hands[0]);
          if (tick++ % 3 === 0) {
            cover(inputCtx); const faces = await models.face.detect(input);
            if (!active || token !== run) return;
            mouthStatus = checkMouth(faces[0]);
          }
          $("air-status").textContent = `${mouthStatus} · ${handStatus}`;
        })();
        inferenceTail = task.catch(() => {}); await task;
        await new Promise(resolve => setTimeout(resolve, 15));
      }
    } catch (error) { if (token === run) stop(`Tracking error: ${error.message || error}`); }
  }
  $("air-start").addEventListener("click", async () => {
    if (busy || active || !cloud.member) return;
    busy = true; const token = ++run; buttons();
    $("air-status").textContent = "Waiting for camera access…";
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      if (token !== run || page.hidden || $("air-create").hidden) { media.getTracks().forEach(t => t.stop()); if (token === run) stop(); return; }
      stream = media; video.muted = true; video.autoplay = true; video.playsInline = true;
      video.srcObject = stream; $("air-empty").hidden = true;
      $("air-status").textContent = "Starting camera preview…";
      await video.play(); if (token !== run) return;
      $("air-status").textContent = "Loading face and hand tracking… First use may take a minute.";
      const models = await loadModels(); if (token !== run) return;
      active = true; busy = false; mouthSince = null;
      if (events.length) origin = performance.now() - recordedTime;
      mouthSeen = lastFrame = performance.now(); buttons();
      animation = requestAnimationFrame(renderGlass); detectLoop(models, token);
    } catch (error) { if (token === run) stop(`Start error: ${error.message || error}`); }
  });
  $("air-clear").addEventListener("click", () => {
    if (saving) return;
    newWindow(); $("air-empty").hidden = active;
    $("air-status").textContent = "New window. Open your mouth to add fog.";
  });
  $("air-stop").addEventListener("click", () => stop());
  $("air-save").addEventListener("click", async () => {
    if (saving || !hasWriting() || events.length === lastSavedCount) return;
    const count = events.length, duration = round(timeNow());
    const record = makeRecord(seed, events, duration);
    saving = true; buttons();
    $("air-save-status").hidden = false;
    $("air-save-status").textContent = "Saving your replay…";
    try {
      await storeReplay(record); lastSavedCount = count;
      $("air-save-status").textContent = "Saved for both of us. No camera footage or audio was saved.";
    } catch (error) {
      $("air-save-status").textContent = `Could not save. Your drawing is still here. ${error.message || "Check your internet connection and try again."}`;
    } finally { saving = false; buttons(); }
  });

  /* Camera-free playback: only Glass + the saved event timeline. */
  function paintReplay(target, record, time) {
    const result = new Glass(target, record.seed);
    let index = 0;
    while (index < record.events.length && record.events[index].t <= time) result.apply(record.events[index++]);
    result.advance(time); result.render();
    return { result, index };
  }
  function playbackControls() {
    $("air-play").textContent = playing ? "Pause" : playbackPosition >= (replay?.duration || 0) ? "Play Again" : "Play";
    $("air-seek").value = replay ? String(Math.round(playbackPosition / Math.max(1, replay.duration) * 1000)) : "0";
    $("air-play-time").textContent = `${formatTime(playbackPosition)} / ${formatTime(replay?.duration || 0)}`;
  }
  function pausePlayback() {
    playing = false; cancelAnimationFrame(playbackFrame); playbackControls();
  }
  function seekReplay(time) {
    if (!replay) return;
    playbackPosition = Math.max(0, Math.min(replay.duration, time));
    const state = paintReplay($("air-playback"), replay, playbackPosition);
    playbackGlass = state.result; playbackIndex = state.index; playbackControls();
  }
  function playbackTick(now) {
    if (!playing || !replay) return;
    playbackPosition = Math.min(replay.duration, now - playbackStart);
    while (playbackIndex < replay.events.length && replay.events[playbackIndex].t <= playbackPosition) playbackGlass.apply(replay.events[playbackIndex++]);
    playbackGlass.advance(playbackPosition); playbackGlass.render(); playbackControls();
    if (playbackPosition >= replay.duration) { playing = false; playbackControls(); return; }
    playbackFrame = requestAnimationFrame(playbackTick);
  }
  function playReplay() {
    if (!replay || playing) return;
    if (playbackPosition >= replay.duration) seekReplay(0);
    playing = true; playbackStart = performance.now() - playbackPosition;
    playbackControls(); playbackFrame = requestAnimationFrame(playbackTick);
  }
  function closePlayer() {
    pausePlayback(); $("air-player").hidden = true;
    $("air-memory-grid").hidden = false;
    $("air-more").hidden = visibleCount >= memoryItems.length;
    replay = null;
  }
  function openReplay(record) {
    stop(); pausePlayback(); replay = record;
    $("air-memory-grid").hidden = true; $("air-more").hidden = true;
    $("air-player").hidden = false;
    $("air-replay-title").textContent = `A little love · ${dateLabel(record.createdAt)}`;
    seekReplay(0); playReplay();
    $("air-play").focus({ preventScroll: true });
  }
  function renderMemoryCards() {
    const grid = $("air-memory-grid"); grid.replaceChildren();
    for (const record of memoryItems.slice(0, visibleCount)) {
      const card = document.createElement("article"); card.className = "air-memory";
      const preview = canvas(); preview.className = "air-memory-preview";
      preview.setAttribute("aria-label", "Final writing on lavender glass");
      paintReplay(preview, record, record.duration);
      const body = document.createElement("div"); body.className = "air-memory-body";
      const title = document.createElement("h3"); title.textContent = record.author ? `From ${record.author}` : "A little love";
      const detail = document.createElement("p"); detail.textContent = `${dateLabel(record.createdAt)} · ${formatTime(record.duration)} · Replay`;
      const play = document.createElement("button"); play.type = "button"; play.textContent = "Play Replay";
      play.setAttribute("aria-label", `Play replay from ${dateLabel(record.createdAt)}`);
      play.addEventListener("click", () => openReplay(record));
      body.append(title, detail, play); card.append(preview, body); grid.append(card);
    }
    $("air-more").hidden = visibleCount >= memoryItems.length;
  }
  async function loadMemories() {
    if (!cloud.member) return;
    const token = ++memoryRequest;
    $("air-memory-status").textContent = "Opening your memories…";
    try {
      const records = await getReplays(); if (token !== memoryRequest) return;
      memoryItems = records.filter(record => record.version === 1 && Array.isArray(record.events)); visibleCount = 12;
      $("air-memory-status").textContent = memoryItems.length ? "" : "No replays yet. Create a little love, then save it here.";
      renderMemoryCards();
    } catch (error) {
      if (token !== memoryRequest) return;
      $("air-memory-status").textContent = `Could not open memories. ${error.message || "Check your internet connection."}`;
      $("air-memory-grid").replaceChildren();
    }
  }
  function selectTab(name) {
    const memories = name === "memories";
    $("air-create").hidden = memories; $("air-memories").hidden = !memories;
    for (const tab of ["create", "memories"]) {
      const selected = tab === name;
      $(`air-${tab}-tab`).setAttribute("aria-selected", String(selected));
      $(`air-${tab}-tab`).tabIndex = selected ? 0 : -1;
    }
    if (memories) { stop(); closePlayer(); loadMemories(); }
    else { memoryRequest++; pausePlayback(); }
  }
  $("air-create-tab").addEventListener("click", () => selectTab("create"));
  $("air-memories-tab").addEventListener("click", () => selectTab("memories"));
  box.querySelector('[role="tablist"]').addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const name = event.key === "Home" ? "create" : event.key === "End" ? "memories" : $("air-create").hidden ? "create" : "memories";
    selectTab(name); $(`air-${name}-tab`).focus();
  });
  $("air-play").addEventListener("click", () => playing ? pausePlayback() : playReplay());
  $("air-restart").addEventListener("click", () => { pausePlayback(); seekReplay(0); playReplay(); });
  $("air-seek").addEventListener("input", () => { if (replay) { const time = Number($("air-seek").value) / 1000 * replay.duration; pausePlayback(); seekReplay(time); } });
  $("air-close-player").addEventListener("click", closePlayer);
  $("air-more").addEventListener("click", () => { visibleCount += 12; renderMemoryCards(); });
  window.addEventListener("hashchange", () => { if (location.hash !== "#fog") { stop(); pausePlayback(); } });
  window.addEventListener("pagehide", () => { stop(); pausePlayback(); });
  $("air-refresh").addEventListener("click", () => loadMemories());
  let checkingMemories = false;
  async function refreshMemories() {
    if (!cloud.member || checkingMemories || document.hidden || location.hash !== "#fog" || $("air-memories").hidden || replay) return;
    checkingMemories = true;
    const version = cloud.epoch;
    try {
      const rows = await cloud.replayHeads();
      if (version !== cloud.epoch) return;
      if (JSON.stringify(rows.map(row => row.id)) !== JSON.stringify(memoryItems.map(item => item.id))) await loadMemories();
    } catch (error) { $("air-memory-status").textContent = `Could not refresh memories. ${error.message || "Please try again."}`; }
    finally { checkingMemories = false; }
  }
  window.addEventListener("bu-auth", () => {
    stop(); closePlayer(); newWindow();
    memoryRequest++; memoryItems = []; $("air-memory-grid").replaceChildren();
    $("air-memory-status").textContent = ""; $("air-save-status").hidden = true;
    $("air-status").textContent = "Start your camera to begin.";
    buttons();
    if (cloud.member && !$("air-memories").hidden) loadMemories();
  });
  setInterval(refreshMemories, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshMemories(); });
  cloud.ready.then(buttons);
  buttons();
})();
/* END OF FOG.JS — SAVE REPLAY */
