/* =========================================================
   art.js — วาดภาพสินค้าด้วย SVG (ไม่ต้องใช้ไฟล์รูปเลย)

   วิธีใช้:  ART.render("phone", "#c9ccd1", { lenses: 3 }, "คำอธิบายภาพ")
   - อาร์กิวเมนต์ 1 = แบบภาพ: phone, tablet, watch, buds, laptop, tv, charger
   - อาร์กิวเมนต์ 2 = สีตัวเครื่อง (รหัส hex)
   - อาร์กิวเมนต์ 3 = ตัวเลือกเสริม (ดู artOptions ใน products.js)
   - อาร์กิวเมนต์ 4 = ข้อความอธิบายภาพสำหรับโปรแกรมอ่านหน้าจอ (ไม่ใส่ = ภาพตกแต่ง)

   ทุกภาพวาดบนกระดาน 400 × 400 หน่วย แล้วย่อขยายตามกล่องที่ใส่
   สีเงา/แสง/ขอบโลหะ คำนวณจากสีหลักอัตโนมัติ เลยเปลี่ยนสีได้ทันที
   ถ้ามีรูปถ่ายสินค้าจริงในอนาคต เปลี่ยนไปใช้ <img> แทนได้เลย
   ========================================================= */
const ART = (() => {
  // ตัวนับ ทำให้ id ของ gradient ในแต่ละภาพไม่ซ้ำกัน
  // (ถ้า id ซ้ำ เบราว์เซอร์จะหยิบสีของภาพแรกมาใช้กับทุกภาพ)
  let uid = 0;

  const FONT_NUM = "Outfit, sans-serif";            // ฟอนต์ตัวเลขบนหน้าจอเครื่อง
  const FONT_TH = "'Noto Sans Thai', sans-serif";   // ฟอนต์ไทยบนหน้าจอเครื่อง

  /* ---------- เครื่องมือจัดการสี ---------- */
  // "#aabbcc" → [170, 187, 204]
  function toRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  // [170, 187, 204] → "#aabbcc"
  function toHex(rgb) {
    return "#" + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  }
  // ผสมสี a กับ b ตามสัดส่วน t (0 = a ล้วน, 1 = b ล้วน)
  function mix(a, b, t) {
    const A = toRgb(a), B = toRgb(b);
    return toHex(A.map((v, i) => v + (B[i] - v) * t));
  }
  // ปรับความสว่าง: ค่าบวก = ผสมขาว (สว่างขึ้น), ค่าลบ = ผสมดำ (เข้มขึ้น)
  const tone = (c, amount) => mix(c, amount < 0 ? "#000000" : "#ffffff", Math.abs(amount));

  /* ---------- วันที่และเวลาบนหน้าจอเครื่อง = เวลาจริงของคนที่เปิดดู ----------
     ตัวหนังสือที่มี data-clock="..." จะถูกอัปเดตเองทุกต้นนาที (ดู startClock ท้ายไฟล์)
     time       → 14:05
     date-long  → พฤหัสบดี 3 ธันวาคม   (มือถือ แท็บเล็ต)
     date-short → พฤ 3 ธ.ค.            (นาฬิกา จอเล็ก) */
  const DAY_LONG = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
  const DAY_SHORT = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
  const MONTH_LONG = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
    "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
  const MONTH_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
    "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const two = n => String(n).padStart(2, "0");      // 9 → "09"
  function clockText(kind, d = new Date()) {
    if (kind === "time") return `${two(d.getHours())}:${two(d.getMinutes())}`;
    if (kind === "date-short") return `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
    return `${DAY_LONG[d.getDay()]} ${d.getDate()} ${MONTH_LONG[d.getMonth()]}`;
  }

  /* ---------- gradient ที่ทุกภาพใช้ร่วมกัน ---------- */
  function baseDefs(id, c) {
    const metal = mix(c, "#9ea2a9", 0.35); // สีกรอบโลหะ: สีเครื่องผสมเทาเงินนิดหน่อย
    return `<defs>
      <linearGradient id="${id}-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${tone(c, 0.22)}"/>
        <stop offset=".5" stop-color="${c}"/>
        <stop offset="1" stop-color="${tone(c, -0.16)}"/>
      </linearGradient>
      <linearGradient id="${id}-sheen" x1="0" y1="0" x2=".7" y2=".7">
        <stop offset="0" stop-color="#fff" stop-opacity=".28"/>
        <stop offset=".45" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="${id}-metal" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${tone(metal, -0.3)}"/>
        <stop offset=".1" stop-color="${tone(metal, 0.45)}"/>
        <stop offset=".5" stop-color="${tone(metal, -0.04)}"/>
        <stop offset=".9" stop-color="${tone(metal, 0.4)}"/>
        <stop offset="1" stop-color="${tone(metal, -0.3)}"/>
      </linearGradient>
      <linearGradient id="${id}-wall" x1="0" y1="0" x2=".35" y2="1">
        <stop offset="0" stop-color="${tone(c, -0.62)}"/>
        <stop offset="1" stop-color="${tone(c, -0.18)}"/>
      </linearGradient>
      <radialGradient id="${id}-spot">
        <stop offset="0" stop-color="${tone(c, 0.35)}" stop-opacity=".85"/>
        <stop offset="1" stop-color="${tone(c, 0.35)}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${id}-lens" cx=".38" cy=".35" r=".7">
        <stop offset="0" stop-color="#4d5666"/>
        <stop offset=".5" stop-color="#141821"/>
        <stop offset="1" stop-color="#040508"/>
      </radialGradient>
      <radialGradient id="${id}-shadow">
        <stop offset="0" stop-color="#000" stop-opacity=".2"/>
        <stop offset="1" stop-color="#000" stop-opacity="0"/>
      </radialGradient>
    </defs>`;
  }

  /* ---------- ชิ้นส่วนที่ใช้ซ้ำ ---------- */
  // เงานุ่ม ๆ บนพื้นใต้สินค้า
  const shadow = (id, cx, cy, rx, ry) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id}-shadow)"/>`;

  // ขอบเครื่อง: เส้นไฮไลต์ด้านใน + เส้นเข้มด้านนอก ให้ดูมีความหนา
  const edge = (c, x, y, w, h, r) => `
    <rect x="${x + 0.75}" y="${y + 0.75}" width="${w - 1.5}" height="${h - 1.5}" rx="${r - 0.75}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.5"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="${tone(c, -0.4)}" stroke-opacity=".45"/>`;

  // ฝาหลัง: สีหลัก + แสงสะท้อนเฉียง + ขอบ
  const shell = (id, c, x, y, w, h, r) => `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#${id}-body)"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#${id}-sheen)"/>
    ${edge(c, x, y, w, h, r)}`;

  // เลนส์กล้อง: วงแหวน + กระจก + จุดสะท้อนแสง
  const lens = (id, c, x, y, r) => `
    <circle cx="${x}" cy="${y}" r="${r}" fill="${tone(c, -0.55)}" stroke="${tone(c, 0.25)}" stroke-opacity=".6" stroke-width="1.2"/>
    <circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="url(#${id}-lens)"/>
    <circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="#07080b"/>
    <circle cx="${x - r * 0.28}" cy="${y - r * 0.3}" r="${Math.max(1.2, r * 0.13)}" fill="#fff" fill-opacity=".6"/>`;

  // กรอบตัดภาพหน้าจอ (ของที่ล้นขอบจอจะถูกซ่อน)
  const clip = (id, x, y, w, h, r) =>
    `<clipPath id="${id}-scr"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>`;

  // วอลเปเปอร์หน้าจอ: ไล่โทนจากสีเครื่อง + แสงนุ่ม 2 จุด
  const wallpaper = (id, x, y, w, h) => `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}-wall)"/>
    <circle cx="${x + w * 0.9}" cy="${y + h * 0.86}" r="${Math.max(w, h) * 0.55}" fill="url(#${id}-spot)"/>
    <circle cx="${x + w * 0.08}" cy="${y + h}" r="${Math.max(w, h) * 0.35}" fill="url(#${id}-spot)" opacity=".6"/>`;

  // แสงสะท้อนบนกระจกหน้าจอ
  const glare = (x, y, w, h) =>
    `<path d="M${x} ${y}H${x + w * 0.6}L${x} ${y + h * 0.55}Z" fill="#fff" opacity=".06"/>`;

  /* =========================================================
     แบบภาพแต่ละชนิด
     ========================================================= */

  // ---------- มือถือ: ด้านหลัง (ซ้าย) + ด้านหน้า (ขวา) ----------
  // options: lenses = จำนวนกล้อง, budget = รุ่นประหยัด (ขอบจอหนา ไม่มีกรอบกล้อง)
  function phone(id, c, o) {
    const lenses = o.lenses || 2;
    const W = 136, H = 292, R = 28;
    const bx = 84, by = 34;   // ตำแหน่งเครื่องด้านหลัง
    const fx = 180, fy = 70;  // ตำแหน่งเครื่องด้านหน้า
    const bezel = o.budget ? 8 : 4;
    const sx = fx + 3 + bezel, sy = fy + 3 + bezel;
    const sw = W - 6 - bezel * 2, sh = H - 6 - bezel * 2, sr = R - 3 - bezel;
    const frame = mix(c, "#9ea2a9", 0.35);

    let cams = "";
    for (let i = 0; i < lenses; i++) cams += lens(id, c, bx + 34, by + 38 + i * 31, 11.5);
    const camModule = o.budget ? "" :
      `<rect x="${bx + 16}" y="${by + 20}" width="36" height="${lenses * 31 + 5}" rx="18" fill="${tone(c, -0.05)}" stroke="${tone(c, -0.35)}" stroke-opacity=".35"/>`;

    return `
      <defs>${clip(id, sx, sy, sw, sh, sr)}</defs>
      ${shadow(id, bx + W / 2, by + H + 6, W * 0.55, 8)}
      ${shadow(id, fx + W / 2, fy + H + 8, W * 0.62, 10)}
      ${shell(id, c, bx, by, W, H, R)}
      ${camModule}
      ${cams}
      <circle cx="${bx + 70}" cy="${by + 38}" r="4.5" fill="#f3eee0" stroke="${tone(c, -0.3)}" stroke-opacity=".4"/>
      <rect x="${fx}" y="${fy}" width="${W}" height="${H}" rx="${R}" fill="url(#${id}-metal)"/>
      <rect x="${fx + 3}" y="${fy + 3}" width="${W - 6}" height="${H - 6}" rx="${R - 3}" fill="#0b0b0c"/>
      <g clip-path="url(#${id}-scr)">
        ${wallpaper(id, sx, sy, sw, sh)}
        <text x="${sx + sw / 2}" y="${sy + 50}" text-anchor="middle" font-family="${FONT_TH}" font-size="10" fill="#fff" fill-opacity=".8" data-clock="date-long">${clockText("date-long")}</text>
        <text x="${sx + sw / 2}" y="${sy + 92}" text-anchor="middle" font-family="${FONT_NUM}" font-size="40" font-weight="500" fill="#fff" data-clock="time">${clockText("time")}</text>
        <circle cx="${sx + 24}" cy="${sy + sh - 28}" r="12" fill="#fff" fill-opacity=".16"/>
        <circle cx="${sx + sw - 24}" cy="${sy + sh - 28}" r="12" fill="#fff" fill-opacity=".16"/>
        <rect x="${sx + sw / 2 - 26}" y="${sy + sh - 10}" width="52" height="3.5" rx="1.75" fill="#fff" fill-opacity=".7"/>
        ${glare(sx, sy, sw, sh)}
      </g>
      <circle cx="${sx + sw / 2}" cy="${sy + 14}" r="4.5" fill="#050506"/>
      <rect x="${fx + W - 1}" y="${fy + 96}" width="3.5" height="38" rx="1.75" fill="${tone(frame, -0.25)}"/>
      <rect x="${fx + W - 1}" y="${fy + 144}" width="3.5" height="22" rx="1.75" fill="${tone(frame, -0.25)}"/>`;
  }

  // ---------- แท็บเล็ต: ด้านหลังแนวตั้ง + ด้านหน้าแนวนอน ----------
  function tablet(id, c) {
    const bx = 50, by = 36, bw = 176, bh = 252, br = 18;
    const fx = 116, fy = 146, fw = 238, fh = 166, fr = 16;
    const bezel = 9;
    const sx = fx + 3 + bezel, sy = fy + 3 + bezel;
    const sw = fw - 6 - bezel * 2, sh = fh - 6 - bezel * 2;
    const w1 = sw * 0.38, w2 = sw * 0.22;   // ความกว้างวิดเจ็ต 2 ชิ้น
    const dockW = sw * 0.5;

    let dockIcons = "";
    for (let i = 0; i < 5; i++) {
      dockIcons += `<rect x="${sx + sw / 2 - dockW / 2 + 12 + i * ((dockW - 33) / 4)}" y="${sy + sh - 20}" width="9" height="9" rx="3" fill="#fff" fill-opacity=".6"/>`;
    }

    return `
      <defs>${clip(id, sx, sy, sw, sh, 6)}</defs>
      ${shadow(id, bx + bw / 2, by + bh + 6, bw * 0.5, 8)}
      ${shadow(id, fx + fw / 2, fy + fh + 8, fw * 0.56, 10)}
      ${shell(id, c, bx, by, bw, bh, br)}
      ${lens(id, c, bx + 28, by + 28, 10)}
      ${lens(id, c, bx + 28, by + 56, 8)}
      <circle cx="${bx + 52}" cy="${by + 28}" r="3.5" fill="#f3eee0"/>
      <rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" rx="${fr}" fill="url(#${id}-metal)"/>
      <rect x="${fx + 3}" y="${fy + 3}" width="${fw - 6}" height="${fh - 6}" rx="${fr - 3}" fill="#0b0b0c"/>
      <g clip-path="url(#${id}-scr)">
        ${wallpaper(id, sx, sy, sw, sh)}
        <text x="${sx + 16}" y="${sy + 30}" font-family="${FONT_NUM}" font-size="20" font-weight="500" fill="#fff" data-clock="time">${clockText("time")}</text>
        <text x="${sx + 16}" y="${sy + 45}" font-family="${FONT_TH}" font-size="8.5" fill="#fff" fill-opacity=".75" data-clock="date-long">${clockText("date-long")}</text>
        <rect x="${sx + 16}" y="${sy + 58}" width="${w1}" height="50" rx="8" fill="#fff" fill-opacity=".14"/>
        <rect x="${sx + 26}" y="${sy + 70}" width="${w1 * 0.5}" height="4" rx="2" fill="#fff" fill-opacity=".75"/>
        <rect x="${sx + 26}" y="${sy + 82}" width="${w1 * 0.7}" height="3" rx="1.5" fill="#fff" fill-opacity=".4"/>
        <rect x="${sx + 26}" y="${sy + 91}" width="${w1 * 0.55}" height="3" rx="1.5" fill="#fff" fill-opacity=".4"/>
        <rect x="${sx + 26 + w1}" y="${sy + 58}" width="${w2}" height="50" rx="8" fill="#fff" fill-opacity=".14"/>
        <circle cx="${sx + 26 + w1 + w2 / 2}" cy="${sy + 83}" r="14" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="4"/>
        <circle cx="${sx + 26 + w1 + w2 / 2}" cy="${sy + 83}" r="14" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 14 * 0.65).toFixed(1)} 100" transform="rotate(-90 ${sx + 26 + w1 + w2 / 2} ${sy + 83})"/>
        <rect x="${sx + sw / 2 - dockW / 2}" y="${sy + sh - 24}" width="${dockW}" height="17" rx="6" fill="#fff" fill-opacity=".18"/>
        ${dockIcons}
        ${glare(sx, sy, sw, sh)}
      </g>
      <circle cx="${fx + fw / 2}" cy="${fy + 3 + bezel / 2}" r="1.6" fill="#2a2a2d"/>`;
  }

  // ---------- นาฬิกา: หน้าปัดกลม + สายบนล่าง ----------
  function watch(id, c) {
    const caseC = mix(c, "#b9bdc3", 0.6); // ตัวเรือนสีเงินอมสีสาย
    const r = 55, len = 2 * Math.PI * r;  // วงแหวนความคืบหน้าจำนวนก้าว
    let ticks = "";
    for (let i = 0; i < 60; i++) {
      const a = (i * 6 * Math.PI) / 180;
      const major = i % 5 === 0;
      const r1 = major ? 66.5 : 69.5, r2 = 72.5;
      ticks += `<line x1="${(200 + r1 * Math.sin(a)).toFixed(2)}" y1="${(200 - r1 * Math.cos(a)).toFixed(2)}" x2="${(200 + r2 * Math.sin(a)).toFixed(2)}" y2="${(200 - r2 * Math.cos(a)).toFixed(2)}" stroke="#8e9197" stroke-width="${major ? 1.8 : 1}" stroke-opacity="${major ? 0.9 : 0.5}"/>`;
    }
    return `
      <defs>
        <linearGradient id="${id}-case" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${tone(caseC, 0.5)}"/>
          <stop offset=".45" stop-color="${caseC}"/>
          <stop offset="1" stop-color="${tone(caseC, -0.35)}"/>
        </linearGradient>
        <clipPath id="${id}-scr"><circle cx="200" cy="200" r="63"/></clipPath>
      </defs>
      ${shadow(id, 200, 386, 58, 6)}
      ${shell(id, c, 164, 22, 72, 128, 22)}
      <rect x="160" y="66" width="80" height="12" rx="6" fill="${tone(c, -0.12)}"/>
      ${shell(id, c, 164, 250, 72, 128, 22)}
      <circle cx="200" cy="298" r="3.4" fill="${tone(c, -0.4)}"/>
      <circle cx="200" cy="318" r="3.4" fill="${tone(c, -0.4)}"/>
      <circle cx="200" cy="338" r="3.4" fill="${tone(c, -0.4)}"/>
      <rect x="158" y="112" width="84" height="176" rx="40" fill="url(#${id}-case)"/>
      <rect x="282" y="170" width="10" height="20" rx="4" fill="url(#${id}-case)"/>
      <rect x="282" y="208" width="10" height="20" rx="4" fill="url(#${id}-case)"/>
      <circle cx="200" cy="200" r="86" fill="url(#${id}-case)"/>
      <circle cx="200" cy="200" r="85" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>
      <circle cx="200" cy="200" r="75" fill="#141518"/>
      ${ticks}
      <circle cx="200" cy="200" r="63" fill="#050506"/>
      <g clip-path="url(#${id}-scr)">
        <circle cx="200" cy="200" r="${r}" fill="none" stroke="#1d1f23" stroke-width="5"/>
        <circle cx="200" cy="200" r="${r}" fill="none" stroke="#4cc38a" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(len * 0.72).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 200 200)"/>
        <text x="200" y="177" text-anchor="middle" font-family="${FONT_TH}" font-size="10.5" fill="#a1a1a6" data-clock="date-short">${clockText("date-short")}</text>
        <text x="200" y="213" text-anchor="middle" font-family="${FONT_NUM}" font-size="34" font-weight="500" fill="#fff" data-clock="time">${clockText("time")}</text>
        <text x="200" y="233" text-anchor="middle" font-family="${FONT_TH}" font-size="10" fill="#4cc38a">8,412 ก้าว</text>
        ${glare(137, 137, 126, 126)}
      </g>`;
  }

  // ---------- หูฟังไร้สาย: กล่องชาร์จ + หูฟัง 2 ข้าง ----------
  // หูฟัง 1 ข้าง (flip = กลับด้านเป็นข้างขวา)
  function bud(id, c, x, y, flip) {
    const tip = mix(c, "#8f9298", 0.45); // จุกซิลิโคน
    return `<g transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1) rotate(-16)">
      <ellipse rx="47" ry="36" fill="url(#${id}-body)"/>
      <ellipse rx="47" ry="36" fill="url(#${id}-sheen)"/>
      <ellipse rx="46.2" ry="35.2" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.4"/>
      <ellipse rx="47" ry="36" fill="none" stroke="${tone(c, -0.4)}" stroke-opacity=".35"/>
      <ellipse cx="-13" cy="-7" rx="17" ry="12" fill="${tone(c, -0.12)}"/>
      <ellipse cx="25" cy="15" rx="19" ry="15" fill="${tip}"/>
      <ellipse cx="25" cy="15" rx="8" ry="6.5" fill="${tone(tip, -0.55)}"/>
    </g>`;
  }
  function buds(id, c, o) {
    const x = 104, y = 112, w = 192, h = 172;
    const r = o.pro ? 52 : 66; // รุ่น Pro กล่องเหลี่ยมกว่า
    return `
      ${shadow(id, 200, 336, 160, 12)}
      ${shell(id, c, x, y, w, h, r)}
      <path d="M${x + 6} ${y + 62}H${x + w - 6}" stroke="${tone(c, -0.25)}" stroke-opacity=".6" stroke-width="1.6"/>
      <circle cx="200" cy="${y + 92}" r="3.2" fill="#4cc38a"/>
      ${bud(id, c, 132, 294, false)}
      ${bud(id, c, 268, 294, true)}`;
  }

  // ---------- แล็ปท็อป: เปิดฝา มองจากด้านหน้าเยื้องบน ----------
  function laptop(id, c) {
    const keyC = mix(tone(c, -0.6), "#18191c", 0.5); // สีปุ่มคีย์บอร์ด
    let keys = "";
    const rowH = 6.2, gap = 1.5, kg = 1.6;
    for (let i = 0; i < 5; i++) {
      const y0 = 241 + i * (rowH + gap);
      // แถวล่างกว้างกว่าแถวบน (มุมมองแบบ perspective)
      const t = (y0 + rowH / 2 - 238) / (284 - 238);
      const left = 100 - 18 * t + 5, right = 300 + 18 * t - 5;
      const units = i === 4 ? [1, 1, 1.2, 6, 1.2, 1, 1] : Array([14, 14, 13, 12][i]).fill(1); // แถวสุดท้ายมี spacebar
      const total = units.reduce((a, b) => a + b, 0);
      const unitW = (right - left - kg * (units.length - 1)) / total;
      let x = left;
      for (const u of units) {
        keys += `<rect x="${x.toFixed(1)}" y="${y0.toFixed(1)}" width="${(unitW * u).toFixed(1)}" height="${rowH}" rx="1.3" fill="${keyC}"/>`;
        x += unitW * u + kg;
      }
    }
    let taskbar = "";
    for (let i = 0; i < 5; i++) {
      taskbar += `<rect x="${160 + i * 17}" y="199" width="8" height="6" rx="2" fill="#fff" fill-opacity=".75"/>`;
    }
    return `
      <defs>${clip(id, 89, 65, 222, 148, 3)}</defs>
      ${shadow(id, 200, 330, 172, 10)}
      <rect x="80" y="56" width="240" height="174" rx="11" fill="${tone(c, -0.18)}"/>
      <rect x="82" y="58" width="236" height="170" rx="9" fill="#0b0b0c"/>
      <g clip-path="url(#${id}-scr)">
        ${wallpaper(id, 89, 65, 222, 148)}
        <rect x="104" y="80" width="136" height="96" rx="6" fill="#f5f5f6"/>
        <path d="M104 86a6 6 0 0 1 6-6h124a6 6 0 0 1 6 6v8H104z" fill="#e4e4e7"/>
        <rect x="114" y="104" width="70" height="5" rx="2.5" fill="#c9cacf"/>
        <rect x="114" y="114" width="104" height="3.5" rx="1.75" fill="#dadbdf"/>
        <rect x="114" y="122" width="92" height="3.5" rx="1.75" fill="#dadbdf"/>
        <rect x="114" y="134" width="52" height="32" rx="4" fill="${tone(c, -0.1)}"/>
        <rect x="172" y="134" width="56" height="32" rx="4" fill="#e4e4e7"/>
        <rect x="228" y="104" width="70" height="64" rx="6" fill="#fff" fill-opacity=".92"/>
        <rect x="238" y="116" width="40" height="4" rx="2" fill="#c9cacf"/>
        <rect x="238" y="126" width="50" height="3" rx="1.5" fill="#dadbdf"/>
        <rect x="238" y="134" width="44" height="3" rx="1.5" fill="#dadbdf"/>
        <rect x="150" y="196" width="100" height="12" rx="6" fill="#fff" fill-opacity=".2"/>
        ${taskbar}
        ${glare(89, 65, 222, 148)}
      </g>
      <circle cx="200" cy="61.5" r="1.6" fill="#2b2c2f"/>
      <rect x="112" y="226" width="176" height="6" rx="3" fill="${tone(c, -0.4)}"/>
      <path d="M44 312H356V318Q356 324 348 324H52Q44 324 44 318Z" fill="${tone(c, -0.28)}"/>
      <path d="M78 230H322L354 306Q358 314 349 314H51Q42 314 46 306Z" fill="url(#${id}-body)"/>
      <path d="M78 230H322L354 306Q358 314 349 314H51Q42 314 46 306Z" fill="url(#${id}-sheen)" opacity=".7"/>
      <path d="M176 314H224Q222 319 216 319H184Q178 319 176 314Z" fill="${tone(c, -0.45)}" opacity=".5"/>
      <polygon points="100,238 300,238 318,284 82,284" fill="${tone(c, -0.1)}"/>
      ${keys}
      <polygon points="170,289 230,289 234,307 166,307" fill="${tone(c, 0.06)}" stroke="${tone(c, -0.2)}" stroke-opacity=".5"/>`;
  }

  // ---------- ทีวี: จอ 16:9 + ขาตั้ง ภาพบนจอเป็นวิวภูเขายามเย็น ----------
  // options: big = รุ่นจอใหญ่ (วาดกว้างขึ้น)
  function tv(id, c, o) {
    const w = o.big ? 352 : 324, h = Math.round((w * 9) / 16);
    const x = 200 - w / 2, y = o.big ? 64 : 74;
    const sx = x + 4, sy = y + 4, sw = w - 8, sh = h - 8;
    // แปลงพิกัดสัดส่วน (0-1) บนจอ เป็นพิกัดจริง
    const P = (u, v) => `${(sx + u * sw).toFixed(1)},${(sy + v * sh).toFixed(1)}`;
    const ridge = (pts, fill, op = 1) =>
      `<polygon points="${pts.map(([u, v]) => P(u, v)).join(" ")}" fill="${fill}" opacity="${op}"/>`;
    const sunX = sx + 0.7 * sw;
    return `
      <defs>
        ${clip(id, sx, sy, sw, sh, 2)}
        <linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2=".74">
          <stop offset="0" stop-color="#1b2b4b"/>
          <stop offset=".45" stop-color="#4f6d9b"/>
          <stop offset=".78" stop-color="#e3a47f"/>
          <stop offset="1" stop-color="#f4cba2"/>
        </linearGradient>
        <linearGradient id="${id}-lake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#2b3f63"/>
          <stop offset="1" stop-color="#0e1526"/>
        </linearGradient>
      </defs>
      ${shadow(id, 200, y + h + 50, 92, 7)}
      <rect x="192" y="${y + h - 2}" width="16" height="42" fill="${tone(mix(c, "#9ea2a9", 0.35), -0.15)}"/>
      <rect x="136" y="${y + h + 38}" width="128" height="9" rx="4.5" fill="url(#${id}-metal)"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="url(#${id}-metal)"/>
      <rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="3" fill="#0a0a0b"/>
      <g clip-path="url(#${id}-scr)">
        <rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="url(#${id}-sky)"/>
        <circle cx="${sunX}" cy="${sy + 0.56 * sh}" r="${sh * 0.07}" fill="#ffe7c2"/>
        ${ridge([[0, .74], [0, .6], [.08, .56], [.16, .6], [.27, .48], [.37, .57], [.46, .53], [.56, .6], [.64, .63], [.76, .57], [.86, .61], [.94, .54], [1, .57], [1, .74]], "#7b8db1", 0.9)}
        ${ridge([[0, .74], [0, .66], [.12, .62], [.22, .67], [.34, .63], [.48, .69], [.6, .66], [.72, .7], [.84, .65], [1, .69], [1, .74]], "#3f5079")}
        <rect x="${sx}" y="${sy + 0.74 * sh}" width="${sw}" height="${sh * 0.26}" fill="url(#${id}-lake)"/>
        ${ridge([[0, .84], [0, .72], [.12, .75], [.26, .73], [.38, .78], [.46, .84]], "#1c2741")}
        ${ridge([[.8, .84], [.88, .77], [1, .74], [1, .84]], "#1c2741")}
        <rect x="${sunX - sw * 0.06}" y="${sy + 0.82 * sh}" width="${sw * 0.12}" height="2" rx="1" fill="#ffe2b8" opacity=".45"/>
        <rect x="${sunX - sw * 0.04}" y="${sy + 0.87 * sh}" width="${sw * 0.08}" height="2" rx="1" fill="#ffe2b8" opacity=".3"/>
        <rect x="${sunX - sw * 0.02}" y="${sy + 0.92 * sh}" width="${sw * 0.04}" height="2" rx="1" fill="#ffe2b8" opacity=".2"/>
        ${glare(sx, sy, sw, sh)}
      </g>`;
  }

  // ---------- อะแดปเตอร์ชาร์จ: ตัวหัวชาร์จ + ขาปลั๊ก + สาย ----------
  function charger(id, c) {
    return `
      <defs>
        <linearGradient id="${id}-pin" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#e2e3e6"/>
          <stop offset=".5" stop-color="#9a9da3"/>
          <stop offset="1" stop-color="#d4d6da"/>
        </linearGradient>
      </defs>
      ${shadow(id, 214, 372, 110, 8)}
      <rect x="172" y="58" width="10" height="46" rx="2" fill="url(#${id}-pin)"/>
      <rect x="218" y="58" width="10" height="46" rx="2" fill="url(#${id}-pin)"/>
      <path d="M200 284C200 326 248 330 286 360" fill="none" stroke="${tone(c, -0.08)}" stroke-width="9" stroke-linecap="round"/>
      <rect x="188" y="254" width="24" height="32" rx="7" fill="${tone(c, -0.06)}"/>
      ${shell(id, c, 136, 96, 128, 164, 30)}
      <text x="200" y="186" text-anchor="middle" font-family="${FONT_NUM}" font-size="15" font-weight="500" fill="${tone(c, -0.35)}">45W</text>`;
  }

  const DRAW = { phone, tablet, watch, buds, laptop, tv, charger };

  /* ---------- ฟังก์ชันหลักที่ไฟล์อื่นเรียกใช้ ---------- */
  function render(kind, color, options = {}, label = "") {
    const id = "art" + ++uid;
    const draw = DRAW[kind] || DRAW.phone;
    const a11y = label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`;
    return `<svg class="art" viewBox="0 0 400 400" ${a11y} focusable="false">${baseDefs(id, color)}${draw(id, color, options)}</svg>`;
  }

  /* ---------- ให้นาฬิกาบนภาพเดินตามเวลาจริง ----------
     ตั้งเวลาให้ทำงานตรงต้นนาทีพอดี แล้วไล่แก้ตัวหนังสือ data-clock ทุกตัวในหน้า
     (รวมภาพที่วาดเพิ่มทีหลังด้วย) ไม่ต้องวาดภาพใหม่ทั้งภาพ */
  function updateClocks() {
    document.querySelectorAll("[data-clock]").forEach(el => {
      const text = clockText(el.getAttribute("data-clock"));
      if (el.textContent !== text) el.textContent = text;
    });
  }
  function startClock() {
    const now = new Date();
    const wait = 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50; // ms ที่เหลือถึงนาทีถัดไป
    setTimeout(() => { updateClocks(); startClock(); }, wait);
  }
  if (typeof document !== "undefined") {
    startClock();
    // แท็บที่ถูกพับไว้ เบราว์เซอร์จะชะลอตัวจับเวลา พอกลับมาดูให้อัปเดตทันที
    document.addEventListener("visibilitychange", () => { if (!document.hidden) updateClocks(); });
  }

  return { render, mix, tone };
})();
