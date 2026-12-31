/* =====================================================================
   My Vietnam — bản đồ 34 tỉnh/thành (sau sáp nhập 2025)
   - Khách: đọc dữ liệu qua Firestore REST (không tải SDK, rất nhẹ)
   - Chủ site (quanha2984@gmail.com): đăng nhập Google → đánh dấu tỉnh,
     ghi chú, thêm/xoá ảnh, chọn ảnh bìa. Ảnh được nén ngay trên máy.
   ===================================================================== */
(() => {
  "use strict";
  const doc = document;
  const $ = (s, r = doc) => r.querySelector(s);
  const el = (tag, cls, parent, html) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    if (parent) parent.appendChild(n);
    return n;
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------------- Firebase ---------------- */
  const FB = {
    apiKey: "AIzaSyAXX-ffL8m4_TEYZzpdBksweGx4HuRT_eM",
    projectId: "auto-door-d1719",
    appId: "1:415495370870:web:fc0d64722e434479224757",
    // Dùng chính domain đang mở (Firebase Hosting phục vụ /__/auth) để popup đăng nhập ổn định trên Safari
    authDomain: /(^|\.)hoangquan68\.id\.vn$|\.web\.app$/.test(location.hostname) ? location.hostname : "auto-door-d1719.firebaseapp.com",
  };
  const OWNER = "quanha2984@gmail.com";
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
  const REST = `https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents`;
  const OWNER_FLAG = "haq-map-owner";

  const val = (v) => {
    if (!v) return null;
    if ("stringValue" in v) return v.stringValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("integerValue" in v) return +v.integerValue;
    if ("doubleValue" in v) return v.doubleValue;
    if ("timestampValue" in v) return v.timestampValue;
    if ("mapValue" in v) return fields(v.mapValue.fields || {});
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(val);
    return null;
  };
  const fields = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, val(v)]));
  const idOf = (name) => name.split("/").pop();

  async function restProvinces() {
    const r = await fetch(`${REST}/provinces?pageSize=100&key=${FB.apiKey}`);
    if (!r.ok) throw new Error("provinces " + r.status);
    const j = await r.json();
    return Object.fromEntries((j.documents || []).map((d) => [idOf(d.name), fields(d.fields)]));
  }
  async function restPhotos(pid) {
    const r = await fetch(`${REST}:runQuery?key=${FB.apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ structuredQuery: {
        from: [{ collectionId: "photos" }],
        where: { fieldFilter: { field: { fieldPath: "province" }, op: "EQUAL", value: { stringValue: pid } } },
        orderBy: [{ field: { fieldPath: "createdAt" }, direction: "ASCENDING" }],
      } }),
    });
    if (!r.ok) throw new Error("photos " + r.status);
    return (await r.json()).filter((x) => x.document).map((x) => ({ id: idOf(x.document.name), ...fields(x.document.fields) }));
  }
  async function restPhotoData(id) {
    const r = await fetch(`${REST}/photoData/${id}?key=${FB.apiKey}`);
    if (!r.ok) return null;
    return fields((await r.json()).fields).data || null;
  }

  /* ---------------- Trạng thái ---------------- */
  const REGION = { north: "Northern Vietnam", central: "Central Vietnam", south: "Southern Vietnam" };
  const REGION_SHORT = { north: "North", central: "Central", south: "South" };
  let geo = null;              // dữ liệu bản đồ
  let byId = {};               // id -> province (hình học)
  let state = {};              // id -> { visited, when, note, cover, coverId }
  const photoCache = {};       // id tỉnh -> [photos]
  let current = null;          // tỉnh đang mở
  let owner = null;            // { fs, user } khi chủ site đăng nhập

  const mapBox = $("[data-map]"), panel = $("[data-panel]"), body = $("[data-body]"), empty = $("[data-empty]");
  const tip = $("[data-tip]"), list = $("[data-list]");
  const SVGNS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs, parent) => {
    const n = doc.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  /* Quần đảo: chấm tượng trưng các đảo chính (lon, lat) */
  const ISLANDS = [
    { id: "da-nang", name: "Quần đảo Hoàng Sa", sub: "Đà Nẵng", dots: [[112.33, 16.83], [112.73, 16.67], [111.61, 16.53], [111.70, 16.45], [111.78, 16.05], [111.20, 15.78], [112.26, 16.97], [111.92, 16.58]] },
    { id: "khanh-hoa", name: "Quần đảo Trường Sa", sub: "Khánh Hòa", dots: [[111.92, 8.65], [114.33, 11.43], [114.33, 9.88], [114.36, 10.18], [114.48, 10.38], [114.28, 11.05], [112.91, 7.89], [114.36, 10.38], [113.83, 9.72], [112.55, 8.85], [114.08, 11.20]] },
  ];

  /* ---------------- Vẽ bản đồ ---------------- */
  let svg, gProv, defs;
  function draw() {
    const P = (lo, la) => [(lo - geo.lon0) * geo.k, (geo.lat1 - la) * geo.k];
    svg = svgEl("svg", { viewBox: "0 0 820 1008", class: "mp-svg", role: "group", "aria-label": "Provinces of Vietnam" });
    defs = svgEl("defs", {}, svg);
    defs.innerHTML = `
      <radialGradient id="mp-sea" cx="35%" cy="45%" r="75%"><stop offset="0" style="stop-color:var(--navy-800)"/><stop offset="1" style="stop-color:var(--navy-950)"/></radialGradient>
      <linearGradient id="mp-lit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--cyan-300)"/><stop offset="1" style="stop-color:var(--sea-500)"/></linearGradient>
      <filter id="mp-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    svgEl("rect", { x: 0, y: 0, width: 820, height: 1008, fill: "url(#mp-sea)", rx: 28 }, svg);
    // vòng sóng trang trí
    const rings = svgEl("g", { class: "mp-rings", "aria-hidden": "true" }, svg);
    for (let i = 1; i <= 5; i++) svgEl("circle", { cx: 640, cy: 640, r: 90 * i }, rings);

    gProv = svgEl("g", { class: "mp-provs" }, svg);
    for (const p of geo.provinces) {
      const path = svgEl("path", { d: p.d, class: "mp-pv", "data-id": p.id, tabindex: 0, role: "button" }, gProv);
      p.el = path;
    }
    // quần đảo
    for (const isl of ISLANDS) {
      const g = svgEl("g", { class: "mp-isl", "data-id": isl.id, tabindex: 0, role: "button", "aria-label": `${isl.name} (${isl.sub})` }, svg);
      const pts = isl.dots.map(([lo, la]) => P(lo, la));
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      svgEl("rect", { x: Math.min(...xs) - 16, y: Math.min(...ys) - 16, width: Math.max(...xs) - Math.min(...xs) + 32, height: Math.max(...ys) - Math.min(...ys) + 32, rx: 14, class: "mp-isl__box" }, g);
      for (const [x, y] of pts) svgEl("circle", { cx: x, cy: y, r: 3.2, class: "mp-isl__dot" }, g);
      const above = Math.max(...ys) + 60 > 1000;          // Trường Sa nằm sát mép dưới: đặt nhãn lên trên
      const ly = above ? Math.min(...ys) - 44 : Math.max(...ys) + 40;
      const t = svgEl("text", { x: Math.min(...xs) - 12, y: ly, class: "mp-isl__label" }, g);
      t.textContent = isl.name;
      const t2 = svgEl("text", { x: Math.min(...xs) - 12, y: ly + 18, class: "mp-isl__sub" }, g);
      t2.textContent = isl.sub;
      isl.el = g;
    }
    // la bàn + nhãn biển
    const sea = svgEl("text", { x: 560, y: 300, class: "mp-sea-label", "aria-hidden": "true" }, svg);
    sea.textContent = "BIỂN ĐÔNG";
    const c = svgEl("g", { class: "mp-compass", transform: "translate(740 96)", "aria-hidden": "true" }, svg);
    c.innerHTML = `<circle r="30"/><path d="M0 -24 L6 0 L0 24 L-6 0Z"/><path class="n" d="M0 -24 L6 0 L-6 0Z"/><text y="-36">N</text>`;
    // nhãn tỉnh đã chọn
    svgEl("text", { class: "mp-sel-label", "data-sel-label": "", "aria-hidden": "true" }, svg);

    $("[data-loading]").remove();
    mapBox.prepend(svg);
    for (const p of geo.provinces) { const b = p.el.getBBox(); p.bbox = b; }

    // sự kiện
    const pick = (e) => e.target.closest("[data-id]");
    svg.addEventListener("click", (e) => { const t = pick(e); if (t) open(t.dataset.id); });
    svg.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const t = pick(e); if (t) { e.preventDefault(); open(t.dataset.id); }
    });
    svg.addEventListener("pointermove", (e) => {
      const t = pick(e);
      if (!t || e.pointerType === "touch") { tip.hidden = true; return; }
      const p = byId[t.dataset.id], s = state[p.id];
      const isl = t.classList.contains("mp-isl") ? ISLANDS.find((x) => x.el === t) : null;
      tip.innerHTML = `<b>${esc(isl ? isl.name : p.name)}</b><small>${isl ? esc(isl.sub) + " · " : ""}${s?.visited ? "Been here" + (s.when ? " · " + esc(s.when) : "") : "Not yet"}</small>`;
      const r = mapBox.getBoundingClientRect();
      tip.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 14}px)`;
      tip.hidden = false;
    });
    svg.addEventListener("pointerleave", () => { tip.hidden = true; });
  }

  function paint() {
    let n = 0;
    const per = { north: 0, central: 0, south: 0 }, tot = { north: 0, central: 0, south: 0 };
    for (const p of geo.provinces) {
      const s = state[p.id] || {};
      tot[p.region]++;
      if (s.visited) { n++; per[p.region]++; }
      p.el.classList.toggle("is-visited", !!s.visited);
      p.el.classList.toggle("is-current", current === p.id);
      p.el.setAttribute("aria-label", `${p.name} — ${s.visited ? "visited" : "not visited yet"}`);
      // ảnh bìa lấp đầy hình tỉnh
      let pat = defs.querySelector(`#cv-${p.id}`);
      if (s.visited && s.cover) {
        if (!pat) {
          const b = p.bbox;
          pat = svgEl("pattern", { id: `cv-${p.id}`, patternUnits: "userSpaceOnUse", x: b.x, y: b.y, width: b.width, height: b.height }, defs);
          svgEl("image", { width: b.width, height: b.height, preserveAspectRatio: "xMidYMid slice" }, pat);
        }
        const im = pat.firstChild;
        if (im.getAttribute("href") !== s.cover) im.setAttribute("href", s.cover);
        p.el.style.fill = `url(#cv-${p.id})`;
      } else {
        if (pat) pat.remove();
        p.el.style.fill = s.visited ? "url(#mp-lit)" : "";
      }
    }
    for (const isl of ISLANDS) isl.el.classList.toggle("is-visited", !!state[isl.id]?.visited);
    $("[data-count]").textContent = n;
    $("[data-bar]").style.width = (n / 34 * 100).toFixed(1) + "%";
    for (const r in per) $(`[data-region="${r}"]`).textContent = `${per[r]}/${tot[r]}`;
    // nhãn tỉnh đang chọn
    const lab = svg.querySelector("[data-sel-label]");
    if (current) {
      const p = byId[current];
      lab.textContent = p.name;
      lab.setAttribute("x", p.cx); lab.setAttribute("y", p.cy);
    } else lab.textContent = "";
    renderList();
  }

  function renderList() {
    const groups = { north: [], central: [], south: [] };
    for (const p of geo.provinces) groups[p.region].push(p);
    list.innerHTML = "";
    for (const r of ["north", "central", "south"]) {
      const g = el("div", "mp-list__group", list);
      el("h3", "", g, REGION_SHORT[r]);
      const ul = el("ul", "", g);
      for (const p of groups[r].sort((a, b) => a.name.localeCompare(b.name, "vi"))) {
        const s = state[p.id] || {};
        const li = el("li", "", ul);
        const b = el("button", "mp-chip" + (s.visited ? " is-visited" : "") + (current === p.id ? " is-current" : ""), li);
        b.type = "button";
        b.innerHTML = `${s.visited ? '<span aria-hidden="true">✓</span>' : ""}${esc(p.name)}`;
        b.setAttribute("aria-pressed", current === p.id ? "true" : "false");
        b.addEventListener("click", () => { open(p.id); if (matchMedia("(max-width: 960px)").matches) panel.scrollIntoView({ behavior: "smooth", block: "start" }); });
      }
    }
  }

  /* ---------------- Bảng thông tin tỉnh ---------------- */
  async function open(id) {
    current = id;
    if (location.hash.slice(1) !== id) history.replaceState(null, "", "#" + id);
    paint();
    const p = byId[id], s = state[id] || {};
    empty.hidden = true; body.hidden = false;
    const merged = p.merged ? `<p class="mp-panel__merged">Merged in 2025 from ${p.merged.map(esc).join(" · ")}</p>` : "";
    const islands = ISLANDS.filter((x) => x.id === id).map((x) => `<p class="mp-panel__merged">Includes ${esc(x.name)}</p>`).join("");
    body.innerHTML = `
      <p class="eyebrow">${REGION[p.region]}</p>
      <h2 class="mp-panel__title">${esc(p.name)}</h2>
      ${merged}${islands}
      <p class="mp-panel__status ${s.visited ? "is-visited" : ""}">${s.visited ? "Been here" + (s.when ? " · " + esc(s.when) : "") : "Not yet — one day."}</p>
      ${s.note ? `<p class="mp-panel__note">${esc(s.note)}</p>` : ""}
      <div class="mp-photos" data-photos><p class="mp-panel__text">${s.visited ? "Loading photos…" : ""}</p></div>
      <div data-owner-tools></div>`;
    if (owner) renderOwnerTools(id);
    const box = $("[data-photos]", body);
    try {
      const photos = photoCache[id] || (photoCache[id] = await restPhotos(id));
      if (current !== id) return;
      renderPhotos(id, photos, box);
    } catch (e) {
      box.innerHTML = `<p class="mp-panel__text">Couldn't load photos right now.</p>`;
    }
  }

  function renderPhotos(id, photos, box) {
    box.innerHTML = "";
    if (!photos.length) {
      if (owner || state[id]?.visited) el("p", "mp-panel__text", box, owner ? "Chưa có ảnh — thêm ảnh ở bên dưới." : "No photos here yet.");
      return;
    }
    const grid = el("ul", "mp-grid", box);
    photos.forEach((ph, i) => {
      const li = el("li", "", grid);
      const b = el("button", "mp-grid__btn", li);
      b.type = "button";
      b.setAttribute("aria-label", `Open photo ${i + 1}${ph.caption ? ": " + ph.caption : ""}`);
      b.innerHTML = `<img src="${ph.thumb}" alt="${esc(ph.caption || "")}" loading="lazy" decoding="async">`;
      b.addEventListener("click", () => lightbox(photos, i));
      if (ph.caption) el("p", "mp-grid__cap", li, esc(ph.caption));
      if (owner) {
        const tools = el("div", "mp-grid__tools", li);
        const cap = el("input", "mp-input mp-input--sm", tools);
        cap.placeholder = "Chú thích…"; cap.value = ph.caption || ""; cap.maxLength = 140;
        cap.addEventListener("change", () => ownerAct(() => owner.api.caption(ph, cap.value.trim())));
        const cv = el("button", "mp-mini" + (state[id]?.coverId === ph.id ? " is-on" : ""), tools, state[id]?.coverId === ph.id ? "★ Ảnh bìa" : "☆ Đặt bìa");
        cv.type = "button";
        cv.addEventListener("click", () => ownerAct(() => owner.api.cover(id, ph)));
        const del = el("button", "mp-mini mp-mini--danger", tools, "Xoá");
        del.type = "button";
        del.addEventListener("click", () => { if (confirm("Xoá ảnh này?")) ownerAct(() => owner.api.remove(id, ph)); });
      }
    });
  }

  /* ---------------- Xem ảnh lớn ---------------- */
  const lb = $("[data-lb]"), lbImg = $("[data-lb-img]"), lbCap = $("[data-lb-cap]");
  const fullCache = {};
  let lbList = [], lbIdx = 0;
  function lightbox(photos, i) {
    lbList = photos; lbIdx = i;
    showLb();
    if (!lb.open) lb.showModal();
  }
  async function showLb() {
    const ph = lbList[lbIdx];
    lbImg.src = fullCache[ph.id] || ph.thumb;
    lbImg.alt = ph.caption || "";
    lbCap.textContent = ph.caption || "";
    lb.querySelectorAll("[data-lb-prev],[data-lb-next]").forEach((b) => (b.hidden = lbList.length < 2));
    if (!fullCache[ph.id]) {
      const data = await restPhotoData(ph.id);
      if (data) { fullCache[ph.id] = data; if (lbList[lbIdx] === ph) lbImg.src = data; }
    }
  }
  const step = (d) => { lbIdx = (lbIdx + d + lbList.length) % lbList.length; showLb(); };
  $("[data-lb-prev]").addEventListener("click", () => step(-1));
  $("[data-lb-next]").addEventListener("click", () => step(1));
  $("[data-lb-close]").addEventListener("click", () => lb.close());
  lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });
  lb.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); });

  /* =====================================================================
     Chế độ chủ site
     ===================================================================== */
  const ownerBtn = $("[data-owner-btn]");
  let sdkP = null;
  function loadSdk() {
    return sdkP || (sdkP = Promise.all([
      import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore.js"),
    ]).then(([app, auth, fs]) => {
      const a = app.initializeApp(FB);
      return { auth, fs, A: auth.getAuth(a), D: fs.getFirestore(a) };
    }));
  }

  async function startOwner(interactive) {
    ownerBtn.disabled = true;
    try {
      const sdk = await loadSdk();
      const user = await new Promise((res) => { const off = sdk.auth.onAuthStateChanged(sdk.A, (u) => { off(); res(u); }); });
      let u = user;
      if (!u && interactive) {
        const prov = new sdk.auth.GoogleAuthProvider();
        prov.setCustomParameters({ login_hint: OWNER, prompt: "select_account" });
        u = (await sdk.auth.signInWithPopup(sdk.A, prov)).user;
      }
      if (!u) { try { localStorage.removeItem(OWNER_FLAG); } catch (e) {} return; }
      if (u.email !== OWNER) {
        await sdk.auth.signOut(sdk.A);
        alert("Tài khoản này không có quyền sửa bản đồ. Hãy đăng nhập bằng " + OWNER + ".");
        return;
      }
      try { localStorage.setItem(OWNER_FLAG, "1"); } catch (e) {}
      owner = { user: u, api: ownerApi(sdk) };
      doc.documentElement.classList.add("mp-is-owner");
      ownerBtn.textContent = "Đăng xuất (" + u.email + ")";
      if (current) open(current);
      else { empty.querySelector(".mp-panel__text").textContent = "Bạn đang ở chế độ chỉnh sửa. Chọn một tỉnh để đánh dấu đã đi và thêm ảnh."; }
    } catch (e) {
      console.error(e);
      const msg = String(e && (e.code || e.message) || e);
      alert(/operation-not-allowed|configuration-not-found/.test(msg)
        ? "Đăng nhập Google chưa được bật trong Firebase Console (Authentication → Sign-in method → Google)."
        : /unauthorized-domain/.test(msg)
        ? "Domain này chưa được cho phép đăng nhập. Vào Firebase Console → Authentication → Settings → Authorized domains và thêm " + location.hostname + "."
        : /popup-closed|cancelled-popup/.test(msg) ? "Đã đóng cửa sổ đăng nhập." : "Không đăng nhập được: " + msg);
    } finally { ownerBtn.disabled = false; }
  }

  ownerBtn.addEventListener("click", async () => {
    if (owner) {
      const sdk = await loadSdk();
      await sdk.auth.signOut(sdk.A);
      try { localStorage.removeItem(OWNER_FLAG); } catch (e) {}
      owner = null;
      doc.documentElement.classList.remove("mp-is-owner");
      ownerBtn.textContent = "Owner sign-in";
      if (current) open(current);
      return;
    }
    startOwner(true);
  });

  async function ownerAct(fn) {
    doc.documentElement.classList.add("mp-busy");
    try { await fn(); } catch (e) { console.error(e); alert("Lỗi khi lưu: " + (e.code || e.message)); }
    finally { doc.documentElement.classList.remove("mp-busy"); }
  }

  function ownerApi({ fs, D }) {
    const { doc: ref, setDoc, updateDoc, deleteDoc, collection, serverTimestamp, writeBatch } = fs;
    const saveProv = async (id, patch) => {
      await setDoc(ref(D, "provinces", id), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
      state[id] = { ...(state[id] || {}), ...patch };
      paint();
    };
    return {
      saveProv,
      async add(id, files, onProgress) {
        const list = photoCache[id] || (photoCache[id] = []);
        let i = 0;
        for (const f of files) {
          onProgress(++i, files.length);
          const { full, thumb, cover, w, h } = await compress(f);
          const pref = ref(collection(D, "photos"));
          const b = writeBatch(D);
          b.set(ref(D, "photoData", pref.id), { data: full });
          b.set(pref, { province: id, thumb, cover, w, h, caption: "", createdAt: serverTimestamp() });
          await b.commit();
          const ph = { id: pref.id, province: id, thumb, cover, w, h, caption: "" };
          list.push(ph); fullCache[ph.id] = full;
          const s = state[id] || {};
          if (!s.visited || !s.cover) await saveProv(id, { visited: true, ...(s.cover ? {} : { cover, coverId: ph.id }) });
        }
      },
      async caption(ph, text) {
        await updateDoc(ref(D, "photos", ph.id), { caption: text });
        ph.caption = text;
      },
      async cover(id, ph) {
        await saveProv(id, { cover: ph.cover || ph.thumb, coverId: ph.id, visited: true });
        open(id);
      },
      async remove(id, ph) {
        const b = writeBatch(D);
        b.delete(ref(D, "photos", ph.id));
        b.delete(ref(D, "photoData", ph.id));
        await b.commit();
        photoCache[id] = (photoCache[id] || []).filter((x) => x.id !== ph.id);
        if (state[id]?.coverId === ph.id) {
          const next = photoCache[id][0];
          await saveProv(id, next ? { cover: next.cover || next.thumb, coverId: next.id } : { cover: "", coverId: "" });
        }
        open(id);
      },
    };
  }

  function renderOwnerTools(id) {
    const box = $("[data-owner-tools]", body);
    const s = state[id] || {};
    box.innerHTML = `
      <div class="mp-edit">
        <p class="mp-edit__title">Chỉnh sửa · chỉ bạn thấy</p>
        <label class="mp-check"><input type="checkbox" data-f="visited" ${s.visited ? "checked" : ""}> Đã đến đây</label>
        <label class="mp-field"><span>Thời gian</span><input class="mp-input" data-f="when" maxlength="40" placeholder="VD: 08/2026 hoặc Summer 2025" value="${esc(s.when || "")}"></label>
        <label class="mp-field"><span>Ghi chú</span><textarea class="mp-input" data-f="note" rows="3" maxlength="600" placeholder="Một vài dòng về nơi này…">${esc(s.note || "")}</textarea></label>
        <div class="mp-edit__row">
          <button class="btn btn--primary mp-edit__save" type="button" data-save>Lưu</button>
          <label class="btn btn--ghost mp-edit__add">＋ Thêm ảnh<input type="file" accept="image/*" multiple data-add hidden></label>
        </div>
        <p class="mp-edit__msg" data-msg aria-live="polite"></p>
      </div>`;
    const msg = $("[data-msg]", box);
    $("[data-save]", box).addEventListener("click", () => ownerAct(async () => {
      await owner.api.saveProv(id, {
        visited: $('[data-f="visited"]', box).checked,
        when: $('[data-f="when"]', box).value.trim(),
        note: $('[data-f="note"]', box).value.trim(),
      });
      msg.textContent = "Đã lưu ✓";
      open(id);
    }));
    $("[data-add]", box).addEventListener("change", (e) => {
      const files = [...e.target.files];
      if (!files.length) return;
      ownerAct(async () => {
        await owner.api.add(id, files, (i, n) => { msg.textContent = `Đang nén và tải ảnh ${i}/${n}…`; });
        msg.textContent = `Đã thêm ${files.length} ảnh ✓`;
        open(id);
      });
    });
  }

  /* Nén ảnh trên máy: bản lớn ≤1600px (< ~700KB) và ảnh nhỏ 480px */
  async function compress(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (e) {
      throw new Error(`Không đọc được "${file.name}". Nếu là ảnh HEIC, hãy xuất sang JPG trước (iPhone tự chuyển khi chọn ảnh từ Safari).`);
    }
    const enc = async (max, q) => {
      const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const w = Math.round(bmp.width * sc), h = Math.round(bmp.height * sc);
      const c = doc.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d").drawImage(bmp, 0, 0, w, h);
      let url = c.toDataURL("image/webp", q);
      if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/jpeg", q);
      return { url, w, h };
    };
    let full = await enc(1600, 0.82);
    for (const [m, q] of [[1600, 0.7], [1400, 0.66], [1200, 0.62], [1000, 0.6]]) {
      if (full.url.length < 900000) break;     // giới hạn 1 MB / document của Firestore
      full = await enc(m, q);
    }
    const thumb = await enc(480, 0.72);
    const cover = await enc(320, 0.6);           // bản rất nhỏ để tô hình tỉnh trên bản đồ
    bmp.close && bmp.close();
    return { full: full.url, thumb: thumb.url, cover: cover.url, w: full.w, h: full.h };
  }

  /* ---------------- Khởi động ---------------- */
  async function boot() {
    try {
      const [g, s] = await Promise.all([
        fetch("assets/data/vn34.json?v=20261231g").then((r) => r.json()),
        restProvinces().catch((e) => { console.warn(e); return {}; }),
      ]);
      geo = g; state = s;
      byId = Object.fromEntries(geo.provinces.map((p) => [p.id, p]));
      draw();
      paint();
      const hash = decodeURIComponent(location.hash.slice(1));
      if (byId[hash]) open(hash);
    } catch (e) {
      console.error(e);
      const l = $("[data-loading]"); if (l) l.textContent = "Couldn't load the map. Please refresh.";
    }
    let flag = null; try { flag = localStorage.getItem(OWNER_FLAG); } catch (e) {}
    if (flag) startOwner(false);
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
