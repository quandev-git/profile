/* ==========================================================================
   HOÀNG ANH QUÂN — Cinema recap (toàn màn hình)
   - Khi vào trang: màn hình hỏi "Watch recap / Enter site" (mỗi phiên một lần)
   - Player: letterbox, title card, chuyển cảnh đa dạng, light leak, film grain,
     Ken Burns, caption mask-reveal, HUD tự ẩn, end card
   - Ảnh lấy từ .gallery, thêm ảnh vào gallery là recap tự có
   - Mở lại: [data-recap-open] · ?recap trên URL để luôn hiện màn hỏi
   ========================================================================== */
(function () {
  "use strict";
  if (window.__haqRecap) return;
  window.__haqRecap = true;

  const doc = document;
  const root = doc.documentElement;
  if (typeof Element.prototype.animate !== "function") return;   // trình duyệt quá cũ: bỏ qua

  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => mqReduce.matches;
  const KEY = "haq-recap-gate";
  const TITLE_MS = 3800, DUR = 5000, XF = 1400, END_GAP = 600;
  const EASE = "cubic-bezier(.22, 1, .36, 1)";
  const EASE_IO = "cubic-bezier(.65, 0, .35, 1)";
  const pad = (n) => String(n).padStart(2, "0");
  const store = {
    get() { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } },
    set() { try { sessionStorage.setItem(KEY, "1"); } catch (e) { /* bỏ qua */ } },
  };

  function boot() {
    const shots = [...doc.querySelectorAll(".gallery .photo[data-lightbox]")].map((a) => {
      const img = a.querySelector("img");
      const [title, ...rest] = (a.dataset.caption || img?.alt || "").split(" — ");
      const w = +(img?.getAttribute("width") || 1), h = +(img?.getAttribute("height") || 1);
      const sub = rest.join(" — ");
      return { src: a.getAttribute("href"), alt: img?.alt || "", r: w / h, title, sub: sub && sub[0].toUpperCase() + sub.slice(1) };
    });
    const N = shots.length;
    if (!N) return;

    const total = Math.round((TITLE_MS + N * DUR + 2000) / 1000);
    const runtime = total >= 60 ? `${Math.floor(total / 60)} min ${pad(total % 60)} s` : `${total} s`;
    const bgPick = [0, Math.floor(N / 2), N - 1].map((i) => shots[i].src);

    /* ---------------- DOM ---------------- */
    const cin = doc.createElement("div");
    cin.className = "cin";
    cin.hidden = true;
    cin.setAttribute("role", "dialog");
    cin.setAttribute("aria-modal", "true");
    cin.setAttribute("aria-label", "Moments recap");
    cin.innerHTML = `
      <div class="cin__gate" data-gate>
        <div class="cin__gate-bg" aria-hidden="true">${bgPick.map((s) => `<div><img data-src="${s}" alt="" decoding="async"></div>`).join("")}</div>
        <div class="cin__gate-inner">
          <p class="cin__kicker"><span class="cin__kline"></span>A visual diary <span aria-hidden="true">·</span> Hoàng Anh Quân</p>
          <h2 class="cin__gate-title"><span class="cin__ln"><span>Moments</span></span><span class="cin__ln"><em>Recap</em></span></h2>
          <p class="cin__gate-meta">${N} moments <i></i> ${runtime} <i></i> Full screen</p>
          <div class="cin__gate-actions">
            <button class="cin__cta" type="button" data-play>
              <span class="cin__cta-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M5 3v10l8-5z"/></svg></span>
              Watch recap
            </button>
            <button class="cin__skip" type="button" data-skip>Enter site</button>
          </div>
          <p class="cin__hint"><kbd>Space</kbd> pause <i></i> <kbd>←</kbd><kbd>→</kbd> skip <i></i> <kbd>Esc</kbd> leave</p>
        </div>
      </div>

      <div class="cin__player" data-player hidden>
        <div class="cin__stage" data-stage></div>
        <div class="cin__leak" data-leak aria-hidden="true"></div>
        <div class="cin__vignette" aria-hidden="true"></div>
        <div class="cin__grain" aria-hidden="true"></div>
        <div class="cin__bar cin__bar--top" aria-hidden="true"></div>
        <div class="cin__bar cin__bar--bottom" aria-hidden="true"></div>

        <div class="cin__card" data-intro aria-hidden="true">
          <p class="cin__card-kicker">Hoàng Anh Quân presents</p>
          <p class="cin__card-title">Sky <em>&amp;</em> Ocean</p>
          <p class="cin__card-sub">${N} moments between sky and sea</p>
        </div>

        <div class="cin__cap" data-cap aria-live="polite">
          <span class="cin__num" data-num></span>
          <span class="cin__rule" data-rule></span>
          <p class="cin__title"><span data-title></span></p>
          <p class="cin__sub" data-sub></p>
        </div>

        <div class="cin__card cin__card--end" data-end>
          <p class="cin__card-kicker">Fin</p>
          <p class="cin__card-title cin__card-title--end">Still young. Still trying.<br><em>Still chasing the light.</em></p>
          <div class="cin__gate-actions">
            <button class="cin__cta" type="button" data-again>
              <span class="cin__cta-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M8 2.5a5.5 5.5 0 1 0 5.4 6.6h-1.6A4 4 0 1 1 8 4c1.1 0 2.1.5 2.8 1.2L8.8 7.2H14V2l-1.9 1.9A5.5 5.5 0 0 0 8 2.5z"/></svg></span>
              Watch again
            </button>
            <button class="cin__skip" type="button" data-close>Enter site</button>
          </div>
        </div>

        <div class="cin__hud" data-hud>
          <div class="cin__top">
            <span class="cin__brand"><span class="cin__dot"></span>Moments recap</span>
            <ol class="cin__prog" data-prog aria-hidden="true"></ol>
            <span class="cin__count" data-count aria-hidden="true"></span>
            <button class="cin__ico" type="button" data-close aria-label="Close recap">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.6 2.5 8 6.9l4.4-4.4 1.1 1.1L9.1 8l4.4 4.4-1.1 1.1L8 9.1l-4.4 4.4-1.1-1.1L6.9 8 2.5 3.6z"/></svg>
            </button>
          </div>
          <div class="cin__ctrls">
            <button class="cin__ico" type="button" data-prev aria-label="Previous moment">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.6 2.4 5 8l5.6 5.6 1.1-1.1L7.2 8l4.5-4.5z"/></svg>
            </button>
            <button class="cin__ico cin__ico--lg" type="button" data-toggle aria-label="Pause">
              <svg class="i-pause" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zm5 0h3v11H9z"/></svg>
              <svg class="i-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.2v11.6L13.5 8z"/></svg>
            </button>
            <button class="cin__ico" type="button" data-next aria-label="Next moment">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.4 2.4 11 8l-5.6 5.6-1.1-1.1L8.8 8 4.3 3.5z"/></svg>
            </button>
            <button class="cin__ico" type="button" data-fs aria-label="Full screen">
              <svg class="i-fs" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h4.5v1.5h-3v3H2zm7.5 0H14v4.5h-1.5v-3h-3zM2 9.5h1.5v3h3V14H2zm10.5 0H14V14H9.5v-1.5h3z"/></svg>
              <svg class="i-fs-off" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2h1.5v4.5H2V5h3zm4.5 0H11v3h3v1.5H9.5zM2 9.5h4.5V14H5v-3H2zm7.5 0H14V11h-3v3H9.5z"/></svg>
            </button>
          </div>
        </div>
      </div>`;
    doc.body.appendChild(cin);

    const $ = (s) => cin.querySelector(s);
    const gate = $("[data-gate]"), player = $("[data-player]"), stage = $("[data-stage]");
    const leak = $("[data-leak]"), intro = $("[data-intro]"), end = $("[data-end]");
    const cap = $("[data-cap]"), capNum = $("[data-num]"), capRule = $("[data-rule]");
    const capTitle = $("[data-title]"), capSub = $("[data-sub]");
    const prog = $("[data-prog]"), count = $("[data-count]"), toggleBtn = $("[data-toggle]");

    const segs = shots.map(() => doc.createElement("li"));
    segs.forEach((li) => { li.appendChild(doc.createElement("i")); prog.appendChild(li); });

    const slides = shots.map((s) => {
      const f = doc.createElement("figure");
      f.className = "cin__slide";
      f.style.setProperty("--r", s.r.toFixed(4));
      f.innerHTML = `<img class="cin__back" alt="" decoding="async"><div class="cin__frame"><img class="cin__media" decoding="async"></div>`;
      f.querySelector(".cin__media").alt = s.alt;
      stage.appendChild(f);
      return f;
    });
    const load = (i) => {
      const f = slides[i];
      if (!f || f.dataset.loaded) return;
      f.dataset.loaded = "1";
      f.querySelectorAll("img").forEach((im) => { im.src = shots[i].src; });
    };

    /* ---------------- Trạng thái ---------------- */
    let phase = "off";        // off | gate | intro | slides | end
    let cur = -1, clock = null, raf = 0, userPaused = false, idleT = 0, capToken = 0, lastFocus = null;
    const shells = [...doc.querySelectorAll("body > header, body > main, body > footer, body > .skip-link")];

    /* Chuyển cảnh vào: xoay vòng 4 kiểu, nhẹ nhàng */
    const TRANS = [
      (d) => [{ opacity: 0, transform: "scale(1.1)", filter: "blur(14px) brightness(1.4)" }, { opacity: 1, transform: "scale(1)", filter: "blur(0) brightness(1)" }],
      (d) => [{ clipPath: d > 0 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)", transform: `translateX(${d > 0 ? 4 : -4}%)` }, { clipPath: "inset(0 0 0 0)", transform: "translateX(0)" }],
      () => [{ clipPath: "inset(100% 0 0 0)", transform: "translateY(8%) scale(1.04)" }, { clipPath: "inset(0 0 0 0)", transform: "translateY(0) scale(1)" }],
      () => [{ opacity: 0, filter: "brightness(2.2) saturate(.4)" }, { opacity: 1, filter: "brightness(1) saturate(1)" }],
    ];
    const KB = [
      [{ transform: "scale(1.03) translate3d(-1.2%, .8%, 0)" }, { transform: "scale(1.14) translate3d(1.2%, -.8%, 0)" }],
      [{ transform: "scale(1.15) translate3d(1%, 1%, 0)" }, { transform: "scale(1.03) translate3d(-1%, -.6%, 0)" }],
      [{ transform: "scale(1.05) translate3d(1.4%, 0, 0)" }, { transform: "scale(1.15) translate3d(-1.4%, .8%, 0)" }],
      [{ transform: "scale(1.14) translate3d(0, -1.2%, 0)" }, { transform: "scale(1.03) translate3d(0, 1.2%, 0)" }],
    ];

    function layoutOf(r) {
      const vr = innerWidth / innerHeight, k = r / vr;
      if (vr >= 1) return k < .72 ? "side" : "bleed";
      return k > 1.75 ? "top" : "bleed";
    }
    function applyLayout(i) {
      const L = layoutOf(shots[i].r);
      const f = slides[i];
      f.classList.toggle("is-side", L === "side");
      f.classList.toggle("is-top", L === "top");
      cin.dataset.layout = L;
      cin.style.setProperty("--r", shots[i].r.toFixed(4));
    }

    function paintProg(p) {
      segs.forEach((li, i) => li.style.setProperty("--p", i < cur ? 1 : i === cur ? Math.min(1, p) : 0));
    }

    /* Mọi animation của player: tạm dừng / chạy tiếp */
    const anims = () => cin.getAnimations({ subtree: true });
    function freeze() { anims().forEach((a) => { if (a.playState === "running") a.pause(); }); }
    function thaw() { anims().forEach((a) => { if (a.playState === "paused") a.play(); }); }
    const paused = () => userPaused || doc.hidden;
    function syncPause() {
      paused() ? freeze() : thaw();
      cin.classList.toggle("is-paused", userPaused);
      toggleBtn.setAttribute("aria-label", userPaused ? "Play" : "Pause");
    }

    /* ---------------- Caption ---------------- */
    function caption(i) {
      const token = ++capToken;
      const s = shots[i];
      const out = cap.animate([{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-10px)" }],
        { duration: still() ? 1 : 380, easing: EASE_IO, fill: "forwards" });
      out.finished.then(() => {
        if (token !== capToken) return;
        capNum.innerHTML = `<b>${pad(i + 1)}</b><span>/ ${pad(N)}</span>`;
        capTitle.textContent = s.title;
        capSub.textContent = s.sub || "";
        out.cancel();
        if (still()) return;
        const base = XF * .5;
        capNum.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 900, delay: base, easing: EASE, fill: "both" });
        capRule.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 1100, delay: base + 120, easing: EASE, fill: "both" });
        capTitle.animate([{ transform: "translateY(110%)" }, { transform: "translateY(0)" }], { duration: 1200, delay: base + 200, easing: EASE, fill: "both" });
        capSub.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 1000, delay: base + 420, easing: EASE, fill: "both" });
        if (paused()) freeze();
      }).catch(() => {});
    }
    function hideCaption() {
      capToken++;
      cap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
    }

    /* ---------------- Light leak ---------------- */
    function flash() {
      if (still()) return;
      leak.style.setProperty("--lx", (15 + Math.random() * 70).toFixed(0) + "%");
      leak.style.setProperty("--ly", (10 + Math.random() * 50).toFixed(0) + "%");
      leak.animate([{ opacity: 0 }, { opacity: .75, offset: .35 }, { opacity: 0 }], { duration: 1700, easing: "ease-out" });
    }

    /* ---------------- Slides ---------------- */
    function show(i, dir = 1) {
      if (i < 0) i = 0;
      if (i >= N) { finish(); return; }
      phase = "slides";
      const prev = slides[cur];
      cur = i;
      load(i); load(i + 1); load(i + 2);

      // Dọn các slide cũ ngoài slide trước đó
      slides.forEach((f, k) => {
        if (k === i || f === prev) return;
        f.classList.remove("is-on");
        f.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      });
      if (intro.classList.contains("is-shown")) hideIntro();
      if (end.classList.contains("is-shown")) hideEnd();

      const f = slides[i];
      f.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      applyLayout(i);
      stage.appendChild(f);                         // lên trên cùng
      f.classList.add("is-on");

      const media = f.querySelector(".cin__media");
      const kbFrames = still() ? [{ transform: "scale(1.02)" }, { transform: "scale(1.02)" }] : KB[i % KB.length];
      clock = media.animate(kbFrames, { duration: DUR + XF, easing: "linear", fill: "both" });
      if (!still()) {
        f.animate(TRANS[i % TRANS.length](dir), { duration: XF, easing: EASE_IO, fill: "backwards" });
        f.querySelector(".cin__back").animate([{ transform: "scale(1.25)" }, { transform: "scale(1.1)" }], { duration: DUR + XF, easing: "linear", fill: "both" });
        if (prev && prev !== f) {
          prev.animate([{ transform: "scale(1)", filter: "brightness(1)" }, { transform: "scale(1.05)", filter: "brightness(.5)" }],
            { duration: XF, easing: EASE_IO, fill: "forwards" });
        }
        if (i % 2 === 0) flash();
      }
      setTimeout(() => {
        if (prev && prev !== slides[cur]) {
          prev.classList.remove("is-on");
          prev.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        }
      }, still() ? 0 : XF + 60);

      caption(i);
      count.textContent = `${pad(i + 1)} / ${pad(N)}`;
      paintProg(0);
      if (paused()) freeze();
    }

    function loop() {
      raf = requestAnimationFrame(loop);
      if (phase !== "slides" || !clock) return;
      const t = +clock.currentTime || 0;
      paintProg(t / DUR);
      if (t >= DUR && !paused()) { clock = null; show(cur + 1, 1); }
    }

    /* ---------------- Title & end card ---------------- */
    function playIntro() {
      phase = "intro";
      cur = -1;
      load(0); load(1);
      hideEnd();
      hideCaption();
      slides.forEach((f) => { f.classList.remove("is-on"); f.getAnimations({ subtree: true }).forEach((a) => a.cancel()); });
      paintProg(0);
      count.textContent = `00 / ${pad(N)}`;
      intro.classList.add("is-shown");
      const kids = [...intro.children];
      if (still()) {
        intro.style.opacity = 1;
        const t = intro.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1800 });
        t.finished.then(() => phase === "intro" && show(0)).catch(() => {});
        return;
      }
      intro.style.opacity = 1;
      kids[0].animate([{ opacity: 0, letterSpacing: ".9em" }, { opacity: 1, letterSpacing: ".42em" }], { duration: 1600, delay: 300, easing: EASE, fill: "both" });
      kids[1].animate([{ opacity: 0, transform: "scale(1.08)", filter: "blur(10px)" }, { opacity: 1, transform: "scale(1)", filter: "blur(0)" }], { duration: 1800, delay: 650, easing: EASE, fill: "both" });
      kids[2].animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 1200, delay: 1300, easing: EASE, fill: "both" });
      const t = intro.animate([{ opacity: 1 }, { opacity: 1, offset: .82 }, { opacity: 0 }], { duration: TITLE_MS, easing: "linear", fill: "forwards" });
      t.finished.then(() => phase === "intro" && show(0)).catch(() => {});
    }
    function hideIntro() {
      intro.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      intro.classList.remove("is-shown");
      intro.style.opacity = 0;
    }

    function finish() {
      phase = "end";
      cin.classList.add("is-end");
      clock = null;
      paintProg(1);
      segs.forEach((li) => li.style.setProperty("--p", 1));
      hideCaption();
      const last = slides[cur];
      if (last && !still()) last.animate([{ filter: "brightness(1) blur(0)" }, { filter: "brightness(.28) blur(8px)" }], { duration: 1400, easing: EASE_IO, fill: "forwards" });
      end.classList.add("is-shown");
      end.style.opacity = 1;
      const kids = [...end.children];
      if (!still()) {
        kids.forEach((k, n) => k.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }],
          { duration: 1200, delay: END_GAP + n * 260, easing: EASE, fill: "both" }));
      }
      wake();
      setTimeout(() => end.querySelector("[data-again]")?.focus({ preventScroll: true }), still() ? 0 : END_GAP + 600);
    }
    function hideEnd() {
      cin.classList.remove("is-end");
      end.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      end.classList.remove("is-shown");
      end.style.opacity = 0;
    }

    /* ---------------- HUD tự ẩn ---------------- */
    function wake() {
      cin.classList.remove("is-idle");
      clearTimeout(idleT);
      if (phase === "slides" || phase === "intro") idleT = setTimeout(() => cin.classList.add("is-idle"), 2600);
    }

    /* ---------------- Fullscreen ---------------- */
    const fsEl = () => doc.fullscreenElement || doc.webkitFullscreenElement;
    function enterFs() {
      const fn = cin.requestFullscreen || cin.webkitRequestFullscreen;
      if (!fn || fsEl()) return;
      try { const p = fn.call(cin, { navigationUI: "hide" }); p && p.catch && p.catch(() => {}); } catch (e) { /* bỏ qua */ }
    }
    function exitFs() {
      const fn = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (fn && fsEl()) { try { const p = fn.call(doc); p && p.catch && p.catch(() => {}); } catch (e) { /* bỏ qua */ } }
    }
    const syncFs = () => cin.classList.toggle("is-fs", !!fsEl());
    doc.addEventListener("fullscreenchange", syncFs);
    doc.addEventListener("webkitfullscreenchange", syncFs);

    /* ---------------- Mở / đóng ---------------- */
    function lockPage(on) {
      root.classList.toggle("cin-open", on);
      shells.forEach((n) => { on ? n.setAttribute("inert", "") : n.removeAttribute("inert"); });
      doc.dispatchEvent(new CustomEvent("haq:cinema", { detail: { open: on } }));
    }

    function openGate() {
      if (phase !== "off") return;
      phase = "gate";
      lastFocus = doc.activeElement;
      cin.hidden = false;
      player.hidden = true;
      gate.hidden = false;
      cin.classList.add("is-gate");
      gate.querySelectorAll("img[data-src]").forEach((im) => { im.src = im.dataset.src; im.removeAttribute("data-src"); });
      lockPage(true);
      cin.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still() ? 1 : 700, easing: EASE });
      setTimeout(() => $("[data-play]").focus({ preventScroll: true }), 50);
    }

    function startPlayer() {
      store.set();
      if (phase === "off") { lastFocus = doc.activeElement; cin.hidden = false; lockPage(true); }
      enterFs();                                     // cần chạy trong cử chỉ người dùng
      userPaused = false;
      cin.classList.remove("is-paused");
      const goPlay = () => {
        gate.hidden = true;
        cin.classList.remove("is-gate");
        player.hidden = false;
        cin.classList.add("is-cinema");
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
        playIntro();
        wake();
        toggleBtn.focus({ preventScroll: true });
      };
      if (phase === "gate" && !still()) {
        phase = "intro";
        const a = gate.animate([{ opacity: 1, transform: "scale(1)", filter: "blur(0)" }, { opacity: 0, transform: "scale(1.06)", filter: "blur(8px)" }],
          { duration: 700, easing: EASE_IO, fill: "forwards" });
        a.finished.then(() => { a.cancel(); goPlay(); }).catch(goPlay);
      } else goPlay();
    }

    function close() {
      if (phase === "off") return;
      store.set();
      const done = () => {
        phase = "off";
        cancelAnimationFrame(raf);
        clearTimeout(idleT);
        clock = null; cur = -1; capToken++;
        anims().forEach((a) => a.cancel());
        slides.forEach((f) => f.classList.remove("is-on"));
        hideIntro(); hideEnd();
        cin.hidden = true;
        cin.classList.remove("is-cinema", "is-gate", "is-idle", "is-paused");
        lockPage(false);
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      };
      exitFs();
      if (still()) { done(); return; }
      const a = cin.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: EASE_IO, fill: "forwards" });
      a.finished.then(() => { done(); a.cancel(); }).catch(done);
    }

    function step(d) {
      wake();
      if (phase === "intro") { if (d > 0) show(0, 1); return; }
      if (phase === "end") { if (d < 0) show(N - 1, -1); return; }
      if (phase === "slides") show(cur + d, d);
    }
    function togglePause() {
      if (phase !== "slides" && phase !== "intro") return;
      userPaused = !userPaused;
      syncPause();
      wake();
    }

    /* ---------------- Sự kiện ---------------- */
    cin.addEventListener("click", (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (t.closest("[data-play]") || t.closest("[data-again]")) { startPlayer(); return; }
      if (t.closest("[data-skip]") || t.closest("[data-close]")) { close(); return; }
      if (t.closest("[data-prev]")) { step(-1); return; }
      if (t.closest("[data-next]")) { step(1); return; }
      if (t.closest("[data-toggle]")) { togglePause(); return; }
      if (t.closest("[data-fs]")) { fsEl() ? exitFs() : enterFs(); return; }
      if (t.closest(".cin__stage, .cin__vignette, .cin__grain") && phase === "slides") togglePause();   // chạm vào ảnh: dừng/chạy
    });
    cin.addEventListener("pointermove", wake, { passive: true });
    cin.addEventListener("pointerdown", wake, { passive: true });

    let sx = null;
    player.addEventListener("pointerdown", (e) => { sx = e.pointerType === "mouse" ? null : e.clientX; });
    player.addEventListener("pointerup", (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx; sx = null;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    });

    cin.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (phase === "gate") {
        if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); startPlayer(); }
      } else if (e.key === " " || e.key === "k") {
        if (e.target instanceof HTMLButtonElement && e.key === " ") return;   // nút tự xử lý
        e.preventDefault(); togglePause();
      } else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
      else if (e.key === "f") { fsEl() ? exitFs() : enterFs(); }
      else wake();
      // giữ focus trong dialog
      if (e.key === "Tab") {
        const f = [...cin.querySelectorAll("button")].filter((b) => b.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    doc.addEventListener("visibilitychange", () => { if (phase === "slides" || phase === "intro") syncPause(); });
    addEventListener("resize", () => { if (phase === "slides" && cur >= 0) applyLayout(cur); }, { passive: true });

    doc.addEventListener("click", (e) => {
      const t = e.target instanceof Element ? e.target.closest("[data-recap-open]") : null;
      if (!t) return;
      e.preventDefault();
      startPlayer();
    });

    /* ---------------- Lời mời xem recap ----------------
       Không chặn nội dung: một thẻ nhỏ ở góc, mỗi phiên một lần.
       ?recap = mở thẳng màn hỏi toàn màn hình như trước. */
    const thumb = (src) => src.replace(/\.jpg$/, "-480.webp");
    function showInvite() {
      if (phase !== "off" || doc.querySelector(".cin-invite")) return;
      const inv = doc.createElement("aside");
      inv.className = "cin-invite";
      inv.setAttribute("aria-label", "Moments recap");
      inv.innerHTML = `
        <button class="cin-invite__main" type="button">
          <span class="cin-invite__thumbs" aria-hidden="true">${bgPick.map((src) => `<img src="${thumb(src)}" alt="" decoding="async">`).join("")}<i><svg viewBox="0 0 16 16"><path d="M5 3v10l8-5z"/></svg></i></span>
          <span class="cin-invite__text"><b>Watch the recap</b><small>${N} moments · ${runtime}</small></span>
        </button>
        <button class="cin-invite__x" type="button" aria-label="Dismiss">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.6 2.5 8 6.9l4.4-4.4 1.1 1.1L9.1 8l4.4 4.4-1.1 1.1L8 9.1l-4.4 4.4-1.1-1.1L6.9 8 2.5 3.6z"/></svg>
        </button>`;
      const bye = () => { store.set(); inv.classList.remove("is-in"); setTimeout(() => inv.remove(), 500); };
      inv.querySelector(".cin-invite__main").addEventListener("click", () => { bye(); startPlayer(); });
      inv.querySelector(".cin-invite__x").addEventListener("click", bye);
      doc.addEventListener("haq:cinema", (e) => { if (e.detail?.open) inv.remove(); });
      doc.body.appendChild(inv);
      requestAnimationFrame(() => requestAnimationFrame(() => inv.classList.add("is-in")));
    }
    const whenFree = (fn, ms) => {
      const go = () => setTimeout(fn, ms);
      if (window.__haqCelebrating) doc.addEventListener("haq:celebrate-end", go, { once: true });
      else go();
    };
    if (/[?&]recap\b/.test(location.search)) whenFree(openGate, 350);
    else if (!store.get()) whenFree(showInvite, 4000);
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
