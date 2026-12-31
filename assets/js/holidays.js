/* ==========================================================================
   HOÀNG ANH QUÂN — Lịch + chủ đề ngày lễ tự động
   - Âm lịch Việt Nam tính bằng thuật toán thiên văn (Hồ Ngọc Đức), múi giờ +7:
     đúng cho mọi năm, không cần nhập tay ngày Tết / Trung Thu.
   - Mỗi ngày lễ có "cửa sổ" trước/sau; trong cửa sổ, trang tự đổi màu nhấn,
     hiện banner lời chúc và hiệu ứng nền (hoa mai, tuyết, lồng đèn, pháo hoa...).
   - Ngày "hôm nay" theo giờ Việt Nam.
   - Thử nghiệm: ?date=2027-02-06 (giả lập ngày) · ?holiday=tet (ép chủ đề) · ?holiday=off
     ?celebrate (xem lại màn chào mừng) · ?countdown (giả lập 13 giây cuối năm)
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
  const tOffset = params.has("countdown") ? Date.UTC(new Date().getUTCFullYear(), 11, 31, 16, 59, 47) - Date.now() : 0;
  function vnNow() {
    if (fakeDate) { const [y, m, d] = fakeDate.split("-").map(Number); return { y, m, d, h: 12, mi: 0, s: 0 }; }
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23",
    }).formatToParts(new Date(Date.now() + tOffset));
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

  /* ======================= Hiệu ứng nền + màn chào mừng ======================= */
  // ambient: chạy nền suốt dịp lễ · show: màn chào mừng toàn màn hình · fw: pháo hoa
  const FX = {
    newyear:   { ambient: ["sparkle", "confetti"], show: ["confetti", "sparkle"], fw: true, colors: ["#ffd98a", "#fff3c4", "#ffb347", "#7fe9ff", "#ff9ec7", "#b9a4ff"] },
    tet:       { ambient: ["blossom"], show: ["blossom", "envelope"], fw: true, colors: ["#ffd23f", "#ffc21a", "#ffe066", "#ffb3c6", "#ff8fab", "#ff5a4f"] },
    midautumn: { ambient: ["lantern"], show: ["lantern", "sparkle"], fw: false, moon: true, colors: ["#ff9f43", "#ffb84d", "#ff6b4a", "#ffd166"] },
    christmas: { ambient: ["snow"], show: ["snow", "sparkle"], fw: false, colors: ["#ffffff", "#e8f6ff", "#cfeaff", "#ffd98a"] },
    valentine: { ambient: ["heart"], show: ["heart", "sparkle"], fw: true, colors: ["#ff6b9a", "#ff9ec0", "#ffd1e0", "#ff3d7f"] },
    women:     { ambient: ["petal"], show: ["petal", "heart"], fw: false, colors: ["#ff9ec0", "#ffc2d6", "#ffe3ec", "#f783ac"] },
    teachers:  { ambient: ["petal"], show: ["petal", "sparkle"], fw: false, colors: ["#fff6d6", "#ffe08a", "#ffffff", "#f5c542"] },
    national:  { ambient: ["star"], show: ["star", "confetti"], fw: true, colors: ["#ffd23f", "#ff5a4f", "#ffe680", "#ff2d2d"] },
    halloween: { ambient: ["ember"], show: ["ember", "bat"], fw: true, colors: ["#ff8c32", "#ffb347", "#b388ff", "#7cff6b"] },
  };

  function createFx(canvas, cfg, mode) {
    const show = mode === "show";
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, dpr = 1, parts = [], sparks = [], rockets = [], flashes = [], raf = 0, last = 0;
    let nextBurst = show ? 200 : 900, alive = true;
    // Máy yếu / tiết kiệm dữ liệu: bớt hạt ngay từ đầu; khi FPS tụt thì tự giảm tiếp
    const nav = navigator;
    const lowEnd = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4 || !!nav.connection?.saveData;
    let quality = lowEnd ? .55 : 1, slowFrames = 0, sampled = 0;
    const kinds = show ? cfg.show : cfg.ambient;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = (a) => a[INT(Math.random() * a.length)];
    const RISING = { lantern: 1, ember: 1, sparkle: 1 };
    const SIZE = {                                    // bán kính (px) ở chế độ nền
      blossom: [12, 22], petal: [10, 18], heart: [12, 24], star: [10, 19], lantern: [16, 30],
      snow: [2, 5.5], ember: [2, 4.2], sparkle: [1.6, 3.4], confetti: [6, 11], envelope: [12, 18], bat: [14, 24],
    };

    function resize() {
      dpr = Math.min(lowEnd ? 1 : show ? 1.25 : 1.5, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function make(initial, kind) {
      kind = kind || pick(kinds);
      const [a, b] = SIZE[kind], k = show ? 1.3 : 1;
      const up = !!RISING[kind];
      const flake = kind === "snow" && Math.random() < .22;
      return {
        kind, flake,
        x: rnd(-20, W + 20),
        y: initial ? rnd(-H * .1, H * 1.05) : up ? H + rnd(20, 120) : rnd(-140, -20),
        r: (flake ? rnd(8, 15) : rnd(a, b)) * k,
        vy: (up ? -rnd(.35, .95) : kind === "snow" ? rnd(.5, 1.4) : rnd(.7, 1.7)) * (show ? 1.6 : 1),
        sway: rnd(.4, 1.6), ph: rnd(0, PI * 2), fr: rnd(.4, 1.2),
        rot: rnd(0, PI * 2), vr: rnd(-.03, .03),
        a: rnd(.6, .95), c: pick(cfg.colors), tw: rnd(0, PI * 2),
      };
    }
    function target() {
      const base = Math.min(show ? 160 : 48, Math.max(16, W / (show ? 12 : 34)));
      return Math.max(8, INT((kinds.includes("snow") ? base * 1.8 : base) * quality));
    }
    function reset() { resize(); parts = Array.from({ length: target() }, () => make(true)); }

    /* ---- Vẽ từng loại ---- */
    function glow(c, blur) { ctx.shadowColor = c; ctx.shadowBlur = blur; }
    const DRAW = {
      blossom(p) {                                       // hoa mai / đào 5 cánh
        glow(p.c, p.r * .9);
        ctx.fillStyle = p.c;
        for (let k = 0; k < 5; k++) {
          ctx.save(); ctx.rotate((k * 2 * PI) / 5);
          ctx.beginPath(); ctx.ellipse(0, -p.r * .55, p.r * .4, p.r * .6, 0, 0, PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#b9380f"; ctx.beginPath(); ctx.arc(0, 0, p.r * .2, 0, PI * 2); ctx.fill();
        ctx.fillStyle = "#fff2a8";
        for (let k = 0; k < 5; k++) { const an = (k * 2 * PI) / 5 + .6; ctx.beginPath(); ctx.arc(Math.cos(an) * p.r * .3, Math.sin(an) * p.r * .3, p.r * .06, 0, PI * 2); ctx.fill(); }
      },
      petal(p) {
        glow(p.c, p.r * .6);
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.ellipse(0, 0, p.r * .5, p.r * (.25 + .75 * Math.abs(Math.cos(p.ph))), 0, 0, PI * 2); ctx.fill();
      },
      heart(p) {
        const s = p.r / 10;
        glow(p.c, p.r);
        ctx.fillStyle = p.c; ctx.scale(s, s);
        ctx.beginPath(); ctx.moveTo(0, 5);
        ctx.bezierCurveTo(-11, -4, -6, -13, 0, -6); ctx.bezierCurveTo(6, -13, 11, -4, 0, 5); ctx.fill();
      },
      star(p) {
        glow(p.c, p.r * 1.2);
        ctx.fillStyle = p.c; ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rr = k % 2 ? p.r * .42 : p.r, an = (k * PI) / 5 - PI / 2;
          ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
        }
        ctx.closePath(); ctx.fill();
      },
      lantern(p) {
        const r = p.r, flick = .85 + .15 * Math.sin(p.tw * 6);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3.4);
        g.addColorStop(0, `rgba(255,190,90,${.5 * flick})`); g.addColorStop(1, "rgba(255,190,90,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 3.4, 0, PI * 2); ctx.fill();
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, r * .82, r, 0, 0, PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(122,46,18,.55)"; ctx.lineWidth = 1;
        for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.ellipse(0, 0, r * .82 * Math.abs(k * .55 + (k ? 0 : .3)), r, 0, 0, PI * 2); ctx.stroke(); }
        ctx.fillStyle = `rgba(255,244,210,${.8 * flick})`; ctx.beginPath(); ctx.ellipse(0, r * .1, r * .3, r * .55, 0, 0, PI * 2); ctx.fill();
        ctx.fillStyle = "#7a2e12"; ctx.fillRect(-r * .45, -r - 3, r * .9, 4); ctx.fillRect(-r * .45, r - 1, r * .9, 4);
        ctx.fillStyle = "#ffcf4a"; ctx.fillRect(-1, r + 3, 2, r * .7);
      },
      snow(p) {
        if (!p.flake) { glow("#fff", 8); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, PI * 2); ctx.fill(); return; }
        glow("#cfeaff", 10);
        ctx.strokeStyle = p.c; ctx.lineWidth = Math.max(1.2, p.r / 7); ctx.lineCap = "round";
        for (let k = 0; k < 6; k++) {
          ctx.save(); ctx.rotate((k * PI) / 3);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -p.r);
          ctx.moveTo(0, -p.r * .55); ctx.lineTo(-p.r * .28, -p.r * .78);
          ctx.moveTo(0, -p.r * .55); ctx.lineTo(p.r * .28, -p.r * .78);
          ctx.stroke(); ctx.restore();
        }
      },
      ember(p) { glow(p.c, 14); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, PI * 2); ctx.fill(); },
      sparkle(p) {
        const tw = .4 + .6 * Math.abs(Math.sin(p.tw * 2)), r = p.r * (1 + tw);
        glow(p.c, 12); ctx.fillStyle = p.c; ctx.globalAlpha *= tw;
        ctx.beginPath(); ctx.moveTo(0, -r * 2.2); ctx.lineTo(r * .4, 0); ctx.lineTo(0, r * 2.2); ctx.lineTo(-r * .4, 0); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-r * 2.2, 0); ctx.lineTo(0, r * .4); ctx.lineTo(r * 2.2, 0); ctx.lineTo(0, -r * .4); ctx.closePath(); ctx.fill();
      },
      confetti(p) {
        ctx.fillStyle = p.c; ctx.scale(1, Math.cos(p.ph * 2));
        ctx.fillRect(-p.r * .5, -p.r * .25, p.r, p.r * .5);
      },
      envelope(p) {                                      // bao lì xì
        const w = p.r * 1.2, h = p.r * 1.7;
        glow("#ff3b30", 14);
        ctx.fillStyle = "#e0201b"; ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#b5120f"; ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, -h * .12); ctx.lineTo(w / 2, -h / 2); ctx.fill();
        ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(0, -h * .08, w * .2, 0, PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 1; ctx.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
      },
      bat(p) {
        const f = Math.sin(p.tw * 10) * .5;
        ctx.fillStyle = "#1a0d24"; glow("#b388ff", 10); ctx.scale(p.r / 12, p.r / 12);
        ctx.beginPath(); ctx.moveTo(0, 2);
        ctx.quadraticCurveTo(-6, -6 - f * 8, -16, -2 - f * 10); ctx.quadraticCurveTo(-10, 0, -8, 6); ctx.quadraticCurveTo(-4, 2, 0, 6);
        ctx.quadraticCurveTo(4, 2, 8, 6); ctx.quadraticCurveTo(10, 0, 16, -2 - f * 10); ctx.quadraticCurveTo(6, -6 - f * 8, 0, 2); ctx.fill();
      },
    };

    /* ---- Pháo hoa ---- */
    function launch() {
      const x = rnd(W * .08, W * .92);
      const ty = rnd(H * (show ? .08 : .1), H * (show ? .55 : .45));
      if (show || Math.random() < .5) rockets.push({ x, y: H + 10, ty, vx: rnd(-.6, .6), vy: -rnd(9, 13) * (H / 900 + .3), c: pick(cfg.colors) });
      else explode(x, ty, pick(cfg.colors));
    }
    function explode(x, y, c) {
      const type = pick(["peony", "peony", "ring", "willow", "crackle", "multi"]);
      const n = INT((show ? rnd(90, 150) : rnd(60, 95)) * (W < 600 ? .6 : 1));
      const sp = (show ? rnd(3.2, 6.8) : rnd(2.6, 5)) * (W < 600 ? .75 : 1);
      const c2 = pick(cfg.colors);
      for (let k = 0; k < n; k++) {
        const an = (k / n) * PI * 2 + rnd(-.04, .04);
        const v = type === "ring" ? sp : sp * Math.pow(Math.random(), .35);
        sparks.push({
          x, y, px: x, py: y, vx: Math.cos(an) * v, vy: Math.sin(an) * v,
          life: 1, decay: type === "willow" ? rnd(.005, .008) : rnd(.008, .015),
          g: type === "willow" ? .05 : .04, c: type === "multi" ? (k % 2 ? c : c2) : type === "willow" ? "#ffd98a" : c,
          tw: type === "crackle", w: show ? 2.6 : 2,
        });
      }
      flashes.push({ x, y, r: sp * 34, life: 1, c });
      if (sparks.length > 3200) sparks.splice(0, sparks.length - 3200);
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(3, last ? (t - last) / 16.67 : 1);
      last = t;
      ctx.clearRect(0, 0, W, H);
      // tự điều chỉnh: >40% khung hình chậm (< ~40fps) trong 2 giây → giảm 35% số hạt
      if (++sampled <= 120) { if (dt > 1.5) slowFrames++; }
      else {
        if (slowFrames > 48 && quality > .25) {
          quality *= .65;
          parts.length = target();
          if (sparks.length > 1200 * quality) sparks.splice(0, sparks.length - INT(1200 * quality));
        }
        sampled = slowFrames = 0;
      }

      if (cfg.fw) {
        nextBurst -= dt * 16.67;
        if (nextBurst <= 0) {
          launch();
          if (show && Math.random() < .45) launch();
          nextBurst = (show ? rnd(160, 420) : rnd(1100, 2600)) / Math.max(.4, quality);
        }
        ctx.globalCompositeOperation = "lighter";
        for (let i = flashes.length - 1; i >= 0; i--) {
          const f = flashes[i];
          f.life -= .045 * dt;
          if (f.life <= 0) { flashes.splice(i, 1); continue; }
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
          g.addColorStop(0, f.c); g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = f.life * .35; ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, PI * 2); ctx.fill();
        }
        ctx.lineCap = "round";
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          const ox = r.x, oy = r.y;
          r.vy += .14 * dt; r.x += r.vx * dt; r.y += r.vy * dt;
          ctx.globalAlpha = .9; ctx.strokeStyle = r.c; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(ox, oy + 14); ctx.lineTo(r.x, r.y); ctx.stroke();
          if (r.y <= r.ty || r.vy >= -1) { explode(r.x, r.y, r.c); rockets.splice(i, 1); }
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.px = s.x; s.py = s.y;
          const fr = Math.pow(.982, dt);
          s.vx *= fr; s.vy = s.vy * fr + s.g * dt;
          s.x += s.vx * dt; s.y += s.vy * dt; s.life -= s.decay * dt;
          if (s.life <= 0) { sparks.splice(i, 1); continue; }
          let a = Math.min(1, s.life * 1.3);
          if (s.tw && s.life < .55) a *= Math.random() < .5 ? 1 : .15;
          ctx.globalAlpha = a; ctx.strokeStyle = s.c; ctx.lineWidth = s.w * (.5 + s.life * .6);
          ctx.beginPath(); ctx.moveTo(s.px - s.vx * 2.4, s.py - s.vy * 2.4); ctx.lineTo(s.x, s.y); ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
      }

      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.ph += .02 * p.fr * dt; p.rot += p.vr * dt; p.tw += .016 * dt;
        p.y += p.vy * dt; p.x += Math.sin(p.ph) * p.sway * .6 * dt + (p.kind === "bat" ? 1.4 * dt : 0);
        const up = RISING[p.kind];
        if ((up ? p.y < -80 : p.y > H + 80) || p.x < -100 || p.x > W + 100) { parts[i] = make(false, p.kind); continue; }
        ctx.save();
        ctx.globalAlpha = p.a;
        ctx.translate(p.x, p.y);
        if (p.kind !== "lantern" && p.kind !== "bat") ctx.rotate(p.rot);
        DRAW[p.kind](p);
        ctx.restore();
      }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    }

    function start() { if (!raf && alive) { last = 0; raf = requestAnimationFrame(frame); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, W, H); }
    const onResize = () => { const w = W; resize(); if (Math.abs(w - W) > 120) parts = Array.from({ length: target() }, () => make(true)); };
    reset();
    addEventListener("resize", onResize, { passive: true });
    return {
      start, stop,
      destroy() { alive = false; stop(); removeEventListener("resize", onResize); canvas.remove(); },
      burstNow(n = 6) { for (let k = 0; k < n; k++) setTimeout(() => explode(rnd(W * .1, W * .9), rnd(H * .12, H * .5), pick(cfg.colors)), k * 140); },
    };
  }

  let ambient = null;
  function startAmbient(theme) {
    const cfg = FX[theme];
    if (!cfg || mqReduce.matches) return;
    const cv = doc.createElement("canvas");
    cv.className = "hol-fx";
    cv.setAttribute("aria-hidden", "true");
    doc.body.appendChild(cv);
    ambient = createFx(cv, cfg, "ambient");
    const ok = () => !doc.hidden && !root.classList.contains("cin-open") && !root.classList.contains("hol-show-open");
    const sync = () => (ok() ? ambient.start() : ambient.stop());
    doc.addEventListener("visibilitychange", sync);
    doc.addEventListener("haq:cinema", sync);
    doc.addEventListener("haq:show", sync);
    mqReduce.addEventListener?.("change", () => { if (mqReduce.matches && ambient) { ambient.destroy(); ambient = null; } });
    sync();
  }

  /* ---- Lời chào lớn cho màn chào mừng ---- */
  function showCopy(a) {
    const { h, jd, delta } = a;
    const y = jdToDate(jd).y, ly = toLunar(jd).y;
    const days = (n) => `${n} day${n === 1 ? "" : "s"}`;
    const C = {
      newyear: delta === 1
        ? { k: "Tết Dương lịch · New Year's Eve", t: `Countdown to <em>${y}</em>`, s: "Thank you for every moment of this year", clock: y }
        : delta > 1 ? { k: "Tết Dương lịch", t: `Almost <em>${y}</em>`, s: `${days(delta)} to go — still chasing the light` }
        : { k: "Tết Dương lịch", t: `Happy New Year <em>${y}</em>`, s: "Still young. Still trying. Still chasing the light." },
      tet: delta > 0
        ? { k: `Tết Nguyên Đán · ${canChi(ly)}`, t: `Tết is <em>coming</em>`, s: `${days(delta)} to the Year of the ${animal(ly)}` }
        : { k: delta === 0 ? `Mùng 1 Tết · ${canChi(ly)}` : `Mùng ${1 - delta} Tết · ${canChi(ly)}`, t: "Chúc Mừng<br><em>Năm Mới</em>", s: `Happy Lunar New Year — the Year of the ${animal(ly)}` },
      midautumn: { k: "Rằm tháng Tám", t: "Tết <em>Trung Thu</em>", s: delta > 0 ? `${days(delta)} to the Mid-Autumn Festival` : "Happy Mid-Autumn Festival — under the fullest moon" },
      christmas: { k: delta === 1 ? "Christmas Eve" : "Giáng sinh", t: "Merry <em>Christmas</em>", s: delta > 1 ? `${days(delta)} to Christmas` : "Peace, light and warm skies" },
      valentine: { k: "14 · 02", t: "Happy <em>Valentine's</em>", s: "Love the people who show you the light" },
      "women-intl": { k: "08 · 03 · Quốc tế Phụ nữ", t: "Happy <em>Women's Day</em>", s: "To every woman who makes the world brighter" },
      "women-vn": { k: "20 · 10 · Phụ nữ Việt Nam", t: "Happy <em>Women's Day</em>", s: "To every woman who makes the world brighter" },
      teachers: { k: "20 · 11 · Nhà giáo Việt Nam", t: "Thank you, <em>Teachers</em>", s: "For every lesson that lit the way" },
      reunification: { k: "30 · 04", t: "Reunification <em>Day</em>", s: "Celebrating one Vietnam" },
      labour: { k: "01 · 05", t: "Happy <em>Labour Day</em>", s: "To everyone who builds the world" },
      national: { k: "02 · 09 · Quốc khánh", t: "Happy <em>National Day</em>", s: "Vietnam — proud and bright" },
      hung: { k: "10 · 03 Âm lịch", t: "Giỗ Tổ <em>Hùng Vương</em>", s: "Remembering where we come from" },
      halloween: { k: "31 · 10", t: "Happy <em>Halloween</em>", s: "Trick, treat and chase the night" },
    };
    return C[h.id] || { k: h.vi, t: h.en, s: "" };
  }

  /** Màn chào mừng toàn màn hình. countdown: true = đếm 10 giây cuối năm */
  function openShow(a, opt = {}) {
    const cfg = FX[a.h.theme];
    if (!cfg || mqReduce.matches || root.classList.contains("cin-open") || doc.querySelector(".hol-show")) return false;
    const copy = showCopy(a);
    const el = doc.createElement("div");
    el.className = "hol-show" + (cfg.moon ? " has-moon" : "");
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", a.h.en);
    el.innerHTML = `
      <div class="hol-show__scrim"></div>
      <div class="hol-show__moon" aria-hidden="true"></div>
      <canvas class="hol-show__fx" aria-hidden="true"></canvas>
      <div class="hol-show__inner">
        <p class="hol-show__kicker"><span></span>${copy.k}<span></span></p>
        <h2 class="hol-show__title"><span>${copy.t}</span></h2>
        <p class="hol-show__clock" data-clock hidden></p>
        <p class="hol-show__sub">${copy.s}</p>
      </div>
      <button class="hol-show__skip" type="button">Enter site <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.4 2.4 11 8l-5.6 5.6-1.1-1.1L8.8 8 4.3 3.5z"/></svg></button>`;
    doc.body.appendChild(el);
    root.classList.add("hol-show-open");
    doc.dispatchEvent(new CustomEvent("haq:show"));
    const fx = createFx(el.querySelector(".hol-show__fx"), cfg, "show");
    fx.start();

    const clock = el.querySelector("[data-clock]");
    const title = el.querySelector(".hol-show__title span");
    let tick = 0, endT = 0, closed = false;
    const remaining = () => { const n = vnNow(); return 86400 - (n.h * 3600 + n.mi * 60 + n.s); };

    if (opt.countdown) {                              // 10 giây cuối cùng của năm
      clock.hidden = false; clock.classList.add("is-big");
      title.innerHTML = `Goodbye <em>${copy.clock - 1}</em>`;
      const step = () => {
        const left = remaining(), n = vnNow();
        if (n.y >= copy.clock || left <= 0 || left > 86000) {
          clearInterval(tick);
          clock.hidden = true;
          title.innerHTML = `Happy New Year <em>${copy.clock}</em>`;
          el.querySelector(".hol-show__kicker").innerHTML = `<span></span>Tết Dương lịch · ${copy.clock}<span></span>`;
          el.querySelector(".hol-show__sub").textContent = "Still young. Still trying. Still chasing the light.";
          el.classList.add("is-boom");
          fx.burstNow(14);
          endT = setTimeout(close, 12000);
          return;
        }
        clock.textContent = left;
        clock.classList.remove("pop"); void clock.offsetWidth; clock.classList.add("pop");
      };
      step(); tick = setInterval(step, 1000);
    } else {
      if (copy.clock && !fakeDate) {
        clock.hidden = false;
        const paint = () => {
          let l = remaining(); const hh = INT(l / 3600); l -= hh * 3600; const mm = INT(l / 60);
          clock.innerHTML = `<b>${pad(hh)}</b><i>:</i><b>${pad(mm)}</b><i>:</i><b>${pad(l - mm * 60)}</b>`;
        };
        paint(); tick = setInterval(paint, 1000);
      }
      endT = setTimeout(close, 8200);
    }

    function close() {
      if (closed) return;
      closed = true;
      clearInterval(tick); clearTimeout(endT);
      el.classList.add("is-out");
      setTimeout(() => {
        fx.destroy(); el.remove();
        root.classList.remove("hol-show-open");
        doc.removeEventListener("keydown", onKey, true);
        window.__haqCelebrating = false;
        doc.dispatchEvent(new CustomEvent("haq:show"));
        doc.dispatchEvent(new CustomEvent("haq:celebrate-end"));
      }, 900);
    }
    const onKey = (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { e.preventDefault(); close(); } };
    doc.addEventListener("keydown", onKey, true);
    el.addEventListener("click", close);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("is-in")));
    setTimeout(() => el.querySelector(".hol-show__skip").focus({ preventScroll: true }), 400);
    return true;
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
      <span class="hol-cal-btn__lunar">${tl.d}/${tl.m}<small> lunar</small></span>
      <span class="hol-sr">Open calendar — today is ${WD[weekday(todayJd)]}, ${t.d} ${MONTHS[t.m - 1]} ${t.y}</span>`;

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
    const meta = doc.querySelector('meta[name="theme-color"]');
    const bg = getComputedStyle(root).getPropertyValue("--navy-900").trim();
    if (meta && bg) meta.content = bg;
    startAmbient(a.h.theme);
    showBanner(a, openCal);

    // Màn chào mừng toàn màn hình: mỗi ngày một lần (?celebrate để xem lại)
    const key = `haq-show-${a.h.id}-${n.y}-${n.m}-${n.d}`;
    if ((params.has("celebrate") || params.has("countdown") || !store.get(key)) && !mqReduce.matches && !params.has("countdown")) {
      window.__haqCelebrating = true;
      setTimeout(() => {
        if (openShow(a)) store.set(key, "1");
        else { window.__haqCelebrating = false; doc.dispatchEvent(new CustomEvent("haq:celebrate-end")); }
      }, 250);
    }

    // Giao thừa: 10 giây cuối tự mở màn đếm ngược rồi bắn pháo hoa
    if (a.h.id === "newyear" && a.delta === 1 && !fakeDate) {
      const iv = setInterval(() => {
        const t = vnNow(), left = 86400 - (t.h * 3600 + t.mi * 60 + t.s);
        if (left > 11 || left <= 0) return;
        clearInterval(iv);
        const cur = doc.querySelector(".hol-show");
        if (cur) cur.click();
        setTimeout(() => openShow(a, { countdown: true }), cur ? 950 : 0);
      }, 500);
    }
  }

  // để kiểm tra từ console
  window.__haqLunar = { toLunar: (d, m, y) => toLunar(jdFromDate(d, m, y)), fromLunar: (d, m, y) => jdToDate(fromLunar(d, m, y)), canChi };

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
