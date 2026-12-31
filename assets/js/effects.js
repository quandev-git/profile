/* ==========================================================================
   HOÀNG ANH QUÂN — Hệ thống hiệu ứng cinematic
   Không phụ thuộc thư viện. Nếu file này lỗi, trang vẫn dùng được:
   anchor cuộn native, ảnh mở bằng link thường, nội dung không bị ẩn.

   initWaterDropEffect()    A. giọt nước + gợn sóng tại vị trí click
   initPageTransitions()    B. chuyển cảnh giữa các section
   initGalleryTransitions() C. lightbox mở từ thumbnail, crossfade ảnh
   initCursorParallax()     D/F. parallax chuột + cuộn ở hero, cursor glow, ánh phản chiếu ảnh
   initButtonRipple()       E. ripple trong nút
   initScrollReveal()       F. reveal khi cuộn + trạng thái header + nav đang xem
   ========================================================================== */
(function () {
  "use strict";
  if (window.__haqFx) return;            // không khởi tạo / gắn listener hai lần
  window.__haqFx = true;

  const doc = document;
  const root = doc.documentElement;
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const mqFine = matchMedia("(hover: hover) and (pointer: fine)");
  const canAnimate = typeof Element.prototype.animate === "function";

  const EASE_OUT = "cubic-bezier(.22, 1, .36, 1)";
  const EASE_IN_OUT = "cubic-bezier(.65, 0, .35, 1)";
  const EASE_FLIP = "cubic-bezier(.2, .8, .2, 1)";
  const RADIUS = 14;

  const motionOK = () => canAnimate && !mqReduce.matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const plainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  const closest = (e, sel) => (e.target instanceof Element ? e.target.closest(sel) : null);

  function el(tag, cls, parent) {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (parent) parent.appendChild(n);
    return n;
  }

  /** Web Animations API có kiểm tra: trả về null khi không nên/không thể chạy. */
  function play(node, keyframes, options) {
    if (!node || !motionOK()) return null;
    try { return node.animate(keyframes, options); } catch (_) { return null; }
  }
  const settled = (a) => (a ? a.finished.then(() => {}, () => {}) : Promise.resolve());

  let fxLayer = null;
  function getFxLayer() {
    if (!fxLayer) {
      fxLayer = el("div", "fx-layer");
      fxLayer.setAttribute("aria-hidden", "true");
      doc.body.appendChild(fxLayer);
    }
    return fxLayer;
  }

  /* ------------------------------------------------------------------------
     A. Giọt nước chạm mặt nước
     ------------------------------------------------------------------------ */
  const MAX_DROPS = 6;
  const NO_DROP = "input, textarea, select, option, label, [contenteditable], .btn, .lb__btn, [data-lightbox], [data-no-water]";

  function initWaterDropEffect() {
    if (!canAnimate) return;
    const live = [];

    doc.addEventListener("click", (e) => {
      // detail === 0: click sinh ra từ bàn phím — không có toạ độ thật
      if (!motionOK() || e.button !== 0 || e.detail === 0) return;
      const zone = closest(e, "[data-water]");
      if (!zone || closest(e, NO_DROP)) return;
      const sel = window.getSelection && getSelection();
      if (sel && !sel.isCollapsed && String(sel).trim()) return;   // đang chọn văn bản
      spawnDrop(e.clientX, e.clientY, live);
    }, { passive: true });
  }

  function spawnDrop(x, y, live) {
    while (live.length >= MAX_DROPS) live.shift().remove();

    const drop = el("div", "drop", getFxLayer());
    drop.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    live.push(drop);

    const base = clamp(Math.min(innerWidth, innerHeight) * .26, 110, 210);
    const anims = [];
    const part = (cls, size) => {
      const p = el("span", cls, drop);
      if (size) p.style.setProperty("--size", Math.round(size) + "px");
      return p;
    };

    // 1. điểm sáng lúc chạm
    anims.push(play(part("drop__flash"), [
      { opacity: 0, transform: "scale(.2)" },
      { opacity: 1, transform: "scale(1)", offset: .25 },
      { opacity: 0, transform: "scale(1.7)" },
    ], { duration: 340, easing: "ease-out" }));

    // 2. vùng lõm khúc xạ ở tâm
    anims.push(play(part("drop__dimple"), [
      { opacity: 0, transform: "scale(.2)" },
      { opacity: .9, transform: "scale(.7)", offset: .2 },
      { opacity: 0, transform: "scale(1.5)" },
    ], { duration: 640, easing: EASE_OUT }));

    // 3. các vòng gợn: khác cỡ, tốc độ, độ mờ; méo nhẹ bằng scale lệch trục + xoay ngẫu nhiên
    const rings = [
      // màu,                   cỡ,  ms,   trễ, độ đậm
      ["drop__ring--white",     .55,  680,   0, .95],
      ["drop__ring--cyan",      .9,   920,  70, .85],
      ["drop__ring--sea",       1.2, 1120, 160, .7],
      ["drop__ring--cyan",      1.45, 1200, 280, .35],
    ];
    for (const [mod, k, duration, delay, peak] of rings) {
      const rot = rand(0, 360), sx = rand(.94, 1.06), sy = rand(.94, 1.06);
      anims.push(play(part("drop__ring " + mod, base * k), [
        { opacity: 0, transform: `rotate(${rot}deg) scale(.04)` },
        { opacity: peak, transform: `rotate(${rot + 4}deg) scale(${.3 * sx}, ${.3 * sy})`, offset: .16 },
        { opacity: peak * .55, offset: .6 },
        { opacity: 0, transform: `rotate(${rot + 10}deg) scale(${sx}, ${sy})` },
      ], { duration, delay, easing: "cubic-bezier(.12, .6, .3, 1)", fill: "backwards" }));
    }

    // 4. cung sáng phản chiếu trên gợn
    const gr = rand(-70, 10);
    anims.push(play(part("drop__glint", base * .8), [
      { opacity: 0, transform: `rotate(${gr}deg) scale(.1)` },
      { opacity: .9, transform: `rotate(${gr + 8}deg) scale(.45)`, offset: .25 },
      { opacity: 0, transform: `rotate(${gr + 18}deg) scale(1)` },
    ], { duration: 780, delay: 40, easing: EASE_OUT, fill: "backwards" }));

    // 5. vài giọt li ti bắn lên rồi rơi
    const beads = 5, start = rand(0, Math.PI * 2);
    for (let i = 0; i < beads; i++) {
      const a = start + (i / beads) * Math.PI * 2 + rand(-.35, .35);
      const d = rand(16, 38), s = rand(.6, 1.25);
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d * .7;
      anims.push(play(part("drop__bead"), [
        { opacity: 0, transform: `translate(0, 0) scale(${s})` },
        { opacity: .95, transform: `translate(${dx * .55}px, ${dy * .55 - 14}px) scale(${s})`, offset: .35 },
        { opacity: 0, transform: `translate(${dx}px, ${dy + 6}px) scale(${s * .6})` },
      ], { duration: rand(480, 660), delay: 20, easing: "cubic-bezier(.2, .7, .4, 1)", fill: "backwards" }));
    }

    // dọn DOM khi xong
    Promise.all(anims.map(settled)).then(() => {
      drop.remove();
      const i = live.indexOf(drop);
      if (i >= 0) live.splice(i, 1);
    });
  }

  /* ------------------------------------------------------------------------
     E. Ripple trong nút
     ------------------------------------------------------------------------ */
  function initButtonRipple() {
    if (!canAnimate) return;
    const SEL = ".btn, .lb__btn";

    const ripple = (btn, x, y) => {
      if (!motionOK() || btn.disabled || btn.getAttribute("aria-disabled") === "true") return;
      const r = btn.getBoundingClientRect();
      const px = x == null ? r.width / 2 : x - r.left;
      const py = y == null ? r.height / 2 : y - r.top;
      const size = 2 * Math.hypot(Math.max(px, r.width - px), Math.max(py, r.height - py));

      const old = btn.querySelectorAll(":scope > .btn-ripple");
      if (old.length > 2) old[0].remove();

      const s = el("span", "btn-ripple", btn);
      s.setAttribute("aria-hidden", "true");
      s.style.cssText = `width:${size}px;height:${size}px;left:${px - size / 2}px;top:${py - size / 2}px`;
      settled(play(s, [
        { transform: "scale(0)", opacity: .9 },
        { transform: "scale(1)", opacity: 0 },
      ], { duration: 680, easing: EASE_OUT })).then(() => s.remove());
    };

    doc.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const btn = closest(e, SEL);
      if (btn) ripple(btn, e.clientX, e.clientY);
    }, { passive: true });

    // Enter / Space: ripple từ tâm nút
    doc.addEventListener("click", (e) => {
      if (e.detail !== 0) return;
      const btn = closest(e, SEL);
      if (btn) ripple(btn);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     B. Chuyển cảnh giữa các section
     Lớp màn mỏng (tint + mây + vệt sáng + sóng) lướt qua, ở giữa cảnh chuyển
     vị trí cuộn (cắt cảnh), rồi nội dung mới hiện theo thứ tự tiêu đề → mô tả → ảnh.
     Không che toàn trang, không có màn hình loading.
     ------------------------------------------------------------------------ */
  const VEIL_HTML =
    '<div class="veil__tint"></div>' +
    '<span class="veil__cloud"></span><span class="veil__cloud"></span>' +
    '<div class="veil__sweep"></div>' +
    '<div class="veil__wave"><svg viewBox="0 0 1440 320" preserveAspectRatio="none" focusable="false">' +
      '<defs><linearGradient id="fxVeilWave" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#7fe9ff" stop-opacity=".26"/>' +
        '<stop offset=".35" stop-color="#1f78c4" stop-opacity=".16"/>' +
        '<stop offset="1" stop-color="#072a52" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      '<path d="M0 64 Q180 18 360 64 T720 64 T1080 64 T1440 64 V320 H0Z" fill="url(#fxVeilWave)"/>' +
      '<path d="M0 64 Q180 18 360 64 T720 64 T1080 64 T1440 64" fill="none" stroke="#e6fbff" stroke-opacity=".45" stroke-width="2"/>' +
    "</svg></div>";

  /** Thứ tự xuất hiện: chữ theo thứ tự DOM, ảnh luôn sau cùng. */
  function seqOf(scene) {
    const items = [...scene.querySelectorAll("[data-seq]")];
    return [...items.filter((n) => n.dataset.seq !== "media"), ...items.filter((n) => n.dataset.seq === "media")];
  }

  /** Mặt nước dâng lên để lộ ảnh (mask SVG dạng sóng — xem .fx-wave-reveal). */
  function waveReveal(node, delay) {
    if (!motionOK()) return;
    node.classList.remove("fx-wave-reveal");
    void node.offsetWidth;                     // khởi động lại animation CSS
    node.style.animationDelay = delay + "ms";
    node.classList.add("fx-wave-reveal");
    const end = (e) => {
      if (e.target !== node) return;
      node.classList.remove("fx-wave-reveal");
      node.style.animationDelay = "";
      node.removeEventListener("animationend", end);
      node.removeEventListener("animationcancel", end);
    };
    node.addEventListener("animationend", end);
    node.addEventListener("animationcancel", end);
  }

  /** Vệt sáng cyan quét ngang nội dung section. */
  function sweepScene(scene, delay = 60) {
    let s = scene.querySelector(":scope > .scene-sweep");
    if (!s) {
      s = el("div", "scene-sweep");
      s.setAttribute("aria-hidden", "true");
      el("span", "", s);
      scene.appendChild(s);
    }
    return play(s.firstChild, [
      { opacity: 0, transform: "translate3d(-110%, 0, 0) skewX(-12deg)" },
      { opacity: 1, offset: .3 },
      { opacity: 1, offset: .7 },
      { opacity: 0, transform: "translate3d(260%, 0, 0) skewX(-12deg)" },
    ], { duration: 980, delay, easing: EASE_IN_OUT, fill: "backwards" });
  }

  /** Nội dung section xuất hiện: blur-to-focus + scale rất nhẹ + parallax theo hướng đi. */
  function enterScene(scene, dir = 1) {
    if (!motionOK()) return [];
    const anims = [];
    seqOf(scene).forEach((node, i) => {
      const delay = 40 + i * 75;
      if (node.dataset.seq === "media") {
        // ảnh: không blur (tránh repaint lớn) — fade + trượt + mask sóng
        anims.push(play(node, [
          { opacity: 0, transform: `translate3d(0, ${dir * 30}px, 0) scale(.985)` },
          { opacity: 1, transform: "none" },
        ], { duration: 760, delay: delay + 40, easing: EASE_OUT, fill: "backwards" }));
        waveReveal(node, delay);
      } else {
        anims.push(play(node, [
          { opacity: 0, filter: "blur(8px)", transform: `translate3d(0, ${dir * 18}px, 0) scale(1.02)` },
          { opacity: 1, filter: "blur(0px)", transform: "none" },
        ], { duration: 640, delay, easing: EASE_OUT, fill: "backwards" }));
      }
    });
    anims.push(sweepScene(scene));
    return anims;
  }

  function jumpTo(y) {
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";           // bỏ qua scroll-behavior: smooth để cắt cảnh
    window.scrollTo(0, y);
    root.style.scrollBehavior = prev;
  }

  function initPageTransitions() {
    const scenes = [...doc.querySelectorAll("[data-scene]")];
    if (!scenes.length) return;
    scenes.forEach((s) => { if (!s.hasAttribute("tabindex")) s.setAttribute("tabindex", "-1"); });

    let veil = null, parts = null, running = [], token = 0;

    const buildVeil = () => {
      veil = el("div", "scene-veil", doc.body);
      veil.hidden = true;
      veil.setAttribute("aria-hidden", "true");
      veil.innerHTML = VEIL_HTML;
      parts = {
        tint: veil.querySelector(".veil__tint"),
        sweep: veil.querySelector(".veil__sweep"),
        clouds: veil.querySelectorAll(".veil__cloud"),
        wave: veil.querySelector(".veil__wave"),
      };
    };

    const topOf = (target) => {
      if (target === scenes[0]) return 0;
      const max = root.scrollHeight - innerHeight;
      return clamp(Math.round(target.getBoundingClientRect().top + scrollY), 0, max);
    };

    const go = (target) => {
      const my = ++token;
      running.forEach((a) => a && a.cancel());
      if (!veil) buildVeil();

      const to = topOf(target);
      const dir = to >= scrollY ? 1 : -1;
      const D = 820, CUT = 290;
      const { tint, sweep, clouds, wave } = parts;
      const flip = dir < 0 ? " scaleY(-1)" : "";
      wave.style.top = dir > 0 ? "100%" : "-46vh";

      veil.hidden = false;
      running = [
        play(tint, [{ opacity: 0 }, { opacity: 1, offset: .38 }, { opacity: 0 }],
          { duration: D, easing: "ease-in-out" }),
        // tiền cảnh: mây gần, nhanh nhất
        play(clouds[0], [
          { opacity: 0, transform: `translate3d(105vw, ${dir * 6}vh, 0)` },
          { opacity: .55, offset: .42 },
          { opacity: 0, transform: `translate3d(-75vw, ${-dir * 4}vh, 0)` },
        ], { duration: D + 80, easing: EASE_IN_OUT }),
        // trung cảnh: mây xa, chậm và mờ hơn, đi ngược chiều
        play(clouds[1], [
          { opacity: 0, transform: "translate3d(-55vw, 0, 0)" },
          { opacity: .36, offset: .45 },
          { opacity: 0, transform: "translate3d(60vw, 0, 0)" },
        ], { duration: D, easing: EASE_IN_OUT }),
        play(sweep, [
          { opacity: 0, transform: "translate3d(-50vw, 0, 0) skewX(-14deg)" },
          { opacity: 1, offset: .35 },
          { opacity: 1, offset: .6 },
          { opacity: 0, transform: "translate3d(120vw, 0, 0) skewX(-14deg)" },
        ], { duration: D, easing: EASE_IN_OUT }),
        // sóng dâng lên (đi xuống) hoặc tràn từ trên (đi lên) rồi rút
        play(wave, [
          { opacity: 0, transform: `translate3d(0, 0, 0)${flip}` },
          { opacity: 1, transform: `translate3d(0, ${-70 * dir}%, 0)${flip}`, offset: .42 },
          { opacity: 0, transform: `translate3d(0, ${-22 * dir}%, 0)${flip}` },
        ], { duration: D, easing: EASE_OUT }),
      ];

      setTimeout(() => {
        if (my !== token) return;
        jumpTo(to);
        if (location.hash !== "#" + target.id) history.pushState(null, "", "#" + target.id);
        target.focus({ preventScroll: true });
        running.push(...enterScene(target, dir));
      }, CUT);

      Promise.all(running.map(settled)).then(() => {
        if (my === token) veil.hidden = true;
      });
    };

    doc.addEventListener("click", (e) => {
      const a = closest(e, "a[data-scene-link]");
      if (!a || e.defaultPrevented || !plainClick(e)) return;
      const href = a.getAttribute("href") || "";
      if (href.charAt(0) !== "#") return;
      const target = doc.getElementById(decodeURIComponent(href.slice(1)));
      if (!target) return;
      if (!motionOK()) return;                     // giảm chuyển động: để anchor native xử lý
      e.preventDefault();
      go(target);
    });

    // Mở trang ở đầu: hero xuất hiện theo trình tự
    root.classList.remove("fx-intro");
    if (scrollY < innerHeight * .5 && !location.hash) enterScene(scenes[0], 1);
  }

  /* ------------------------------------------------------------------------
     C. Lightbox — ảnh mở rộng từ thumbnail (FLIP + clip-path, không méo ảnh)
     ------------------------------------------------------------------------ */
  const ICON = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  };

  function initGalleryTransitions() {
    if (!doc.querySelector("a[data-lightbox]")) return;

    let lb, stage, frame, img, shine, edge, halo, caption, countEl, textEl, btnClose, btnPrev, btnNext;
    let items = [], index = 0, isOpen = false, gen = 0, size = null;
    let inerted = [], captionAnims = [], swiped = false;

    const build = () => {
      lb = el("div", "lb", doc.body);
      lb.hidden = true;
      lb.setAttribute("role", "dialog");
      lb.setAttribute("aria-modal", "true");
      lb.setAttribute("aria-label", "Photo viewer");
      lb.innerHTML =
        '<div class="lb__backdrop"></div>' +
        '<figure class="lb__figure">' +
          '<div class="lb__stage">' +
            '<span class="lb__halo" aria-hidden="true"></span>' +
            '<div class="lb__frame"><img class="lb__img" alt="" draggable="false">' +
              '<span class="lb__shine" aria-hidden="true"></span><span class="lb__edge" aria-hidden="true"></span></div>' +
          "</div>" +
          '<figcaption class="lb__caption" aria-live="polite"><span class="lb__count"></span><span class="lb__text"></span></figcaption>' +
        "</figure>" +
        `<button class="lb__btn lb__close" type="button" aria-label="Close (Esc)">${ICON.close}</button>` +
        `<button class="lb__btn lb__prev" type="button" aria-label="Previous photo">${ICON.prev}</button>` +
        `<button class="lb__btn lb__next" type="button" aria-label="Next photo">${ICON.next}</button>`;

      const q = (s) => lb.querySelector(s);
      stage = q(".lb__stage"); frame = q(".lb__frame"); img = q(".lb__img");
      shine = q(".lb__shine"); edge = q(".lb__edge"); halo = q(".lb__halo");
      caption = q(".lb__caption"); countEl = q(".lb__count"); textEl = q(".lb__text");
      btnClose = q(".lb__close"); btnPrev = q(".lb__prev"); btnNext = q(".lb__next");

      btnClose.addEventListener("click", close);
      btnPrev.addEventListener("click", () => step(-1));
      btnNext.addEventListener("click", () => step(1));

      // chạm vào vùng trống quanh ảnh để đóng
      q(".lb__figure").addEventListener("click", (e) => {
        if (swiped) { swiped = false; return; }
        if (e.target === e.currentTarget || e.target === stage) close();
      });

      // vuốt ngang trên cảm ứng
      let sx = null, sy = 0;
      stage.addEventListener("pointerdown", (e) => { if (e.isPrimary) { sx = e.clientX; sy = e.clientY; } });
      stage.addEventListener("pointercancel", () => { sx = null; });
      stage.addEventListener("pointerup", (e) => {
        if (sx == null) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        sx = null;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          swiped = true;
          setTimeout(() => { swiped = false; }, 400);
          step(dx < 0 ? 1 : -1);
        }
      });
    };

    const pad = (n) => String(n).padStart(2, "0");
    const thumbImg = (link) => link.querySelector("img");
    const captionOf = (link) => link.dataset.caption || (thumbImg(link) && thumbImg(link).alt) || "";

    /** Kích thước khung vừa với sân khấu, giữ đúng tỉ lệ ảnh. */
    const fit = (link) => {
      const t = thumbImg(link);
      const w = (t && (t.naturalWidth || +t.getAttribute("width"))) || 1200;
      const h = (t && (t.naturalHeight || +t.getAttribute("height"))) || 900;
      const st = stage.getBoundingClientRect();
      const s = Math.min(st.width / w, st.height / h);
      return { w: Math.round(w * s), h: Math.round(h * s), cx: st.left + st.width / 2, cy: st.top + st.height / 2 };
    };
    const place = (node, sz) => {
      node.style.width = sz.w + "px";
      node.style.height = sz.h + "px";
      node.style.marginLeft = -sz.w / 2 + "px";
      node.style.marginTop = -sz.h / 2 + "px";
    };

    /**
     * Biến đổi đưa khung lightbox về đúng vị trí ảnh thumbnail:
     * scale đều (cover như object-fit) + clip-path cắt theo khung thumbnail → ảnh không bị méo.
     */
    const flipFrom = (link, sz) => {
      const box = link.getBoundingClientRect();
      if (!box.width || box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth) return null;
      const t = thumbImg(link);
      const ir = t ? t.getBoundingClientRect() : box;
      const s = Math.max(ir.width / sz.w, ir.height / sz.h);
      const icx = ir.left + ir.width / 2, icy = ir.top + ir.height / 2;
      const lx = (v) => (v - icx) / s + sz.w / 2;
      const ly = (v) => (v - icy) / s + sz.h / 2;
      const top = Math.max(0, ly(box.top)), bottom = Math.max(0, sz.h - ly(box.bottom));
      const left = Math.max(0, lx(box.left)), right = Math.max(0, sz.w - lx(box.right));
      const rad = parseFloat(getComputedStyle(link).borderTopLeftRadius) || RADIUS;
      return {
        transform: `translate(${icx - sz.cx}px, ${icy - sz.cy}px) scale(${s})`,
        clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round ${rad / s}px)`,
      };
    };
    const FULL_CLIP = `inset(0px 0px 0px 0px round ${RADIUS}px)`;

    /** Đặt nguồn ảnh; dùng ảnh thumbnail đã tải trước nếu ảnh lớn chưa sẵn sàng. */
    const setSource = (link) => {
      const t = thumbImg(link), full = link.href;
      img.alt = t ? t.alt : "";
      const pre = new Image();
      pre.src = full;
      if (pre.complete || !t || !t.currentSrc) {
        img.src = full;
      } else {
        img.src = t.currentSrc;
        pre.onload = () => { if (isOpen && items[index] === link) img.src = full; };
      }
      const decoded = img.decode ? img.decode().catch(() => {}) : Promise.resolve();
      return Promise.race([decoded, wait(300)]);
    };
    const preloadAround = (i) => {
      [i - 1, i + 1].forEach((j) => {
        const link = items[(j + items.length) % items.length];
        if (link) new Image().src = link.href;
      });
    };

    const writeCaption = (i) => {
      countEl.textContent = `${pad(i + 1)} / ${pad(items.length)}`;
      textEl.textContent = captionOf(items[i]);
    };

    const lift = (link, on) => { if (link) link.classList.toggle("is-lifted", on); };

    const setInert = (on) => {
      if (on) {
        for (const n of doc.body.children) {
          if (n === lb || n.tagName === "SCRIPT" || n.inert) continue;
          n.inert = true;
          n.setAttribute("inert", "");
          inerted.push(n);
        }
      } else {
        inerted.forEach((n) => { n.inert = false; n.removeAttribute("inert"); });
        inerted = [];
      }
    };

    const cancelFrameAnims = () => {
      stage.querySelectorAll(".lb__frame.is-leaving").forEach((n) => n.remove());
      if (frame.getAnimations) frame.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      if (halo.getAnimations) halo.getAnimations().forEach((a) => a.cancel());
      frame.style.opacity = "";
    };

    /** Vệt sáng xanh lướt qua ảnh + gợn nước ở mép khung. */
    const shimmer = (delay, strong) => {
      play(shine, [
        { opacity: 0, transform: "translateX(-35%)" },
        { opacity: 1, offset: .3 },
        { opacity: 0, transform: "translateX(35%)" },
      ], { duration: strong ? 1150 : 900, delay, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "backwards" });
      play(edge, [{ opacity: 0 }, { opacity: strong ? .85 : .5, offset: .3 }, { opacity: 0 }],
        { duration: 1000, delay: delay + 60, easing: "ease-out", fill: "backwards" });
      if (strong) {
        play(halo, [
          { opacity: 0, transform: "scale(1)" },
          { opacity: .75, offset: .14 },
          { opacity: 0, transform: "scale(1.05, 1.07)" },
        ], { duration: 1150, delay: delay + 60, easing: EASE_OUT, fill: "backwards" });
      }
    };

    function open(i) {
      if (!lb) build();
      const g = ++gen;
      cancelFrameAnims();
      items.forEach((l) => lift(l, false));
      index = i;
      isOpen = true;

      root.style.setProperty("--sbw", innerWidth - root.clientWidth + "px");
      root.classList.add("lb-open");
      lb.hidden = false;
      setInert(true);
      btnPrev.disabled = btnNext.disabled = items.length < 2;

      writeCaption(i);
      const ready = setSource(items[i]);
      size = fit(items[i]);
      place(frame, size);
      place(halo, size);
      frame.classList.remove("is-settled");

      void lb.offsetWidth;                         // để transition backdrop chạy
      lb.classList.add("is-open");
      btnClose.focus({ preventScroll: true });

      const link = items[i];
      const from = motionOK() && flipFrom(link, size);
      let a;
      if (from) {
        lift(link, true);
        a = play(frame, [
          { transform: from.transform, clipPath: from.clipPath },
          { transform: "none", clipPath: FULL_CLIP },
        ], { duration: 660, easing: EASE_FLIP });
      } else {
        // không thấy thumbnail: fade + scale + mask sóng — ổn định thay vì phóng sai
        a = play(frame, [
          { opacity: 0, transform: "scale(.94)" },
          { opacity: 1, transform: "none" },
        ], { duration: 560, easing: EASE_OUT });
        ready.then(() => { if (g === gen) waveReveal(img, 0); });
      }
      shimmer(380, true);
      settled(a).then(() => { if (g === gen && isOpen) frame.classList.add("is-settled"); });
      preloadAround(i);
    }

    function show(next, dir) {
      if (!isOpen || next === index) return;
      const g = ++gen;
      cancelFrameAnims();
      captionAnims.forEach((x) => x && x.cancel());

      const leaving = frame.cloneNode(true);
      leaving.classList.add("is-leaving");
      leaving.setAttribute("aria-hidden", "true");
      stage.insertBefore(leaving, frame);

      index = next;
      frame.style.opacity = "0";
      const outCap = [countEl, textEl].map((n) => play(n, [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: `translate3d(${-10 * dir}px, 0, 0)` },
      ], { duration: 200, easing: "ease-in", fill: "forwards" }));
      captionAnims = outCap;

      const ready = setSource(items[next]);
      const nextSize = fit(items[next]);
      const shift = 44 * dir;

      ready.then(() => {
        if (g !== gen) return;
        size = nextSize;
        place(frame, size);
        place(halo, size);
        writeCaption(next);

        settled(play(leaving, [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: `translate3d(${-shift}px, 0, 0)` },
        ], { duration: 460, easing: EASE_IN_OUT, fill: "forwards" })).then(() => leaving.remove());
        play(frame, [
          { opacity: 0, transform: `translate3d(${shift}px, 0, 0)` },
          { opacity: 1, transform: "none" },
        ], { duration: 540, delay: 70, easing: EASE_OUT, fill: "backwards" });
        frame.style.opacity = "";

        captionAnims = [countEl, textEl].map((n, k) => play(n, [
          { opacity: 0, transform: `translate3d(${12 * dir}px, 0, 0)` },
          { opacity: 1, transform: "none" },
        ], { duration: 460, delay: 120 + k * 50, easing: EASE_OUT, fill: "backwards" }));
        outCap.forEach((x) => x && x.cancel());
        shimmer(220, false);
        preloadAround(next);
      });
    }

    function step(d) {
      if (items.length < 2) return;
      show((index + d + items.length) % items.length, d);
    }

    function close() {
      if (!isOpen) return;
      isOpen = false;
      const g = ++gen;
      cancelFrameAnims();
      frame.classList.remove("is-settled");
      lb.classList.remove("is-open");

      const link = items[index];
      items.forEach((l) => { if (l !== link) lift(l, false); });
      const to = motionOK() && flipFrom(link, size);
      let a;
      if (to) {
        lift(link, true);
        a = play(frame, [
          { transform: "none", clipPath: FULL_CLIP },
          { transform: to.transform, clipPath: to.clipPath },
        ], { duration: 540, easing: EASE_FLIP, fill: "forwards" });
      } else {
        lift(link, false);
        a = play(frame, [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "scale(.94)" },
        ], { duration: 380, easing: "ease-in", fill: "forwards" });
      }

      settled(a).then(() => {
        if (g !== gen) return;
        lb.hidden = true;
        cancelFrameAnims();
        lift(link, false);
        root.classList.remove("lb-open");
        setInert(false);
        link.focus({ preventScroll: true });
      });
    }

    doc.addEventListener("click", (e) => {
      const link = closest(e, "a[data-lightbox]");
      if (!link || e.defaultPrevented || !plainClick(e)) return;
      items = [...doc.querySelectorAll("a[data-lightbox]")];
      e.preventDefault();
      open(items.indexOf(link));
    });

    doc.addEventListener("keydown", (e) => {
      if (!isOpen) return;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
      else if (e.key === "Tab") {                   // giữ focus trong lightbox
        const f = [btnClose, btnPrev, btnNext].filter((b) => !b.disabled);
        const at = f.indexOf(doc.activeElement);
        e.preventDefault();
        f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });

    addEventListener("resize", () => {
      if (!isOpen) return;
      size = fit(items[index]);
      place(frame, size);
      place(halo, size);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     D + F. Parallax hero theo chuột và theo cuộn, cursor glow, ánh phản chiếu ảnh
     data-depth: biên độ theo chuột · data-speed: độ "trễ" khi cuộn
       (0 = cuộn cùng trang, dương = xa và chậm hơn, âm = gần và nhanh hơn)
     ------------------------------------------------------------------------ */
  function initCursorParallax() {
    initHeroMotion();
    initCursorGlow();
    initGlare();
  }

  function initHeroMotion() {
    const hero = doc.querySelector("[data-parallax-root]");
    if (!hero) return;
    const layers = [...hero.querySelectorAll("[data-depth]")].map((n) => ({
      n, depth: +n.dataset.depth || 0, speed: +n.dataset.speed || 0,
    }));
    const glint = hero.querySelector("[data-glint]");
    const content = hero.querySelector("[data-hero-content]");

    let tx = 0, ty = 0, mx = 0, my = 0, raf = 0, visible = true, heroH = hero.offsetHeight, touchTimer = 0;

    const reset = () => {
      layers.forEach((L) => { L.n.style.transform = ""; });
      if (glint) glint.style.transform = "";
      if (content) { content.style.transform = ""; content.style.opacity = ""; }
    };

    const tick = () => {
      raf = 0;
      if (!motionOK()) { reset(); return; }
      mx += (tx - mx) * .07;
      my += (ty - my) * .07;
      const sy = clamp(scrollY, 0, heroH);
      for (const L of layers) {
        L.n.style.transform = `translate3d(${(-mx * L.depth * 22).toFixed(2)}px, ${(-my * L.depth * 12 + sy * L.speed).toFixed(2)}px, 0)`;
      }
      if (glint) {
        glint.style.transform = `translate3d(${(-mx * 16).toFixed(2)}px, 0, 0) skewX(${(mx * 5).toFixed(2)}deg) scaleY(${(1 + my * .06).toFixed(3)})`;
      }
      if (content) {
        const p = clamp(sy / (heroH * .65), 0, 1);
        content.style.transform = `translate3d(0, ${(sy * .3).toFixed(1)}px, 0) scale(${(1 - p * .03).toFixed(4)})`;
        content.style.opacity = (1 - p).toFixed(3);
      }
      if (Math.abs(tx - mx) > .0015 || Math.abs(ty - my) > .0015) request();
    };
    const request = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; request(); }).observe(hero);
    }
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", () => { heroH = hero.offsetHeight; request(); }, { passive: true });
    mqReduce.addEventListener && mqReduce.addEventListener("change", request);

    // Chuột (desktop)
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !mqFine.matches) return;
      tx = (e.clientX / innerWidth - .5) * 2;
      ty = (e.clientY / innerHeight - .5) * 2;
      request();
    }, { passive: true });

    // Cảm ứng: chạm nhẹ làm cảnh nghiêng về điểm chạm rồi trở lại
    hero.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      tx = (e.clientX / innerWidth - .5) * 1.2;
      ty = (e.clientY / innerHeight - .5) * 1.2;
      request();
      clearTimeout(touchTimer);
      touchTimer = setTimeout(() => { tx = 0; ty = 0; request(); }, 700);
    }, { passive: true });

    request();
  }

  function initCursorGlow() {
    if (!mqFine.matches || !canAnimate) return;
    const glow = el("div", "cursor-glow", doc.body);
    glow.setAttribute("aria-hidden", "true");
    let gx = 0, gy = 0, cx = 0, cy = 0, raf = 0, first = true;

    const tick = () => {
      raf = 0;
      cx += (gx - cx) * .2;
      cy += (gy - cy) * .2;
      glow.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      if (Math.abs(gx - cx) > .4 || Math.abs(gy - cy) > .4) raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || mqReduce.matches) return;
      gx = e.clientX; gy = e.clientY;
      if (first) { cx = gx; cy = gy; first = false; }
      glow.classList.add("is-active");
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
    doc.addEventListener("mouseout", (e) => { if (!e.relatedTarget) glow.classList.remove("is-active"); });
    addEventListener("blur", () => glow.classList.remove("is-active"));
  }

  function initGlare() {
    let target = null, x = 0, y = 0, raf = 0;
    const apply = () => {
      raf = 0;
      if (!target) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty("--px", (x - r.left).toFixed(0) + "px");
      target.style.setProperty("--py", (y - r.top).toFixed(0) + "px");
    };
    const queue = (t, e) => {
      target = t; x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    doc.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const t = closest(e, "[data-glare]");
      if (t) queue(t, e);
    }, { passive: true });

    // Cảm ứng: ánh sáng loé nhẹ tại điểm chạm
    doc.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" || mqReduce.matches) return;
      const t = closest(e, "[data-glare]");
      if (!t) return;
      queue(t, e);
      t.classList.add("is-glare");
      clearTimeout(t._glareTimer);
      t._glareTimer = setTimeout(() => t.classList.remove("is-glare"), 750);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     F. Reveal khi cuộn, header, nav theo section đang xem
     ------------------------------------------------------------------------ */
  function initScrollReveal() {
    const hasIO = "IntersectionObserver" in window;
    const items = doc.querySelectorAll("[data-reveal]");

    if (!hasIO || window.__haqRevealOff) {
      root.classList.remove("fx-reveal");
    } else if (items.length) {
      root.classList.add("fx-reveal");
      const io = new IntersectionObserver((entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          en.target.classList.add("is-visible");
          io.unobserve(en.target);
        }
      }, { rootMargin: "0px 0px -8% 0px", threshold: .12 });
      items.forEach((n) => io.observe(n));
    }
    window.__haqRevealReady = true;

    // Header: trong suốt ở đầu trang, mờ kính khi cuộn
    const header = doc.querySelector("[data-header]");
    if (header) {
      if (hasIO) {
        const s = el("div", "header-sentinel");
        s.setAttribute("aria-hidden", "true");
        doc.body.prepend(s);
        new IntersectionObserver(([en]) => header.classList.toggle("is-scrolled", !en.isIntersecting)).observe(s);
      } else {
        const upd = () => header.classList.toggle("is-scrolled", scrollY > 60);
        addEventListener("scroll", upd, { passive: true });
        upd();
      }
    }

    // Nav: đánh dấu section đang xem
    const links = [...doc.querySelectorAll(".site-nav a[data-scene-link]")];
    if (hasIO && links.length) {
      const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
      const spy = new IntersectionObserver((entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const cur = byId.get(en.target.id);
          if (!cur) continue;
          links.forEach((a) => a.removeAttribute("aria-current"));
          cur.setAttribute("aria-current", "location");
        }
      }, { rootMargin: "-45% 0px -50% 0px" });
      doc.querySelectorAll("[data-scene]").forEach((s) => spy.observe(s));
    }
  }

  /* ------------------------------------------------------------------------
     G. Motion recap — reel tự chạy, dựng từ các ảnh trong .gallery
     Tự dừng khi ra khỏi màn hình / tab ẩn; giảm chuyển động: không tự chạy.
     ------------------------------------------------------------------------ */
  function initReel() {
    const reel = doc.querySelector("[data-reel]");
    if (!reel) return;
    const stage = reel.querySelector("[data-reel-stage]");
    const bar = reel.querySelector("[data-reel-progress]");
    const count = reel.querySelector("[data-reel-count]");
    const toggle = reel.querySelector("[data-reel-toggle]");

    const shots = [...doc.querySelectorAll(".gallery .photo[data-lightbox]")].map((a) => {
      const img = a.querySelector("img");
      const [title, ...rest] = (a.dataset.caption || img?.alt || "").split(" — ");
      const w = +(img?.getAttribute("width") || 1), h = +(img?.getAttribute("height") || 1);
      return { src: a.getAttribute("href"), alt: img?.alt || "", ratio: w / h, title, sub: rest.join(" — ") };
    });
    const N = shots.length;
    if (!N) return;

    const DUR = 5200;
    const pad = (n) => String(n).padStart(2, "0");
    reel.style.setProperty("--reel-dur", DUR + "ms");
    stage.textContent = "";

    const slides = shots.map((s, i) => {
      const fig = el("div", "reel__slide " + (s.ratio >= 1.3 ? "shape-wide" : s.ratio <= .85 ? "shape-tall" : "shape-square"), stage);
      fig.setAttribute("role", "group");
      fig.setAttribute("aria-roledescription", "slide");
      fig.setAttribute("aria-label", `${i + 1} of ${N}: ${s.title}`);
      fig.style.setProperty("--kb", "reel-kb-" + (i % 4));
      const back = el("img", "reel__backdrop", fig);
      back.alt = ""; back.decoding = "async";
      const media = el("img", "reel__media", fig);
      media.alt = s.alt; media.decoding = "async";
      const cap = el("div", "reel__caption", fig);
      el("strong", "", cap).textContent = s.title;
      if (s.sub) el("span", "", cap).textContent = s.sub;
      return fig;
    });

    const segs = shots.map((s, i) => {
      const li = el("li", "", bar);
      const b = el("button", "reel__seg", li);
      b.type = "button";
      b.setAttribute("aria-label", `Go to moment ${i + 1}: ${s.title}`);
      el("i", "", b);
      b.addEventListener("click", () => go(i));
      return b;
    });

    const load = (i) => {
      const f = slides[i];
      if (f.dataset.loaded) return;
      f.dataset.loaded = "1";
      const src = shots[i].src.replace(/\.jpg$/, "-960.webp");
      f.querySelectorAll("img").forEach((im) => { im.src = src; });
    };

    let idx = -1, elapsed = 0, last = 0, raf = 0, leaveT = 0;
    let near = !("IntersectionObserver" in window);
    let playing = motionOK(), inView = false;
    const running = () => playing && inView && !doc.hidden && !root.classList.contains("cin-open");

    function paint() {
      const p = Math.min(1, elapsed / DUR);
      segs.forEach((b, i) => b.style.setProperty("--p", i < idx ? 1 : i === idx ? p : 0));
    }

    function go(n) {
      n = (n + N) % N;
      const prev = slides[idx];
      if (n !== idx) {
        slides.forEach((s) => s.classList.remove("is-leaving"));
        if (prev) {
          prev.classList.remove("is-active");
          prev.classList.add("is-leaving");
          clearTimeout(leaveT);
          leaveT = setTimeout(() => prev.classList.remove("is-leaving"), 1300);
        }
      }
      idx = n; elapsed = 0; last = 0;
      if (near) { load(n); load((n + 1) % N); }
      const cur = slides[n];
      const media = cur.querySelector(".reel__media");
      media.style.animation = "none"; void media.offsetWidth; media.style.animation = "";  // chạy lại Ken Burns
      cur.classList.add("is-active");
      slides.forEach((s, i) => s.setAttribute("aria-hidden", i === n ? "false" : "true"));
      segs.forEach((b, i) => (i === n ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
      if (count) count.textContent = pad(n + 1) + " / " + pad(N);
      paint();
    }

    function tick(t) {
      raf = 0;
      if (!running()) return;
      if (last) elapsed += t - last;
      last = t;
      if (elapsed >= DUR) go(idx + 1);
      paint();
      raf = requestAnimationFrame(tick);
    }

    function sync() {
      const run = running();
      reel.classList.toggle("is-playing", playing);
      reel.classList.toggle("is-paused", !run);
      toggle.setAttribute("aria-label", playing ? "Pause recap" : "Play recap");
      stage.setAttribute("aria-live", playing ? "off" : "polite");
      if (run && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    }

    toggle.addEventListener("click", () => { playing = !playing; sync(); });
    reel.querySelector("[data-reel-prev]").addEventListener("click", () => go(idx - 1));
    reel.querySelector("[data-reel-next]").addEventListener("click", () => go(idx + 1));
    reel.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1); }
    });

    // Vuốt trên màn hình cảm ứng
    let sx = null;
    stage.addEventListener("pointerdown", (e) => { sx = e.pointerType === "mouse" ? null : e.clientX; });
    stage.addEventListener("pointerup", (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx;
      sx = null;
      if (Math.abs(dx) > 40) go(idx + (dx < 0 ? 1 : -1));
    });

    if (!near) {
      new IntersectionObserver(([en], o) => {                  // còn ~1 màn hình nữa mới tới: bắt đầu tải ảnh
        if (!en.isIntersecting) return;
        near = true; o.disconnect(); load(idx); load((idx + 1) % N);
      }, { rootMargin: "100% 0px" }).observe(stage);
      new IntersectionObserver(([en]) => { inView = en.isIntersecting; sync(); }, { threshold: .35 }).observe(stage);
    } else inView = true;
    doc.addEventListener("visibilitychange", sync);
    doc.addEventListener("haq:cinema", sync);
    mqReduce.addEventListener?.("change", () => { if (mqReduce.matches) playing = false; sync(); });

    reel.classList.add("is-ready");
    go(0);
    sync();
  }

  /* ------------------------------------------------------------------------ */
  function boot() {
    [
      initScrollReveal,
      initButtonRipple,
      initWaterDropEffect,
      initPageTransitions,
      initGalleryTransitions,
      initCursorParallax,
      initReel,
    ].forEach((fn) => {
      try { fn(); } catch (err) { console.error("[effects] " + fn.name, err); }
    });
    root.classList.remove("fx-intro");               // phòng khi initPageTransitions lỗi
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
