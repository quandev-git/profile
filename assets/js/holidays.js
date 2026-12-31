/* ==========================================================================
   HOÀNG ANH QUÂN — Lịch + chủ đề ngày lễ tự động
   - Âm lịch Việt Nam tính bằng thuật toán thiên văn (Hồ Ngọc Đức), múi giờ +7:
     đúng cho mọi năm, không cần nhập tay ngày Tết / Trung Thu.
   - Mỗi ngày lễ có "cửa sổ" trước/sau; trong cửa sổ, trang tự đổi màu nhấn,
     hiện banner lời chúc và hiệu ứng nền (hoa mai, tuyết, lồng đèn, pháo hoa...).
   - Ngày "hôm nay" theo giờ Việt Nam.
   - Thử nghiệm: ?date=2027-02-06 (giả lập ngày) · ?holiday=tet (ép chủ đề) · ?holiday=off
   ========================================================================== */
(function () {
  "use strict";
  if (window.__haqHoliday) return;
  window.__haqHoliday = true;

  const doc = document, root = doc.documentElement;
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const INT = Math.floor, PI = Math.PI, TZ = 7;

  /* ======================= Âm lịch (Hồ Ngọc Đức) ======================= */
  function jdFromDate(dd, mm, yy) {
    const a = INT((14 - mm) / 12), y = yy + 4800 - a, m = mm + 12 * a - 3;
    let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045;
    if (jd < 2299161) jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
    return jd;
  }
  function jdToDate(jd) {
    let b, c;
    if (jd > 2299160) { const a = jd + 32044; b = INT((4 * a + 3) / 146097); c = a - INT((b * 146097) / 4); }
    else { b = 0; c = jd + 32082; }
    const d = INT((4 * c + 3) / 1461), e = c - INT((1461 * d) / 4), m = INT((5 * e + 2) / 153);
    return { d: e - INT((153 * m + 2) / 5) + 1, m: m + 3 - 12 * INT(m / 10), y: b * 100 + d - 4800 + INT(m / 10) };
  }
  function newMoon(k) {
    const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = PI / 180;
    let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
    jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
    C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
    C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
    C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
    C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 = C1 + 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
    const deltat = T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
    return jd1 + C1 - deltat;
  }
  function sunLongitude(jdn) {
    const T = (jdn - 2451545.0) / 36525, T2 = T * T, dr = PI / 180;
    const M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
    const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    let DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
    DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M);
    let L = (L0 + DL) * dr;
    L -= PI * 2 * INT(L / (PI * 2));
    return L;
  }
  const newMoonDay = (k) => INT(newMoon(k) + 0.5 + TZ / 24);
  const sunSector = (jdn) => INT((sunLongitude(jdn - 0.5 - TZ / 24) / PI) * 6);
  const m11Cache = new Map();
  function lunarMonth11(yy) {
    if (m11Cache.has(yy)) return m11Cache.get(yy);
    const k = INT((jdFromDate(31, 12, yy) - 2415021) / 29.530588853);
    let nm = newMoonDay(k);
    if (sunSector(nm) >= 9) nm = newMoonDay(k - 1);
    m11Cache.set(yy, nm);
    return nm;
  }
  function leapMonthOffset(a11) {
    const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    let last, i = 1, arc = sunSector(newMoonDay(k + i));
    do { last = arc; i++; arc = sunSector(newMoonDay(k + i)); } while (arc !== last && i < 14);
    return i - 1;
  }
  function toLunar(jd) {
    const { y: yy } = jdToDate(jd);
    const k = INT((jd - 2415021.076998695) / 29.530588853);
    let monthStart = newMoonDay(k + 1);
    if (monthStart > jd) monthStart = newMoonDay(k);
    let a11 = lunarMonth11(yy), b11 = a11, year;
    if (a11 >= monthStart) { year = yy; a11 = lunarMonth11(yy - 1); }
    else { year = yy + 1; b11 = lunarMonth11(yy + 1); }
    const day = jd - monthStart + 1;
    const diff = INT((monthStart - a11) / 29);
    let leap = false, month = diff + 11;
    if (b11 - a11 > 365) {
      const lm = leapMonthOffset(a11);
      if (diff >= lm) { month = diff + 10; if (diff === lm) leap = true; }
    }
    if (month > 12) month -= 12;
    if (month >= 11 && diff < 4) year -= 1;
    return { d: day, m: month, y: year, leap };
  }
  /** Ngày âm (không nhuận) → JD dương lịch */
  function fromLunar(d, m, y) {
    let a11, b11;
    if (m < 11) { a11 = lunarMonth11(y - 1); b11 = lunarMonth11(y); }
    else { a11 = lunarMonth11(y); b11 = lunarMonth11(y + 1); }
    const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
    let off = m - 11;
    if (off < 0) off += 12;
    if (b11 - a11 > 365 && off >= leapMonthOffset(a11)) off += 1;
    return newMoonDay(k + off) + d - 1;
  }
  const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
  const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
  const ANIMAL = ["Rat", "Ox", "Tiger", "Cat", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
  const canChi = (y) => `${CAN[(y + 6) % 10]} ${CHI[(y + 8) % 12]}`;
  const animal = (y) => ANIMAL[(y + 8) % 12];

  /* ======================= Ngày lễ ======================= */
  // theme: null = chỉ đánh dấu trên lịch · before/after: số ngày chủ đề chạy quanh ngày lễ · prio: ưu tiên khi trùng
  const HOLIDAYS = [
    { id: "newyear", solar: [1, 1], en: "New Year's Day", vi: "Tết Dương lịch", theme: "newyear", before: 6, after: 1, prio: 4 },
    { id: "valentine", solar: [2, 14], en: "Valentine's Day", vi: "Lễ Tình nhân", theme: "valentine", before: 3, after: 0, prio: 2 },
    { id: "women-intl", solar: [3, 8], en: "International Women's Day", vi: "Quốc tế Phụ nữ", theme: "women", before: 2, after: 0, prio: 2 },
    { id: "reunification", solar: [4, 30], en: "Reunification Day", vi: "Ngày Thống nhất", theme: "national", before: 2, after: 0, prio: 3 },
    { id: "labour", solar: [5, 1], en: "International Workers' Day", vi: "Quốc tế Lao động", theme: "national", before: 0, after: 0, prio: 3 },
    { id: "national", solar: [9, 2], en: "National Day", vi: "Quốc khánh", theme: "national", before: 2, after: 0, prio: 3 },
    { id: "women-vn", solar: [10, 20], en: "Vietnamese Women's Day", vi: "Phụ nữ Việt Nam", theme: "women", before: 2, after: 0, prio: 2 },
    { id: "halloween", solar: [10, 31], en: "Halloween", vi: "Halloween", theme: "halloween", before: 4, after: 0, prio: 1 },
    { id: "teachers", solar: [11, 20], en: "Vietnamese Teachers' Day", vi: "Nhà giáo Việt Nam", theme: "teachers", before: 2, after: 0, prio: 2 },
    { id: "christmas", solar: [12, 25], en: "Christmas", vi: "Giáng sinh", theme: "christmas", before: 7, after: 0, prio: 3 },
    { id: "kitchen", lunar: [12, 23], en: "Kitchen Gods' Day", vi: "Ông Công Ông Táo", theme: null },
    { id: "tet", lunar: [1, 1], en: "Lunar New Year", vi: "Tết Nguyên Đán", theme: "tet", before: 7, after: 6, prio: 5 },
    { id: "lantern", lunar: [1, 15], en: "Lantern Festival", vi: "Rằm tháng Giêng", theme: null },
    { id: "hung", lunar: [3, 10], en: "Hùng Kings' Festival", vi: "Giỗ Tổ Hùng Vương", theme: "national", before: 0, after: 0, prio: 3 },
    { id: "vulan", lunar: [7, 15], en: "Vu Lan Festival", vi: "Lễ Vu Lan", theme: null },
    { id: "midautumn", lunar: [8, 15], en: "Mid-Autumn Festival", vi: "Tết Trung Thu", theme: "midautumn", before: 5, after: 0, prio: 4 },
  ];

  /** Các lần diễn ra (JD) của mọi ngày lễ trong khoảng [from, to] */
  function occurrences(from, to) {
    const y0 = jdToDate(from).y - 1, y1 = jdToDate(to).y + 1, out = [];
    for (const h of HOLIDAYS) {
      for (let y = y0; y <= y1; y++) {
        const jd = h.solar ? jdFromDate(h.solar[1], h.solar[0], y) : fromLunar(h.lunar[1], h.lunar[0], y);
        if (jd >= from && jd <= to) out.push({ h, jd });
      }
    }
    return out.sort((a, b) => a.jd - b.jd);
  }

  /* ======================= Ngày giờ Việt Nam ======================= */
  const params = new URLSearchParams(location.search);
  const fakeDate = /^\d{4}-\d{2}-\d{2}$/.test(params.get("date") || "") ? params.get("date") : null;
  function vnNow() {
    if (fakeDate) { const [y, m, d] = fakeDate.split("-").map(Number); return { y, m, d, h: 12, mi: 0, s: 0 }; }
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23",
    }).formatToParts(new Date());
    const g = (t) => +parts.find((p) => p.type === t).value;
    return { y: g("year"), m: g("month"), d: g("day"), h: g("hour"), mi: g("minute"), s: g("second") };
  }
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WD = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const weekday = (jd) => jd % 7;                 // 0 = Thứ Hai
  const pad = (n) => String(n).padStart(2, "0");
  const fmtShort = (jd) => { const t = jdToDate(jd); return `${t.d} ${MONTHS[t.m - 1].slice(0, 3)}`; };

  /* ======================= Chủ đề đang chạy ======================= */
  function activeHoliday(today) {
    const forced = params.get("holiday");
    if (forced === "off") return null;
    if (forced) {
      const h = HOLIDAYS.find((x) => x.theme === forced || x.id === forced);
      if (h) return { h, jd: today, delta: 0 };
    }
    let best = null;
    for (const o of occurrences(today - 10, today + 10)) {
      const { h, jd } = o;
      if (!h.theme || today < jd - h.before || today > jd + h.after) continue;
      if (!best || h.prio > best.h.prio) best = { h, jd, delta: jd - today };
    }
    return best;
  }

  function message(a) {
    const { h, jd, delta } = a;
    const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    const ly = toLunar(jd).y;
    if (h.id === "newyear") {
      const y = jdToDate(jd).y;
      if (delta === 1 && !fakeDate) return { live: true, text: () => countdownText(y) };
      if (delta > 0) return { text: `${plural(delta, "day")} until ${y} — thank you for every moment this year` };
      return { text: `Happy New Year ${y} — still chasing the light` };
    }
    if (h.id === "tet") {
      if (delta > 0) return { text: `${plural(delta, "day")} to Tết — the Year of the ${animal(ly)} (${canChi(ly)}) is coming` };
      if (delta === 0) return { text: `Chúc Mừng Năm Mới — Happy Year of the ${animal(ly)}, ${canChi(ly)}` };
      return { text: `Mùng ${1 - delta} Tết — wishing you a peaceful Year of the ${animal(ly)}` };
    }
    if (h.id === "christmas" && delta === 1) return { text: "Christmas Eve — wishing you a warm and peaceful night" };
    if (delta === 1) return { text: `Tomorrow: ${h.en}` };
    if (delta > 0) return { text: `${h.en} in ${plural(delta, "day")}` };
    const greet = {
      valentine: "Happy Valentine's Day — love the people who show you the light",
      "women-intl": "Happy International Women's Day",
      "women-vn": "Happy Vietnamese Women's Day",
      reunification: "Celebrating Reunification Day",
      labour: "Happy International Workers' Day",
      national: "Happy National Day, Vietnam",
      hung: "Remembering the Hùng Kings",
      halloween: "Happy Halloween",
      teachers: "Happy Vietnamese Teachers' Day — thank you, teachers",
      christmas: "Merry Christmas — peace, light and warm skies",
      midautumn: "Happy Mid-Autumn Festival — under the fullest moon",
    };
    return { text: greet[h.id] || h.en };
    function countdownText(y) {
      const n = vnNow();
      let left = 86400 - (n.h * 3600 + n.mi * 60 + n.s);
      if (n.y >= y) return `Happy New Year ${y}`;
      const hh = INT(left / 3600); left -= hh * 3600;
      const mm = INT(left / 60), ss = left - mm * 60;
      return `${y} in <b class="hol-clock">${pad(hh)}:${pad(mm)}:${pad(ss)}</b>`;
    }
  }

  /* ======================= Hiệu ứng nền ======================= */
  const FX = {
    newyear: { kind: "fireworks", colors: ["#ffd98a", "#fff3c4", "#7fe9ff", "#ff9ec7", "#b9a4ff"] },
    tet: { kind: "blossom", colors: ["#ffd23f", "#ffc21a", "#ffb3c6", "#ff8fab"] },
    midautumn: { kind: "lantern", colors: ["#ff9f43", "#ffb84d", "#ff6b4a"] },
    christmas: { kind: "snow", colors: ["#ffffff", "#e8f6ff", "#cfeaff"] },
    valentine: { kind: "heart", colors: ["#ff6b9a", "#ff9ec0", "#ffd1e0"] },
    women: { kind: "petal", colors: ["#ff9ec0", "#ffc2d6", "#ffe3ec"] },
    teachers: { kind: "petal", colors: ["#fff6d6", "#ffe08a", "#ffffff"] },
    national: { kind: "star", colors: ["#ffd23f", "#ff5a4f"] },
    halloween: { kind: "ember", colors: ["#ff8c32", "#ffb347", "#b388ff"] },
  };

  function startFx(theme) {
    const cfg = FX[theme];
    if (!cfg || mqReduce.matches) return;
    const cv = doc.createElement("canvas");
    cv.className = "hol-fx";
    cv.setAttribute("aria-hidden", "true");
    doc.body.appendChild(cv);
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1, parts = [], sparks = [], raf = 0, last = 0, nextBurst = 600;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = (a) => a[INT(Math.random() * a.length)];
    const rising = cfg.kind === "lantern" || cfg.kind === "ember";

    function size() {
      dpr = Math.min(1.5, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function make(initial) {
      const big = cfg.kind === "lantern";
      return {
        x: rnd(0, W),
        y: initial ? rnd(-H * .1, H) : rising ? H + rnd(10, 80) : rnd(-80, -10),
        r: big ? rnd(9, 16) : cfg.kind === "snow" ? rnd(1.2, 3.4) : cfg.kind === "ember" ? rnd(1, 2.6) : rnd(5, 10),
        vy: rising ? -rnd(.25, .7) : cfg.kind === "snow" ? rnd(.35, 1) : rnd(.45, 1.1),
        sway: rnd(.3, 1.2), ph: rnd(0, PI * 2), fr: rnd(.4, 1.1),
        rot: rnd(0, PI * 2), vr: rnd(-.02, .02),
        a: rnd(.45, .85), c: pick(cfg.colors),
      };
    }
    function count() { return cfg.kind === "fireworks" ? INT(Math.min(26, W / 60)) : INT(Math.max(12, Math.min(cfg.kind === "snow" ? 70 : 34, W / (cfg.kind === "snow" ? 22 : 42)))); }
    function reset() { size(); parts = Array.from({ length: count() }, () => make(true)); }

    function drawBlossom(p) {
      ctx.fillStyle = p.c;
      for (let k = 0; k < 5; k++) {
        ctx.save(); ctx.rotate((k * 2 * PI) / 5);
        ctx.beginPath(); ctx.ellipse(0, -p.r * .55, p.r * .38, p.r * .58, 0, 0, PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#c2410c"; ctx.beginPath(); ctx.arc(0, 0, p.r * .18, 0, PI * 2); ctx.fill();
    }
    function drawPetal(p) {
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * .45, p.r * .9 * Math.abs(Math.cos(p.ph)) + p.r * .15, 0, 0, PI * 2); ctx.fill();
    }
    function drawHeart(p) {
      const s = p.r / 10;
      ctx.fillStyle = p.c; ctx.scale(s, s);
      ctx.beginPath(); ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-10, -4, -6, -12, 0, -6); ctx.bezierCurveTo(6, -12, 10, -4, 0, 4); ctx.fill();
    }
    function drawStar(p) {
      ctx.fillStyle = p.c; ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 ? p.r * .42 : p.r, an = (k * PI) / 5 - PI / 2;
        ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
      }
      ctx.closePath(); ctx.fill();
    }
    function drawLantern(p) {
      const r = p.r;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3);
      g.addColorStop(0, "rgba(255,190,90,.45)"); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 3, 0, PI * 2); ctx.fill();
      ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, r * .8, r, 0, 0, PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,240,200,.75)"; ctx.beginPath(); ctx.ellipse(0, 0, r * .35, r * .7, 0, 0, PI * 2); ctx.fill();
      ctx.fillStyle = "#7a2e12"; ctx.fillRect(-r * .45, -r - 2, r * .9, 3); ctx.fillRect(-r * .45, r - 1, r * .9, 3);
    }
    function drawGlow(p) {
      ctx.fillStyle = p.c; ctx.shadowColor = p.c; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    }
    const DRAW = { blossom: drawBlossom, petal: drawPetal, heart: drawHeart, star: drawStar, lantern: drawLantern, snow: drawGlow, ember: drawGlow, fireworks: drawGlow };

    function burst() {
      const x = rnd(W * .12, W * .88), y = rnd(H * .1, H * .42), c = pick(cfg.colors), n = W < 600 ? 34 : 54;
      for (let k = 0; k < n; k++) {
        const an = (k / n) * PI * 2 + rnd(-.05, .05), sp = rnd(1.4, 3.6);
        sparks.push({ x, y, px: x, py: y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: 1, decay: rnd(.009, .016), c });
      }
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(3, last ? (t - last) / 16.67 : 1);
      last = t;
      ctx.clearRect(0, 0, W, H);
      const onHero = scrollY < H * .85;

      if (cfg.kind === "fireworks") {
        nextBurst -= dt * 16.67;
        if (nextBurst <= 0 && onHero) { burst(); nextBurst = rnd(900, 2000); }
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.px = s.x; s.py = s.y;
          s.vx *= Math.pow(.985, dt); s.vy = s.vy * Math.pow(.985, dt) + .035 * dt;
          s.x += s.vx * dt; s.y += s.vy * dt; s.life -= s.decay * dt;
          if (s.life <= 0) { sparks.splice(i, 1); continue; }
          ctx.strokeStyle = s.c; ctx.globalAlpha = Math.max(0, s.life) * .9; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(s.px - s.vx * 2, s.py - s.vy * 2); ctx.lineTo(s.x, s.y); ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
      }

      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.ph += .02 * p.fr * dt; p.rot += p.vr * dt;
        p.y += p.vy * dt; p.x += Math.sin(p.ph) * p.sway * .5 * dt;
        if (cfg.kind === "fireworks") { p.y += -.15 * dt; }       // ánh lấp lánh trôi lên
        const out = rising || cfg.kind === "fireworks" ? p.y < -40 : p.y > H + 40;
        if (out || p.x < -60 || p.x > W + 60) { parts[i] = make(false); if (cfg.kind === "fireworks") parts[i].y = H + 10; continue; }
        ctx.save();
        ctx.globalAlpha = cfg.kind === "fireworks" ? p.a * .5 * (.5 + .5 * Math.sin(p.ph * 3)) : p.a;
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (cfg.kind === "fireworks") p.r = Math.min(p.r, 1.8);
        DRAW[cfg.kind](p);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    const running = () => !doc.hidden && !root.classList.contains("cin-open");
    function sync() {
      if (running() && !raf) { last = 0; raf = requestAnimationFrame(frame); }
      else if (!running() && raf) { cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, W, H); }
    }
    reset();
    addEventListener("resize", () => { const w = W; size(); if (Math.abs(w - W) > 120) reset(); }, { passive: true });
    doc.addEventListener("visibilitychange", sync);
    doc.addEventListener("haq:cinema", sync);
    mqReduce.addEventListener?.("change", () => { if (mqReduce.matches) { cancelAnimationFrame(raf); raf = 0; cv.remove(); } });
    sync();
  }

  /* ======================= Banner lời chúc ======================= */
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } },
  };
  function showBanner(a, openCal) {
    const key = `haq-hol-${a.h.id}-${jdToDate(a.jd).y}`;
    if (store.get(key) && !params.get("holiday")) return;
    const msg = message(a);
    const b = doc.createElement("div");
    b.className = "hol-banner";
    b.setAttribute("role", "status");
    b.innerHTML = `
      <button class="hol-banner__main" type="button" aria-label="Open calendar: ${a.h.en}">
        <span class="hol-banner__tag">${a.h.vi}</span>
        <span class="hol-banner__text"></span>
      </button>
      <button class="hol-banner__x" type="button" aria-label="Dismiss greeting">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.6 2.5 8 6.9l4.4-4.4 1.1 1.1L9.1 8l4.4 4.4-1.1 1.1L8 9.1l-4.4 4.4-1.1-1.1L6.9 8 2.5 3.6z"/></svg>
      </button>`;
    const txt = b.querySelector(".hol-banner__text");
    const paint = () => { txt.innerHTML = typeof msg.text === "function" ? msg.text() : msg.text; };
    paint();
    let timer = msg.live ? setInterval(paint, 1000) : 0;
    b.querySelector(".hol-banner__main").addEventListener("click", openCal);
    b.querySelector(".hol-banner__x").addEventListener("click", () => {
      store.set(key, "1");
      clearInterval(timer);
      b.classList.add("is-leaving");
      setTimeout(() => b.remove(), 500);
    });
    doc.body.appendChild(b);
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add("is-in")));
  }

  /* ======================= Lịch ======================= */
  function buildCalendar(todayJd) {
    const btn = doc.createElement("button");
    btn.className = "hol-cal-btn";
    btn.type = "button";
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    const t = jdToDate(todayJd), tl = toLunar(todayJd);
    btn.innerHTML = `
      <span class="hol-cal-btn__tile" aria-hidden="true"><small>${MONTHS[t.m - 1].slice(0, 3)}</small><b>${t.d}</b></span>
      <span class="hol-cal-btn__lunar">${tl.d}/${tl.m}<small> lunar</small></span>`;
    btn.setAttribute("aria-label", `Calendar — today is ${WD[weekday(todayJd)]}, ${t.d} ${MONTHS[t.m - 1]} ${t.y}`);

    const panel = doc.createElement("div");
    panel.className = "hol-cal";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Calendar");
    doc.body.append(btn, panel);

    let vy = t.y, vm = t.m;
    function render() {
      const first = jdFromDate(1, vm, vy);
      const dim = jdFromDate(1, vm === 12 ? 1 : vm + 1, vm === 12 ? vy + 1 : vy) - first;
      const start = first - weekday(first);
      const cells = 42;
      const occ = occurrences(start, start + cells - 1);
      const byJd = new Map();
      occ.forEach((o) => { if (!byJd.has(o.jd)) byJd.set(o.jd, []); byJd.get(o.jd).push(o.h); });
      const lyFirst = toLunar(first + 14).y;

      let grid = "";
      for (let i = 0; i < cells; i++) {
        const jd = start + i, s = jdToDate(jd), l = toLunar(jd), hs = byJd.get(jd) || [];
        const cls = ["hol-day"];
        if (s.m !== vm) cls.push("is-out");
        if (jd === todayJd) cls.push("is-today");
        if (weekday(jd) === 6) cls.push("is-sun");
        if (hs.length) cls.push("has-hol", "t-" + (hs.find((h) => h.theme)?.theme || "mark"));
        const lunarLabel = l.d === 1 ? `${l.d}/${l.m}${l.leap ? "*" : ""}` : l.d;
        const title = `${s.d} ${MONTHS[s.m - 1]} · Lunar ${l.d}/${l.m}${l.leap ? " (leap)" : ""}` + (hs.length ? " · " + hs.map((h) => `${h.vi} (${h.en})`).join(", ") : "");
        grid += `<span class="${cls.join(" ")}" title="${title}" role="gridcell"${jd === todayJd ? ' aria-current="date"' : ""}><b>${s.d}</b><small>${lunarLabel}</small></span>`;
        if (i === 34 && start + 35 > first + dim - 1) break;             // bỏ hàng thứ 6 nếu thừa
      }

      const up = occurrences(todayJd, todayJd + 370).slice(0, 6).map((o) => {
        const n = o.jd - todayJd;
        const when = n === 0 ? "Today" : n === 1 ? "Tomorrow" : `in ${n} days`;
        return `<li class="t-${o.h.theme || "mark"}"><i></i><span><b>${o.h.vi}</b><small>${o.h.en}</small></span><em>${fmtShort(o.jd)}<small>${when}</small></em></li>`;
      }).join("");

      panel.innerHTML = `
        <div class="hol-cal__today">
          <p class="hol-cal__wd">${WD[weekday(todayJd)]}</p>
          <p class="hol-cal__date">${t.d} ${MONTHS[t.m - 1]} ${t.y}</p>
          <p class="hol-cal__lunar">Lunar ${tl.d}/${tl.m}${tl.leap ? " (leap)" : ""} · Year of the ${animal(tl.y)} · ${canChi(tl.y)}</p>
        </div>
        <div class="hol-cal__head">
          <button type="button" class="hol-cal__nav" data-nav="-1" aria-label="Previous month"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.6 2.4 5 8l5.6 5.6 1.1-1.1L7.2 8l4.5-4.5z"/></svg></button>
          <p class="hol-cal__month"><b>${MONTHS[vm - 1]} ${vy}</b><small>${canChi(lyFirst)}</small></p>
          <button type="button" class="hol-cal__nav" data-nav="1" aria-label="Next month"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.4 2.4 11 8l-5.6 5.6-1.1-1.1L8.8 8 4.3 3.5z"/></svg></button>
        </div>
        <div class="hol-cal__grid" role="grid">
          ${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<span class="hol-wd" role="columnheader">${d}</span>`).join("")}
          ${grid}
        </div>
        ${vy !== t.y || vm !== t.m ? '<button type="button" class="hol-cal__back" data-today>Back to today</button>' : ""}
        <p class="hol-cal__label">Upcoming</p>
        <ul class="hol-cal__up">${up}</ul>`;
    }

    const isOpen = () => !panel.hidden;
    function open() {
      if (isOpen()) return;
      vy = t.y; vm = t.m;
      render();
      panel.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => panel.classList.add("is-in"));
      panel.querySelector("button")?.focus({ preventScroll: true });
    }
    function close(refocus) {
      if (!isOpen()) return;
      panel.classList.remove("is-in");
      btn.setAttribute("aria-expanded", "false");
      setTimeout(() => { if (!panel.classList.contains("is-in")) panel.hidden = true; }, 260);
      if (refocus) btn.focus({ preventScroll: true });
    }
    btn.addEventListener("click", () => (isOpen() ? close() : open()));
    panel.addEventListener("click", (e) => {
      const n = e.target.closest("[data-nav]");
      if (n) {
        vm += +n.dataset.nav;
        if (vm < 1) { vm = 12; vy--; } else if (vm > 12) { vm = 1; vy++; }
        render();
        panel.querySelector(`[data-nav="${n.dataset.nav}"]`)?.focus({ preventScroll: true });
        return;
      }
      if (e.target.closest("[data-today]")) { vy = t.y; vm = t.m; render(); panel.querySelector("[data-nav]")?.focus({ preventScroll: true }); }
    });
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) close(true); });
    doc.addEventListener("pointerdown", (e) => {
      if (isOpen() && !panel.contains(e.target) && !btn.contains(e.target) && !e.target.closest?.(".hol-banner")) close();
    });
    doc.addEventListener("haq:cinema", (e) => { if (e.detail?.open) close(); });
    return open;
  }

  /* ======================= Khởi động ======================= */
  function boot() {
    const n = vnNow();
    const today = jdFromDate(n.d, n.m, n.y);
    const openCal = buildCalendar(today);
    const a = activeHoliday(today);
    if (!a) return;
    root.dataset.holiday = a.h.theme;
    startFx(a.h.theme);
    showBanner(a, openCal);
  }

  // để kiểm tra từ console
  window.__haqLunar = { toLunar: (d, m, y) => toLunar(jdFromDate(d, m, y)), fromLunar: (d, m, y) => jdToDate(fromLunar(d, m, y)), canChi };

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
