/* =========================================================
   app.js — การทำงานของร้าน LAMUN
   แบ่งเป็นส่วน ๆ:
   0) ตัวช่วย
   1) สถานะ + บันทึกลงเครื่อง (localStorage)
   2) เมนูหมวด / การ์ดหมวด / ลิงก์ท้ายหน้า
   3) แบนเนอร์สไลด์
   4) รายการสินค้า: กรอง ค้นหา เรียง เลือกสี
   5) ตะกร้า: เพิ่ม ลด ลบ คำนวณยอด แถบส่งฟรี
   6) คูปองส่วนลด
   7) หน้าต่างชำระเงินจำลอง
   8) ผูกปุ่ม/คีย์บอร์ด และเริ่มต้นหน้า
   ข้อมูลสินค้า/หมวด/คูปอง อยู่ใน products.js  ภาพสินค้าวาดโดย art.js
   ========================================================= */

/* ---------- 0) ตัวช่วยสั้น ๆ ---------- */
const $ = id => document.getElementById(id);
const baht = n => "฿" + n.toLocaleString("th-TH");                    // 1250 → "฿1,250"
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const findProduct = id => PRODUCTS.find(p => p.id === id);
const catName = id => (CATEGORIES.find(c => c.id === id) || {}).name || "";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const scrollMode = () => (reduceMotion.matches ? "auto" : "smooth");

// กันข้อความที่ผู้ใช้พิมพ์ (เช่น ช่องค้นหา) ไม่ให้กลายเป็นโค้ด HTML
const escapeHTML = s => s.replace(/[&<>"']/g, ch =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

/* ---------- 1) สถานะของหน้า ---------- */
// คีย์ใน localStorage (เก็บในเบราว์เซอร์ของผู้ใช้เท่านั้น ไม่ส่งไปไหน)
const CART_KEY = "lamun-cart-v2";
const COUPON_KEY = "lamun-coupon-v2";

// ตะกร้า: { "รหัสสินค้า:ลำดับสี": จำนวน } เช่น { "p01:0": 2 } = Lumen 7 Pro สีแรก 2 เครื่อง
let cart = loadCart();
let couponCode = localStorage.getItem(COUPON_KEY) || "";
let couponError = "";            // ข้อความผิดพลาดของคูปองล่าสุด
const chosenColor = {};          // สีที่เลือกบนการ์ดแต่ละใบ { p01: 1 }
const filters = { category: "all", text: "", sort: "featured" };

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY)) || {};
    // ทิ้งรายการที่ไม่มีแล้ว (เช่น ลบสินค้าหรือสีออกจาก products.js)
    const clean = {};
    for (const [key, qty] of Object.entries(saved)) {
      const [id, ci] = key.split(":");
      const p = findProduct(id);
      if (p && p.colors[Number(ci)] && qty > 0) clean[key] = Math.min(qty, p.stock);
    }
    return clean;
  } catch {
    return {};
  }
}
function save() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  localStorage.setItem(COUPON_KEY, couponCode);
}

/* ---------- 2) เมนูหมวด / การ์ดหมวด / ท้ายหน้า ---------- */
function renderNav() {
  // ลิงก์หมวดใช้ #cat-รหัส เช่น #cat-phone (ส่งลิงก์ให้คนอื่นแล้วเปิดหมวดนั้นได้เลย)
  const links = CATEGORIES.map(c => `<li><a href="#cat-${c.id}">${c.name}</a></li>`).join("");
  $("navList").innerHTML = links;
  $("mobileNavList").innerHTML = links;
  $("footerCats").innerHTML = links;

  // การ์ดหมวด: ใช้ภาพของสินค้าชิ้นแรกในหมวดนั้น
  $("catGrid").innerHTML = CATEGORIES.map(c => {
    const p = PRODUCTS.find(x => x.category === c.id);
    const art = p ? ART.render(p.art, p.colors[0].hex, p.artOptions) : "";
    return `<li><a class="cat-card" href="#cat-${c.id}">${art}<span>${c.name}</span></a></li>`;
  }).join("");
  reveal($("catGrid").querySelectorAll("li"));

  // ตัวเลขในส่วนบริการ ดึงจากค่าใน products.js จะได้ตรงกันเสมอ
  $("svcFreeShip").textContent = baht(FREE_SHIP_MIN);
  $("svcFee").textContent = baht(SHIPPING_FEE);
}

// เปิดหมวด แล้วเลื่อนลงไปที่รายการสินค้า
function goToCategory(catId, scroll = true) {
  filters.category = CATEGORIES.some(c => c.id === catId) ? catId : "all";
  renderTabs();
  renderProducts();
  history.replaceState(null, "", filters.category === "all" ? "#catalog" : `#cat-${filters.category}`);
  if (scroll) $("catalog").scrollIntoView({ behavior: scrollMode() });
}

// อ่าน # ใน URL ตอนเปิดหน้า/กดย้อนกลับ เช่น #cat-watch
function applyHash() {
  const m = location.hash.match(/^#cat-(\w+)$/);
  if (!m) return;
  filters.category = CATEGORIES.some(c => c.id === m[1]) ? m[1] : "all";
  renderTabs();
  renderProducts();
  requestAnimationFrame(() => $("catalog").scrollIntoView());
}

// เมนูพับ (มือถือ)
function setMenu(open) {
  $("mobileMenu").hidden = !open;
  $("menuBtn").setAttribute("aria-expanded", String(open));
  $("menuBtn").querySelector("use").setAttribute("href", open ? "#i-x" : "#i-menu");
}

/* ---------- 3) แบนเนอร์สไลด์ ---------- */
const hero = {
  index: 0,
  timer: null,
  paused: reduceMotion.matches, // ผู้ใช้ที่ปิดการเคลื่อนไหว: ไม่เลื่อนเอง
  holding: false,               // เมาส์ชี้/โฟกัสอยู่ในแบนเนอร์ = หยุดชั่วคราว
};
const SLIDE_MS = 7000;          // เวลาต่อสไลด์ (มิลลิวินาที)

function renderHero() {
  $("heroTrack").innerHTML = HERO_SLIDES.map((s, i) => {
    const p = findProduct(s.product);
    const color = p.colors[s.color] || p.colors[0];
    return `
      <article class="slide slide-${s.theme}" role="group" aria-roledescription="slide" aria-label="${i + 1} จาก ${HERO_SLIDES.length}: ${p.name}">
        <div class="container slide-inner">
          <div class="slide-text">
            <h2 class="slide-title">${p.name}</h2>
            <p class="slide-sub">${s.text}</p>
            <p class="slide-price">${baht(p.price)}${p.oldPrice ? `<s>${baht(p.oldPrice)}</s>` : ""}</p>
            <div class="slide-actions">
              <button class="btn btn-primary" type="button" data-buy="${p.id}" data-color="${s.color}">ซื้อเลย</button>
              <button class="btn btn-secondary" type="button" data-detail="${p.id}" data-color="${s.color}">ดูรายละเอียด</button>
            </div>
          </div>
          <div class="slide-art"><div class="parallax-layer">${ART.render(p.art, color.hex, p.artOptions, `${p.name} สี${color.name}`)}</div></div>
        </div>
      </article>`;
  }).join("");

  $("heroDots").innerHTML = HERO_SLIDES.map((s, i) =>
    `<button class="dot" type="button" data-slide="${i}" aria-label="สไลด์ ${i + 1}: ${findProduct(s.product).name}"></button>`
  ).join("");

  showSlide(0);
}

function showSlide(i) {
  const n = HERO_SLIDES.length;
  hero.index = (i + n) % n; // วนกลับ: ต่อจากสไลด์สุดท้ายคือสไลด์แรก
  document.querySelectorAll(".slide").forEach((el, k) => {
    const on = k === hero.index;
    el.classList.toggle("is-active", on);
    el.inert = !on; // สไลด์ที่ซ่อนอยู่ กด Tab เข้าไปไม่ได้
  });
  document.querySelectorAll(".dot").forEach((d, k) => d.setAttribute("aria-current", String(k === hero.index)));
  $("hero").dataset.theme = HERO_SLIDES[hero.index].theme; // ให้ปุ่มควบคุมเปลี่ยนสีตามพื้นสไลด์
}

function startAuto() {
  clearInterval(hero.timer);
  if (hero.paused || hero.holding) return;
  hero.timer = setInterval(() => showSlide(hero.index + 1), SLIDE_MS);
}

function setPaused(paused) {
  hero.paused = paused;
  $("heroPause").setAttribute("aria-label", paused ? "เลื่อนอัตโนมัติต่อ" : "หยุดเลื่อนอัตโนมัติ");
  $("heroPause").querySelector("use").setAttribute("href", paused ? "#i-play" : "#i-pause");
  startAuto();
}

/* ---------- 4) รายการสินค้า ---------- */
function renderTabs() {
  const all = [{ id: "all", name: "ทั้งหมด" }, ...CATEGORIES];
  $("tabs").innerHTML = all.map(c =>
    `<button class="tab" type="button" data-cat="${c.id}" aria-pressed="${c.id === filters.category}">${c.name}</button>`
  ).join("");
}

// สินค้านี้ตรงกับคำค้นไหม (ดูจากชื่อ สเปกสั้น และชื่อหมวด) ใช้ทั้งช่องค้นหาในรายการและแผงค้นหาด้านบน
function matchesText(p, raw) {
  const text = raw.trim().toLowerCase();
  return text === "" ||
    p.name.toLowerCase().includes(text) ||
    p.spec.toLowerCase().includes(text) ||
    catName(p.category).includes(text);
}

// คืนรายการสินค้าที่ผ่านตัวกรองและเรียงแล้ว
function visibleProducts() {
  const list = PRODUCTS.filter(p =>
    (filters.category === "all" || p.category === filters.category) && matchesText(p, filters.text)
  );
  const sorters = {
    featured: () => 0,                          // ตามลำดับใน products.js
    reviews: (a, b) => b.reviews - a.reviews,
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
  };
  return [...list].sort(sorters[filters.sort]); // [...list] = ไม่แก้ลำดับของ PRODUCTS ตัวจริง
}

// จำนวนชิ้นของสินค้านี้ในตะกร้า (รวมทุกสี)
function inCartCount(id) {
  return Object.entries(cart)
    .filter(([key]) => key.startsWith(id + ":"))
    .reduce((sum, [, qty]) => sum + qty, 0);
}

// ข้อความ + สถานะของปุ่มใส่ตะกร้า
function addButtonState(p) {
  if (p.stock === 0) return { label: "สินค้าหมด", disabled: true };
  if (inCartCount(p.id) >= p.stock) return { label: "ครบจำนวนที่มีแล้ว", disabled: true };
  return { label: "ใส่ตะกร้า", disabled: false };
}

/* ชิ้นส่วน HTML ที่การ์ดกับหน้ารายละเอียดใช้ร่วมกัน */
// จุดเลือกสี: มีสีเดียวก็ยังแสดงจุด (กดไม่ได้) ให้การ์ดทุกใบสูงเท่ากัน
function swatchesHTML(p) {
  const ci = chosenColor[p.id] || 0;
  return p.colors.length > 1
    ? p.colors.map((c, i) =>
        `<button class="swatch" type="button" data-swatch="${p.id}" data-index="${i}" aria-label="สี${c.name}" aria-pressed="${i === ci}" style="--sw:${c.hex}"><span></span></button>`
      ).join("")
    : `<span class="swatch is-static" style="--sw:${p.colors[0].hex}"><span></span></span>`;
}
const ratingHTML = p =>
  `${icon("star")} ${p.rating.toFixed(1)} <span>(${p.reviews.toLocaleString("th-TH")} รีวิว)</span>`;
const priceHTML = p =>
  `<span class="price">${baht(p.price)}</span>${p.oldPrice ? `<s class="price-old">${baht(p.oldPrice)}</s>` : ""}`;
function notesHTML(p) {
  const notes = [];
  if (p.oldPrice) notes.push(`<span>ประหยัด ${baht(p.oldPrice - p.price)}</span>`);
  if (p.stock > 0 && p.stock <= 5) notes.push(`<span class="stock-note">เหลือ ${p.stock} ชิ้น</span>`);
  return notes.join("");
}

// ภาพเก่าจางออก ภาพใหม่จางเข้า (ซ้อนกันชั่วครู่ แล้วลบภาพเก่าทิ้ง)
function swapArt(holder, html) {
  holder.querySelectorAll(".art").forEach(old => {
    if (reduceMotion.matches) { old.remove(); return; }
    old.classList.add("art-out");
    old.setAttribute("aria-hidden", "true");
    setTimeout(() => old.remove(), 350);
  });
  holder.insertAdjacentHTML("beforeend", html);
  holder.lastElementChild.classList.add("art-in");
}

function cardHTML(p) {
  const ci = chosenColor[p.id] || 0;
  const color = p.colors[ci];
  const soldOut = p.stock === 0;
  const btn = addButtonState(p);

  // ป้ายมุมการ์ด: หมด > ลดราคา > ใหม่ (แสดงอันเดียว)
  let flag = "";
  if (soldOut) flag = `<span class="flag flag-out">สินค้าหมด</span>`;
  else if (p.oldPrice) flag = `<span class="flag flag-sale">ลด ${Math.round((1 - p.price / p.oldPrice) * 100)}%</span>`;
  else if (p.isNew) flag = `<span class="flag flag-new">ใหม่</span>`;

  return `
    <article class="card${soldOut ? " is-out" : ""}" id="card-${p.id}">
      ${flag}
      <div class="card-art" role="button" tabindex="0" data-detail="${p.id}" aria-label="ดูรายละเอียด ${p.name}">${ART.render(p.art, color.hex, p.artOptions, `${p.name} สี${color.name}`)}</div>
      <div class="swatches" role="group" aria-label="เลือกสี ${p.name}">${swatchesHTML(p)}</div>
      <p class="color-name">สี${color.name}</p>
      <h3>${p.name}</h3>
      <p class="spec">${p.spec}</p>
      <p class="rating">${ratingHTML(p)}</p>
      <div class="price-row">${priceHTML(p)}</div>
      <p class="save">${notesHTML(p)}</p>
      <div class="card-actions">
        <button class="btn btn-secondary" type="button" data-detail="${p.id}">ดูรายละเอียด</button>
        <button class="btn btn-primary" type="button" data-add="${p.id}" ${btn.disabled ? "disabled" : ""}>${btn.label}</button>
      </div>
    </article>`;
}

function renderProducts() {
  const list = visibleProducts();
  $("catalogTitle").textContent = filters.category === "all" ? "สินค้าทั้งหมด" : catName(filters.category);
  $("resultCount").textContent = `${list.length} รายการ`;
  $("grid").innerHTML = list.length
    ? list.map(cardHTML).join("")
    : `<p class="empty">ไม่พบสินค้าที่ตรงกับ “${escapeHTML(filters.text)}” ลองคำอื่น หรือเลือกหมวด “ทั้งหมด”</p>`;
  reveal($("grid").querySelectorAll(".card"));
}

// เปลี่ยนสี: วาดภาพใหม่เฉพาะที่จำเป็น (ไม่วาดทั้งหน้า โฟกัสจะได้ไม่หาย)
// อัปเดตทั้งการ์ดในรายการ และหน้ารายละเอียด (ถ้าเปิดสินค้าชิ้นเดียวกันอยู่) ให้สีตรงกัน
function pickColor(id, index) {
  chosenColor[id] = index;
  const p = findProduct(id);
  const c = p.colors[index];
  const art = () => ART.render(p.art, c.hex, p.artOptions, `${p.name} สี${c.name}`);
  const targets = [];
  const card = $("card-" + id); // อาจไม่มี ถ้าการ์ดถูกกรองซ่อนอยู่
  if (card) targets.push([card, card.querySelector(".card-art")]);
  if (detail.open && detailId === id) targets.push([detail, $("detailArt")]);
  for (const [box, holder] of targets) {
    swapArt(holder, art());
    box.querySelector(".color-name").textContent = "สี" + c.name;
    box.querySelectorAll(`[data-swatch="${id}"]`).forEach((b, i) => b.setAttribute("aria-pressed", String(i === index)));
  }
}

// อัปเดตเฉพาะปุ่มใส่ตะกร้าของสินค้านั้น
function updateAddButton(id) {
  if (detailId === id) updateDetailButton(); // หน้ารายละเอียดของสินค้าชิ้นนี้ก็ต้องอัปเดตด้วย
  const btn = document.querySelector(`[data-add="${id}"]`);
  if (!btn) return;
  const state = addButtonState(findProduct(id));
  btn.disabled = state.disabled;
  btn.textContent = state.label;
}

/* ---------- 5) ตะกร้าสินค้า ---------- */
function cartLines() {
  return Object.entries(cart).map(([key, qty]) => {
    const [id, ci] = key.split(":");
    const product = findProduct(id);
    return { key, product, color: product.colors[Number(ci)], qty };
  });
}

// คำนวณยอดทั้งหมด (ใช้ทั้งในตะกร้าและหน้าชำระเงิน)
function calcTotals() {
  const lines = cartLines();
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);

  let discount = 0;
  const c = COUPONS[couponCode];
  if (c && subtotal >= c.min) {
    discount = c.type === "percent" ? Math.round((subtotal * c.value) / 100) : c.value;
    if (c.max) discount = Math.min(discount, c.max); // เพดานส่วนลด
    discount = Math.min(discount, subtotal);         // ส่วนลดห้ามเกินยอดสินค้า
  }
  const afterDiscount = subtotal - discount;
  const shipping = count === 0 || afterDiscount >= FREE_SHIP_MIN ? 0 : SHIPPING_FEE;
  return { lines, count, subtotal, discount, afterDiscount, shipping, total: afterDiscount + shipping };
}

// open = เปิดตะกร้าทันที, silent = ไม่ต้องแสดงข้อความแจ้งเตือนด้านล่าง
function addToCart(id, ci, { open = false, silent = false } = {}) {
  const p = findProduct(id);
  if (inCartCount(id) >= p.stock) {
    toast(`${p.name} ครบจำนวนที่มีในสต็อกแล้ว`);
    return;
  }
  const key = `${id}:${ci}`;
  cart[key] = (cart[key] || 0) + 1;
  save();
  renderBadge();
  updateAddButton(id);
  if (open) openCart();
  else if (!silent) toast(`เพิ่ม ${p.name} สี${p.colors[ci].name} ลงตะกร้าแล้ว`);
}

function changeQty(key, step) {
  const id = key.split(":")[0];
  const p = findProduct(id);
  if (step > 0 && inCartCount(id) >= p.stock) return; // ห้ามเกินสต็อก
  const next = (cart[key] || 0) + step;
  if (next <= 0) delete cart[key];
  else cart[key] = next;
  afterCartChange(id);
}

function removeLine(key) {
  delete cart[key];
  afterCartChange(key.split(":")[0]);
}

function afterCartChange(id) {
  save();
  renderBadge();
  updateAddButton(id);
  keepFocus(renderCart);
}

// วาดตะกร้าใหม่แล้วคืนโฟกัสให้ปุ่มเดิม (คนใช้คีย์บอร์ดจะได้ไม่หลง)
function keepFocus(render) {
  const el = document.activeElement;
  const attr = el && ["data-inc", "data-dec", "data-remove"].find(a => el.hasAttribute(a));
  const selector = attr ? `[${attr}="${el.getAttribute(attr)}"]` : null;
  render();
  if (!selector) return;
  const again = document.querySelector(selector);
  if (again && !again.disabled) again.focus();
  else $("closeCart").focus();
}

// ตัวเลขบนไอคอนตะกร้า
let lastCount = null;
function renderBadge() {
  const { count } = calcTotals();
  // จำนวนเพิ่มขึ้น = ให้ตัวเลขเด้ง (ไม่เด้งตอนเปิดหน้าครั้งแรก)
  if (lastCount !== null && count > lastCount) animateOnce($("cartCount"), "bump");
  lastCount = count;
  $("cartCount").hidden = count === 0;
  $("cartCount").textContent = count > 99 ? "99+" : count;
  $("openCart").setAttribute("aria-label", count ? `ตะกร้าสินค้า มี ${count} ชิ้น` : "ตะกร้าสินค้า ยังว่าง");
}

function renderCart() {
  const t = calcTotals();
  $("drawerTitle").textContent = t.count ? `ตะกร้าสินค้า (${t.count})` : "ตะกร้าสินค้า";

  if (t.lines.length === 0) {
    $("cartList").innerHTML = `
      <li class="cart-empty">
        <p>ยังไม่มีสินค้าในตะกร้า</p>
        <button class="btn btn-secondary" type="button" data-close-cart>เลือกซื้อสินค้า</button>
      </li>`;
  } else {
    $("cartList").innerHTML = t.lines.map(l => {
      const label = `${l.product.name} สี${l.color.name}`;
      const full = inCartCount(l.product.id) >= l.product.stock;
      return `
        <li class="line">
          <div class="line-art">${ART.render(l.product.art, l.color.hex, l.product.artOptions)}</div>
          <div>
            <p class="line-name">${l.product.name}</p>
            <p class="line-color">สี${l.color.name}</p>
            <p class="line-price">${baht(l.product.price * l.qty)}</p>
            <div class="line-actions">
              <div class="stepper">
                <button type="button" data-dec="${l.key}" aria-label="ลดจำนวน ${label}">${icon("minus")}</button>
                <output aria-live="polite" aria-label="จำนวน ${label}">${l.qty}</output>
                <button type="button" data-inc="${l.key}" aria-label="เพิ่มจำนวน ${label}" ${full ? "disabled" : ""}>${icon("plus")}</button>
              </div>
              <button class="icon-btn remove-btn" type="button" data-remove="${l.key}" aria-label="ลบ ${label} ออกจากตะกร้า">${icon("trash")}</button>
            </div>
          </div>
        </li>`;
    }).join("");
  }

  // แถบส่งฟรี: เต็มเมื่อยอดหลังลดถึงเกณฑ์ (ขยับด้วย transform ไม่ใช้ width จะได้ลื่น)
  const left = FREE_SHIP_MIN - t.afterDiscount;
  $("shipMeter").hidden = t.count === 0;
  $("shipMeter").classList.toggle("is-done", left <= 0);
  $("shipText").textContent = left > 0 ? `ซื้อเพิ่มอีก ${baht(left)} เพื่อรับสิทธิ์ส่งฟรี` : "ได้รับสิทธิ์ส่งฟรีแล้ว";
  $("shipBar").style.transform = `scaleX(${Math.min(1, t.afterDiscount / FREE_SHIP_MIN)})`;

  // สรุปยอด
  // ตัวเลขยอดเงินค่อย ๆ นับขึ้น/ลง แทนการเปลี่ยนทันที
  tweenBaht($("sumSubtotal"), t.subtotal);
  tweenBaht($("sumDiscount"), t.discount, t.discount ? "−" : "");
  $("sumShipping").textContent = t.count && t.shipping === 0 ? "ฟรี" : baht(t.shipping);
  tweenBaht($("sumTotal"), t.total);
  tweenBaht($("payTotal"), t.total);
  $("cartFoot").hidden = t.count === 0;
  renderCouponMsg(t.subtotal);
}

// เปิด/ปิดตะกร้า (ใช้ <dialog> ได้ระบบกัน Tab หลุด + ปุ่ม Esc ฟรี)
const drawer = $("drawer");
function openCart() {
  setMenu(false);
  renderCart();
  if (!drawer.open) drawer.showModal();
}
function closeCart(after) {
  if (!drawer.open) { if (after) after(); return; }
  drawer.classList.add("is-closing");
  // รอแอนิเมชันเลื่อนออกจบก่อนค่อยปิดจริง
  // (ใช้ setTimeout ไม่ใช้ animationend เพราะถ้าผู้ใช้ปิดแอนิเมชัน event จะไม่เกิด)
  setTimeout(() => {
    drawer.classList.remove("is-closing");
    drawer.close();
    if (after) after();
  }, reduceMotion.matches ? 0 : 200);
}

// ข้อความแจ้งเตือนด้านล่าง
let toastTimer;
function toast(message) {
  $("toastText").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2400);
}

/* ---------- 6) คูปองส่วนลด ---------- */
function applyCoupon(raw) {
  const code = raw.trim().toUpperCase();
  if (!code) return;
  if (!COUPONS[code]) {
    couponError = `ไม่พบโค้ด ${code}`;
  } else {
    couponCode = code;
    couponError = "";
    save();
  }
  renderCart();
}

function renderCouponMsg(subtotal) {
  const msg = $("couponMsg");
  const c = COUPONS[couponCode];
  if (couponError) {
    msg.className = "coupon-msg is-bad";
    msg.innerHTML = `${icon("alert")}<span>${escapeHTML(couponError)}</span>`;
  } else if (!c) {
    msg.className = "coupon-msg";
    msg.innerHTML = "";
  } else if (subtotal < c.min) {
    msg.className = "coupon-msg is-bad";
    msg.innerHTML = `${icon("alert")}<span>โค้ด ${couponCode} ใช้ได้เมื่อซื้อครบ ${baht(c.min)}</span>
      <button class="link-btn" type="button" data-clear-coupon>เอาออก</button>`;
  } else {
    msg.className = "coupon-msg is-good";
    msg.innerHTML = `${icon("check")}<span>ใช้โค้ด ${couponCode} แล้ว · ${c.label}</span>
      <button class="link-btn" type="button" data-clear-coupon>เอาออก</button>`;
  }
}

/* ---------- 7) ชำระเงินจำลอง ---------- */
const checkout = $("checkout");
const form = $("checkoutForm");

// ตรวจข้อมูลในฟอร์ม คืนค่า true ถ้าถูกต้องทั้งหมด
function validate() {
  const data = Object.fromEntries(new FormData(form));
  const phone = (data.phone || "").replace(/[\s-]/g, ""); // ตัดช่องว่างและขีด
  const checks = {
    name: data.name.trim().length > 1,
    phone: /^0\d{8,9}$/.test(phone),   // ขึ้นต้นด้วย 0 ยาว 9-10 หลัก
    address: data.address.trim().length > 5,
  };
  for (const [name, ok] of Object.entries(checks)) {
    const field = form.elements[name];
    field.closest(".field").classList.toggle("has-error", !ok);
    field.setAttribute("aria-invalid", String(!ok));
  }
  const firstBad = Object.keys(checks).find(k => !checks[k]);
  if (firstBad) form.elements[firstBad].focus(); // พาไปช่องแรกที่ผิด
  return !firstBad;
}

// หมายเลขคำสั่งซื้อ เช่น LM-261202-4821
function makeOrderNo() {
  const d = new Date();
  const ymd = String(d.getFullYear()).slice(2) +
    String(d.getMonth() + 1).padStart(2, "0") +
    String(d.getDate()).padStart(2, "0");
  return `LM-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`;
}

form.addEventListener("submit", e => {
  e.preventDefault(); // ไม่ส่งข้อมูลไปไหนจริง ๆ
  if (!validate()) return;

  const t = calcTotals();
  const pay = new FormData(form).get("pay");
  const row = (label, value, cls = "") => `<div class="receipt-row ${cls}"><span>${label}</span><span>${value}</span></div>`;

  $("orderNo").textContent = makeOrderNo();
  $("receipt").innerHTML =
    t.lines.map(l => row(`${l.product.name} สี${l.color.name} × ${l.qty}`, baht(l.product.price * l.qty))).join("") +
    (t.discount ? row(`ส่วนลด ${couponCode}`, "−" + baht(t.discount)) : "") +
    row("ค่าจัดส่ง", t.shipping ? baht(t.shipping) : "ฟรี") +
    row("ยอดรวม", baht(t.total), "receipt-total") +
    `<p class="receipt-meta">ชำระโดย ${pay}</p>`;

  form.hidden = true;
  $("success").hidden = false;
  checkout.querySelector(".success .btn").focus();

  // ล้างตะกร้าหลังสั่งซื้อ
  cart = {};
  couponCode = "";
  couponError = "";
  save();
  renderBadge();
  renderProducts();
});

// ปิดหน้าต่างแล้วรีเซ็ตกลับเป็นขั้นที่ 1
checkout.addEventListener("close", () => {
  form.reset();
  form.hidden = false;
  $("success").hidden = true;
  form.querySelectorAll(".field").forEach(f => f.classList.remove("has-error"));
  form.querySelectorAll("[aria-invalid]").forEach(f => f.removeAttribute("aria-invalid"));
});
// คลิกนอกกรอบหน้าต่าง (พื้นมืด) = ปิด
// ต้องเช็กพิกัดด้วย เพราะคลิกโดนขอบใน (padding) ของ dialog ก็นับเป็นตัว dialog เหมือนกัน
function clickedBackdrop(dialog, e) {
  if (e.target !== dialog) return false;
  const r = dialog.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}
checkout.addEventListener("click", e => {
  if (clickedBackdrop(checkout, e) || e.target.closest("[data-close]")) checkout.close();
});

/* ---------- 7.5) การเคลื่อนไหวแบบ One UI ----------
   ทุกอย่างในส่วนนี้ปิดเองอัตโนมัติ ถ้าผู้ใช้ตั้งค่า "ลดการเคลื่อนไหว" ไว้ในเครื่อง */

// เล่นแอนิเมชัน CSS ครั้งเดียว (ถอดคลาสก่อน เพื่อให้เล่นซ้ำได้ทุกครั้ง)
function animateOnce(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth; // บังคับให้เบราว์เซอร์เริ่มแอนิเมชันใหม่
  el.classList.add(cls);
}

// ตัวเลขเงินค่อย ๆ นับจากค่าเดิมไปค่าใหม่ (ใช้ในสรุปยอดตะกร้า)
function tweenBaht(el, to, prefix = "") {
  const from = el._value ?? to; // ครั้งแรกไม่ต้องนับ
  el._value = to;
  cancelAnimationFrame(el._raf);
  if (reduceMotion.matches || from === to) { el.textContent = prefix + baht(to); return; }
  const start = performance.now(), duration = 450;
  const step = now => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3); // เร็วตอนต้น ช้าตอนท้าย
    el.textContent = prefix + baht(Math.round(from + (to - from) * eased));
    if (t < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

// ของที่ค่อย ๆ โผล่ขึ้นตอนเลื่อนมาถึง (การ์ดสินค้า, การ์ดหมวด)
const revealObserver = "IntersectionObserver" in window
  ? new IntersectionObserver(entries => {
      entries.filter(e => e.isIntersecting).forEach((e, i) => {
        e.target.style.setProperty("--delay", `${Math.min(i, 5) * 60}ms`); // โผล่ตามกันทีละใบ (สูงสุด 6 ใบ)
        e.target.classList.add("is-in");
        revealObserver.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" })
  : null;
function reveal(elements) {
  if (!revealObserver || reduceMotion.matches) return;
  elements.forEach(el => {
    el.classList.add("reveal");
    revealObserver.observe(el);
  });
}

// Ripple: วงคลื่นกระจายจากจุดที่กด (เหมือนปุ่มใน One UI / Android)
const RIPPLE_TARGETS = ".btn, .icon-btn, .tab, .round-btn, .cat-card, .stepper button, .pay-option";
document.addEventListener("pointerdown", e => {
  if (reduceMotion.matches || e.button !== 0) return;
  const el = e.target.closest(RIPPLE_TARGETS);
  if (!el || el.disabled) return;
  const r = el.getBoundingClientRect();
  const size = Math.hypot(r.width, r.height) * 2; // ใหญ่พอให้คลุมทั้งปุ่มไม่ว่ากดตรงไหน
  const wave = document.createElement("span");
  wave.className = "ripple";
  wave.setAttribute("aria-hidden", "true");
  wave.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  el.appendChild(wave);
  setTimeout(() => wave.remove(), 650);
});

// Parallax ของแบนเนอร์ (มือถือ / นาฬิกา / ทีวี)
// - แบนเนอร์ติดอยู่กับที่ แล้วเนื้อหาด้านล่าง (#overHero) เลื่อนขึ้นมาปิด
// - ยิ่งโดนปิดมาก ค่า --scroll ยิ่งเข้าใกล้ 1 → แบนเนอร์ย่อ มืดลง ตัวหนังสือจาง (ดู style.css)
// - ขยับเมาส์: ตัวเครื่องเอียงตามเมาส์เล็กน้อย (ค่า --mx, --my -1 → 1)

// ตำแหน่งที่แบนเนอร์จะ "ติด": ใต้แถบบน ถ้าแบนเนอร์สูงกว่าจอ (มือถือ)
// ให้เลื่อนจนเห็นขอบล่างก่อนค่อยติด ไม่งั้นปุ่มด้านล่างจะโดนปิดจนกดไม่ได้
function setHeroStickTop() {
  const heroEl = $("hero");
  const headerH = document.querySelector(".site-header").offsetHeight;
  heroEl.style.top = Math.min(headerH, window.innerHeight - heroEl.offsetHeight) + "px";
}
window.addEventListener("resize", setHeroStickTop);
window.addEventListener("load", setHeroStickTop); // ฟอนต์โหลดเสร็จแล้วความสูงอาจเปลี่ยน

function setupParallax() {
  if (reduceMotion.matches) return;
  const heroEl = $("hero");
  const sheet = $("overHero");
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { // อัปเดตไม่เกินเฟรมละครั้ง เครื่องช้าก็ยังลื่น
      ticking = false;
      const hero = heroEl.getBoundingClientRect();
      const buffer = parseFloat(getComputedStyle(sheet).marginTop) || 0; // ระยะฟรี (--free-scroll ใน CSS)
      // gap = ระยะห่างระหว่างขอบล่างแบนเนอร์กับขอบบนแผ่นเนื้อหา
      //   gap = buffer → ยังไม่เริ่มเลื่อน, gap = 0 → ระยะฟรีหมดพอดี, gap ติดลบ → แผ่นเริ่มทับแบนเนอร์
      const gap = sheet.getBoundingClientRect().top - hero.bottom;
      const free = buffer ? Math.min(1, Math.max(0, 1 - gap / buffer)) : 1;   // 0 → 1 ระหว่างระยะฟรี
      const cover = Math.min(1, Math.max(0, -gap / hero.height));            // 0 → 1 ระหว่างโดนทับ
      heroEl.style.setProperty("--free", free.toFixed(3));
      heroEl.style.setProperty("--scroll", cover.toFixed(3));
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ขยับตามเมาส์เฉพาะเครื่องที่มีเมาส์ (มือถือไม่มี)
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    heroEl.addEventListener("pointermove", e => {
      const r = heroEl.getBoundingClientRect();
      heroEl.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      heroEl.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    });
    heroEl.addEventListener("pointerleave", () => {
      heroEl.style.setProperty("--mx", 0);
      heroEl.style.setProperty("--my", 0);
    });
  }
}

/* ---------- 7.6) แผงค้นหาด้านบน (สไลด์ลงมา + ผลลัพธ์ทันทีระหว่างพิมพ์) ---------- */
const searchPanel = $("searchPanel");
const POPULAR_TERMS = ["Lumen", "นาฬิกา", "หูฟัง", "แล็ปท็อป", "ทีวี", "ชาร์จ"]; // คำค้นยอดนิยม (แก้ได้)

function setSearch(open) {
  if (open === !searchPanel.hidden) return;
  setMenu(false);
  searchPanel.hidden = !open;
  $("searchScrim").hidden = !open;
  $("searchBtn").setAttribute("aria-expanded", String(open));
  if (open) {
    animateOnce(searchPanel, "is-open"); // เล่นแอนิเมชันสไลด์ทุกครั้งที่เปิด
    renderSearchResults();
    $("headerSearch").focus();
  } else if (searchPanel.contains(document.activeElement)) {
    $("searchBtn").focus(); // ปิดแล้วคืนโฟกัสให้ปุ่มแว่นขยาย
  }
}

// ทำตัวหนังสือส่วนที่ตรงกับคำค้นให้เป็นสีเน้น
function highlight(name, q) {
  const i = name.toLowerCase().indexOf(q.toLowerCase());
  if (!q || i < 0) return escapeHTML(name);
  return escapeHTML(name.slice(0, i)) + `<mark>${escapeHTML(name.slice(i, i + q.length))}</mark>` + escapeHTML(name.slice(i + q.length));
}

function renderSearchResults() {
  const q = $("headerSearch").value.trim();
  const box = $("searchResults");
  if (!q) {
    box.innerHTML = `
      <p class="search-label">คำค้นยอดนิยม</p>
      <div class="search-chips">${POPULAR_TERMS.map(t => `<button class="tab" type="button" data-term="${t}">${t}</button>`).join("")}</div>`;
    return;
  }
  const found = PRODUCTS.filter(p => matchesText(p, q));
  if (!found.length) {
    box.innerHTML = `<p class="search-empty">ไม่พบสินค้าที่ตรงกับ “${escapeHTML(q)}”</p>`;
    return;
  }
  box.innerHTML = `
    <p class="search-label">พบ ${found.length} รายการ</p>
    <ul class="result-list">${found.slice(0, 5).map(p => `
      <li>
        <button class="result-item" type="button" data-result="${p.id}">
          <span class="result-art">${ART.render(p.art, p.colors[chosenColor[p.id] || 0].hex, p.artOptions)}</span>
          <span><strong>${highlight(p.name, q)}</strong><small>${catName(p.category)} · ${p.spec}</small></span>
          <span class="result-price">${baht(p.price)}</span>
        </button>
      </li>`).join("")}
    </ul>
    ${found.length > 5 ? `<button class="btn btn-secondary search-all" type="button" data-search-all>ดูผลทั้งหมด ${found.length} รายการ</button>` : ""}`;
}

// ใช้คำค้นกับรายการสินค้าทั้งหมด แล้วเลื่อนลงไปดู
function showAllResults() {
  const q = $("headerSearch").value.trim();
  filters.text = q;
  $("search").value = q;
  setSearch(false);
  goToCategory("all");
}

/* ---------- 7.7) หน้าต่างรายละเอียดสินค้า ---------- */
const detail = $("detail");
let detailId = null; // รหัสสินค้าที่เปิดดูอยู่

function openDetail(id) {
  setSearch(false);
  detailId = id;
  const p = findProduct(id);
  const info = DETAILS[id] || { about: p.spec, specs: [] };
  const c = p.colors[chosenColor[id] || 0];

  $("detailArt").innerHTML = ART.render(p.art, c.hex, p.artOptions, `${p.name} สี${c.name}`);
  $("detailSwatches").innerHTML = swatchesHTML(p);
  $("detailSwatches").setAttribute("aria-label", `เลือกสี ${p.name}`);
  $("detailColor").textContent = "สี" + c.name;
  $("detailCat").textContent = catName(p.category);
  $("detailName").textContent = p.name;
  $("detailAbout").textContent = info.about;
  $("detailRating").innerHTML = ratingHTML(p);
  $("detailPrice").innerHTML = priceHTML(p);
  $("detailSave").innerHTML = notesHTML(p);
  $("detailSpecs").innerHTML = info.specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  $("detailBuyPrice").textContent = baht(p.price);
  updateDetailButton();

  if (!detail.open) detail.showModal();
  detail.querySelector(".detail-inner").scrollTop = 0;
  detail.querySelector(".detail-info").scrollTop = 0;
}

function updateDetailButton() {
  if (!detailId) return;
  const state = addButtonState(findProduct(detailId));
  $("detailAdd").disabled = state.disabled;
  $("detailAdd").textContent = state.label;
}

function closeDetail() {
  if (!detail.open) return;
  detail.classList.add("is-closing");
  // รอแอนิเมชันปิดจบก่อน (ใช้ setTimeout เผื่อผู้ใช้ปิดแอนิเมชันไว้)
  setTimeout(() => {
    detail.classList.remove("is-closing");
    detail.close();
  }, reduceMotion.matches ? 0 : 280);
}

// ใส่ตะกร้าจากหน้ารายละเอียด: บอกผลบนปุ่มเอง (ข้อความแจ้งเตือนด้านล่างจะโดนหน้าต่างบัง)
function addFromDetail() {
  const before = inCartCount(detailId);
  addToCart(detailId, chosenColor[detailId] || 0, { silent: true });
  if (inCartCount(detailId) > before) {
    $("detailAdd").innerHTML = `${icon("check")} เพิ่มลงตะกร้าแล้ว`;
    setTimeout(updateDetailButton, 1400);
  }
}

/* ---------- 8) ผูกปุ่มและเริ่มต้นหน้า ---------- */

// ลิงก์หมวด (เมนู/การ์ดหมวด/ท้ายหน้า): ใช้ event delegation ผูกครั้งเดียวทั้งหน้า
document.addEventListener("click", e => {
  const link = e.target.closest('a[href^="#cat-"]');
  if (!link) return;
  e.preventDefault();
  setMenu(false);
  goToCategory(link.getAttribute("href").slice(5));
});
window.addEventListener("hashchange", applyHash);

// เมนูมือถือ + ค้นหา
$("menuBtn").addEventListener("click", () => setMenu($("mobileMenu").hidden));
// แผงค้นหา: ปุ่มแว่นขยายเปิด/ปิด, พิมพ์แล้วผลขึ้นทันที, Enter = ดูผลทั้งหมด
$("searchBtn").addEventListener("click", () => setSearch(searchPanel.hidden));
$("searchClose").addEventListener("click", () => setSearch(false));
$("searchScrim").addEventListener("click", () => setSearch(false));
$("headerSearch").addEventListener("input", renderSearchResults);
$("headerSearch").addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.value.trim()) { e.preventDefault(); showAllResults(); }
});
$("searchResults").addEventListener("click", e => {
  const term = e.target.closest("[data-term]");
  if (term) { $("headerSearch").value = term.dataset.term; renderSearchResults(); $("headerSearch").focus(); }
  const item = e.target.closest("[data-result]");
  if (item) openDetail(item.dataset.result);
  if (e.target.closest("[data-search-all]")) showAllResults();
});

document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!searchPanel.hidden) setSearch(false);
  if (!$("mobileMenu").hidden) {
    setMenu(false);
    $("menuBtn").focus();
  }
});

// สไลด์
$("heroPrev").addEventListener("click", () => { showSlide(hero.index - 1); startAuto(); });
$("heroNext").addEventListener("click", () => { showSlide(hero.index + 1); startAuto(); });
$("heroPause").addEventListener("click", () => setPaused(!hero.paused));
$("heroDots").addEventListener("click", e => {
  const dot = e.target.closest("[data-slide]");
  if (dot) { showSlide(Number(dot.dataset.slide)); startAuto(); }
});
// หยุดชั่วคราวเมื่อเมาส์ชี้หรือโฟกัสอยู่ในแบนเนอร์ (อ่านทัน กดทัน)
const holdHero = holding => { hero.holding = holding; startAuto(); };
$("hero").addEventListener("mouseenter", () => holdHero(true));
$("hero").addEventListener("mouseleave", () => holdHero(false));
$("hero").addEventListener("focusin", () => holdHero(true));
$("hero").addEventListener("focusout", e => { if (!$("hero").contains(e.relatedTarget)) holdHero(false); });
$("heroTrack").addEventListener("click", e => {
  const buy = e.target.closest("[data-buy]");
  if (buy) addToCart(buy.dataset.buy, Number(buy.dataset.color), { open: true });

  // "ดูรายละเอียด": เปิดหน้ารายละเอียดเป็นสีเดียวกับในแบนเนอร์
  const more = e.target.closest("[data-detail]");
  if (more) {
    pickColor(more.dataset.detail, Number(more.dataset.color) || 0);
    openDetail(more.dataset.detail);
  }
});

// ตัวกรอง
$("tabs").addEventListener("click", e => {
  const tab = e.target.closest("[data-cat]");
  if (tab) goToCategory(tab.dataset.cat, false);
});
$("search").addEventListener("input", e => { filters.text = e.target.value; renderProducts(); });
$("sort").addEventListener("change", e => { filters.sort = e.target.value; renderProducts(); });

// การ์ดสินค้า: เลือกสี / ใส่ตะกร้า / เปิดรายละเอียด (กดภาพหรือ "ดูสเปก")
$("grid").addEventListener("click", e => {
  const sw = e.target.closest("[data-swatch]");
  if (sw) { pickColor(sw.dataset.swatch, Number(sw.dataset.index)); return; }
  const add = e.target.closest("[data-add]");
  if (add) addToCart(add.dataset.add, chosenColor[add.dataset.add] || 0);
  const more = e.target.closest("[data-detail]");
  if (more) openDetail(more.dataset.detail);
});
// ภาพสินค้าเป็น "ปุ่ม" ด้วย: กด Enter หรือ Space บนคีย์บอร์ดก็เปิดได้
$("grid").addEventListener("keydown", e => {
  const art = e.target.closest(".card-art[data-detail]");
  if (art && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openDetail(art.dataset.detail); }
});

// หน้าต่างรายละเอียด
detail.addEventListener("click", e => {
  if (clickedBackdrop(detail, e) || e.target.closest("[data-close-detail]")) { closeDetail(); return; }
  const sw = e.target.closest("[data-swatch]");
  if (sw) pickColor(sw.dataset.swatch, Number(sw.dataset.index));
});
detail.addEventListener("cancel", e => { e.preventDefault(); closeDetail(); }); // ปุ่ม Esc / ปุ่มย้อนกลับมือถือ
$("detailAdd").addEventListener("click", addFromDetail);

// ตะกร้า
$("openCart").addEventListener("click", openCart);
$("closeCart").addEventListener("click", () => closeCart());
drawer.addEventListener("cancel", e => { e.preventDefault(); closeCart(); }); // ปุ่ม Esc
drawer.addEventListener("click", e => {
  if (clickedBackdrop(drawer, e) || e.target.closest("[data-close-cart]")) closeCart(); // คลิกพื้นมืดด้านนอก
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.inc) changeQty(btn.dataset.inc, 1);
  if (btn.dataset.dec) changeQty(btn.dataset.dec, -1);
  if (btn.dataset.remove) removeLine(btn.dataset.remove);
  if (btn.hasAttribute("data-clear-coupon")) {
    couponCode = "";
    couponError = "";
    save();
    renderCart();
    $("couponInput").focus();
  }
});
$("couponForm").addEventListener("submit", e => {
  e.preventDefault();
  applyCoupon($("couponInput").value);
  if (!couponError) $("couponInput").value = "";
});
$("couponInput").addEventListener("input", () => {
  if (couponError) { couponError = ""; renderCouponMsg(calcTotals().subtotal); }
});
$("checkoutBtn").addEventListener("click", () => closeCart(() => checkout.showModal()));

// เริ่มต้น
renderNav();
renderHero();
renderTabs();
renderProducts();
renderBadge();
applyHash();
startAuto();
setHeroStickTop();
setupParallax();
$("heroPause").setAttribute("aria-label", hero.paused ? "เลื่อนอัตโนมัติต่อ" : "หยุดเลื่อนอัตโนมัติ");
$("heroPause").querySelector("use").setAttribute("href", hero.paused ? "#i-play" : "#i-pause");
