/* =========================================================
   app.js — การทำงานของร้านค้า
   แบ่งเป็นส่วน ๆ:
   1) ตัวแปรสถานะ + บันทึกลงเครื่อง (localStorage)
   2) ฟังก์ชันช่วย (จัดรูปแบบเงิน, หาสินค้า)
   3) แสดงรายการสินค้า + ค้นหา/กรอง/เรียง
   4) ตะกร้าสินค้า (เพิ่ม ลด ลบ คำนวณยอด)
   5) คูปองส่วนลด
   6) หน้าต่างชำระเงินจำลอง
   ข้อมูลสินค้า/คูปอง/ค่าส่ง อยู่ในไฟล์ products.js
   ========================================================= */

/* ---------- 1) สถานะของหน้า ---------- */
// ชื่อคีย์ที่ใช้เก็บใน localStorage (เก็บไว้ในเบราว์เซอร์ของผู้ใช้เท่านั้น)
const CART_KEY = "lamun-cart";
const COUPON_KEY = "lamun-coupon";

// ตะกร้าเก็บเป็นออบเจกต์ { รหัสสินค้า: จำนวน } เช่น { p01: 2, p03: 1 }
let cart = loadJSON(CART_KEY, {});
// โค้ดส่วนลดที่ใช้อยู่ ("" = ไม่มี)
let couponCode = localStorage.getItem(COUPON_KEY) || "";

// ตัวกรองที่ผู้ใช้เลือกอยู่
const filters = { text: "", category: "ทั้งหมด", sort: "popular" };

// อ่าน JSON จาก localStorage แบบปลอดภัย (ถ้าข้อมูลเสียจะคืนค่าเริ่มต้น)
function loadJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

// บันทึกตะกร้าและคูปองทุกครั้งที่มีการเปลี่ยน → รีเฟรชหน้าแล้วของยังอยู่
function save() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  localStorage.setItem(COUPON_KEY, couponCode);
}

/* ---------- 2) ฟังก์ชันช่วย ---------- */
// แปลงตัวเลขเป็นรูปแบบเงินบาท เช่น 1250 → "฿1,250"
const baht = n => "฿" + n.toLocaleString("th-TH");

// หาสินค้าจากรหัส
const findProduct = id => PRODUCTS.find(p => p.id === id);

// ย่อการเรียก document.getElementById
const $ = id => document.getElementById(id);

/* ---------- 3) แสดงรายการสินค้า ---------- */

// สร้างปุ่มหมวดหมู่จากข้อมูลสินค้า (เพิ่มหมวดใหม่ใน products.js แล้วปุ่มจะขึ้นเอง)
function renderCategories() {
  const cats = ["ทั้งหมด", ...new Set(PRODUCTS.map(p => p.category))];
  $("cats").innerHTML = cats
    .map(c => `<button class="cat" data-cat="${c}" aria-pressed="${c === filters.category}">${c}</button>`)
    .join("");
}

// คืนรายการสินค้าที่ผ่านตัวกรอง + เรียงลำดับแล้ว
function getVisibleProducts() {
  const text = filters.text.trim().toLowerCase();
  let list = PRODUCTS.filter(p =>
    (filters.category === "ทั้งหมด" || p.category === filters.category) &&
    (text === "" || p.name.toLowerCase().includes(text) || p.category.includes(text))
  );

  // เรียงลำดับ (ใช้ [...list] เพื่อไม่ให้ไปแก้ลำดับของ PRODUCTS ตัวจริง)
  const sorters = {
    "popular":    (a, b) => b.sold - a.sold,
    "price-asc":  (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    "name":       (a, b) => a.name.localeCompare(b.name, "th"),
  };
  return [...list].sort(sorters[filters.sort]);
}

// วาดการ์ดสินค้าลงใน #grid
function renderProducts() {
  const list = getVisibleProducts();
  $("resultCount").textContent = `พบสินค้า ${list.length} รายการ`;

  if (list.length === 0) {
    $("grid").innerHTML = `<p class="empty">ไม่พบสินค้าที่ค้นหา ลองคำอื่นดูนะ</p>`;
    return;
  }

  $("grid").innerHTML = list.map(p => {
    const inCart = cart[p.id] || 0;
    const soldOut = p.stock === 0;
    const full = inCart >= p.stock; // ใส่ตะกร้าครบจำนวนสต็อกแล้ว
    // ถ้ามีรูปจริงให้ใช้ <img> ถ้าไม่มีใช้ emoji แทน
    const pic = p.image
      ? `<img src="${p.image}" alt="${p.name}" loading="lazy">`
      : `<span class="emoji" aria-hidden="true">${p.emoji}</span>`;
    // ป้ายมุมการ์ด: หมด / ลดราคา / เหลือน้อย
    let tag = "";
    if (soldOut) tag = `<span class="tag tag-out">สินค้าหมด</span>`;
    else if (p.oldPrice) tag = `<span class="tag tag-sale">-${Math.round((1 - p.price / p.oldPrice) * 100)}%</span>`;
    else if (p.stock <= 5) tag = `<span class="tag tag-low">เหลือ ${p.stock} ชิ้น</span>`;

    return `
      <article class="product${soldOut ? " is-out" : ""}">
        <div class="pic" style="--tile:${p.color}">${pic}${tag}</div>
        <div class="info">
          <span class="cat-label">${p.category}</span>
          <h3>${p.name}</h3>
          <div class="meta">★ ${p.rating.toFixed(1)} · ขายแล้ว ${p.sold}</div>
          <div class="price">
            ${baht(p.price)}
            ${p.oldPrice ? `<s>${baht(p.oldPrice)}</s>` : ""}
          </div>
          <button class="btn add" data-add="${p.id}" ${soldOut || full ? "disabled" : ""}>
            ${soldOut ? "สินค้าหมด" : full ? "ครบจำนวนในสต็อก" : inCart ? `เพิ่มอีก (${inCart} ในตะกร้า)` : "ใส่ตะกร้า"}
          </button>
        </div>
      </article>`;
  }).join("");
}

/* ---------- 4) ตะกร้าสินค้า ---------- */

// เปลี่ยนจำนวนสินค้าในตะกร้า (change = +1 หรือ -1)
function changeQty(id, change) {
  const p = findProduct(id);
  const next = (cart[id] || 0) + change;
  if (next <= 0) delete cart[id];               // เหลือ 0 = ลบออก
  else cart[id] = Math.min(next, p.stock);      // ห้ามเกินสต็อก
  save();
  renderAll();
}

// ลบสินค้าออกจากตะกร้าทั้งรายการ
function removeItem(id) {
  delete cart[id];
  save();
  renderAll();
}

// คำนวณยอดทั้งหมด (แยกเป็นฟังก์ชันเดียว จะได้ใช้ทั้งในตะกร้าและหน้าชำระเงิน)
function calcTotals() {
  const lines = Object.entries(cart).map(([id, qty]) => ({ product: findProduct(id), qty }));
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.qty, 0);

  // ส่วนลดจากคูปอง
  let discount = 0;
  const c = COUPONS[couponCode];
  if (c && subtotal >= c.min) {
    discount = c.type === "percent" ? Math.round(subtotal * c.value / 100) : c.value;
    discount = Math.min(discount, subtotal); // ส่วนลดห้ามเกินยอดสินค้า
  }

  // ค่าส่ง: ไม่มีของ = 0, ยอดหลังลดถึงเกณฑ์ = ส่งฟรี
  const afterDiscount = subtotal - discount;
  const shipping = count === 0 || afterDiscount >= FREE_SHIP_MIN ? 0 : SHIPPING_FEE;

  return { lines, count, subtotal, discount, shipping, total: afterDiscount + shipping };
}

// วาดตะกร้าในลิ้นชัก + ตัวเลขบนปุ่มตะกร้า
function renderCart() {
  const t = calcTotals();
  $("cartCount").textContent = t.count;

  if (t.lines.length === 0) {
    $("cartList").innerHTML = `<li class="empty">ตะกร้ายังว่างอยู่<br>เลือกสินค้าที่ชอบได้เลย</li>`;
  } else {
    $("cartList").innerHTML = t.lines.map(({ product: p, qty }) => `
      <li class="line">
        <div class="line-pic" style="--tile:${p.color}" aria-hidden="true">${p.emoji}</div>
        <div class="line-info">
          <strong>${p.name}</strong>
          <span>${baht(p.price)} × ${qty} = ${baht(p.price * qty)}</span>
          <div class="stepper">
            <button class="btn" data-dec="${p.id}" aria-label="ลดจำนวน ${p.name}">−</button>
            <span aria-live="polite">${qty}</span>
            <button class="btn" data-inc="${p.id}" aria-label="เพิ่มจำนวน ${p.name}" ${qty >= p.stock ? "disabled" : ""}>+</button>
            <button class="btn btn-ghost remove" data-remove="${p.id}">ลบ</button>
          </div>
        </div>
      </li>`).join("");
  }

  // ยอดสรุป
  $("sumSubtotal").textContent = baht(t.subtotal);
  $("sumDiscount").textContent = "-" + baht(t.discount);
  $("sumShipping").textContent = t.shipping === 0 && t.count > 0 ? "ส่งฟรี" : baht(t.shipping);
  $("sumTotal").textContent = baht(t.total);
  $("payTotal").textContent = baht(t.total);

  // ข้อความบอกว่าอีกเท่าไรจะส่งฟรี (กระตุ้นยอดขาย)
  const left = FREE_SHIP_MIN - (t.subtotal - t.discount);
  $("shipHint").textContent = t.count > 0 && left > 0 ? `ซื้อเพิ่มอีก ${baht(left)} ส่งฟรี!` : "";

  $("checkoutBtn").disabled = t.count === 0;
  $("cartFoot").hidden = t.count === 0;
  renderCouponMsg(t.subtotal);
}

// เรียกทุกครั้งที่ข้อมูลเปลี่ยน ให้หน้าจออัปเดตตรงกัน
function renderAll() {
  renderProducts();
  renderCart();
}

// เปิด/ปิดลิ้นชักตะกร้า
function openCart() {
  $("drawer").classList.add("open");
  $("drawer").setAttribute("aria-hidden", "false");
  $("drawer").inert = false;
  $("overlay").hidden = false;
  document.body.style.overflow = "hidden"; // ล็อกไม่ให้หน้าหลังเลื่อน
  $("closeCart").focus();
}
function closeCart() {
  $("drawer").classList.remove("open");
  $("drawer").setAttribute("aria-hidden", "true");
  $("drawer").inert = true; // กันไม่ให้กด Tab เข้าไปในลิ้นชักที่ซ่อนอยู่
  $("overlay").hidden = true;
  document.body.style.overflow = "";
}

// ข้อความเด้งมุมจอ
let toastTimer;
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1800);
}

/* ---------- 5) คูปองส่วนลด ---------- */
function applyCoupon(raw) {
  const code = raw.trim().toUpperCase();
  if (!code) return;
  if (!COUPONS[code]) {
    $("couponMsg").textContent = "ไม่พบโค้ดนี้";
    $("couponMsg").className = "coupon-msg bad";
    return;
  }
  couponCode = code;
  save();
  renderCart();
}

// แสดงสถานะคูปองใต้ช่องกรอก
function renderCouponMsg(subtotal) {
  const c = COUPONS[couponCode];
  const msg = $("couponMsg");
  if (!c) { msg.textContent = ""; return; }
  if (subtotal < c.min) {
    msg.textContent = `${couponCode}: ต้องซื้อครบ ${baht(c.min)} ก่อน`;
    msg.className = "coupon-msg bad";
  } else {
    msg.innerHTML = `ใช้โค้ด <b>${couponCode}</b> แล้ว (${c.label}) <button class="link" id="clearCoupon">ยกเลิก</button>`;
    msg.className = "coupon-msg good";
  }
}

/* ---------- 6) ชำระเงินจำลอง ---------- */
const dialog = $("checkout");
const form = $("checkoutForm");

// ตรวจข้อมูลในฟอร์ม คืนค่า true ถ้าถูกต้องทั้งหมด
function validate() {
  const data = Object.fromEntries(new FormData(form));
  const phone = (data.phone || "").replace(/[\s-]/g, ""); // ตัดช่องว่างและขีดออก
  const checks = {
    name: data.name.trim().length > 1,
    phone: /^0\d{8,9}$/.test(phone),   // ขึ้นต้นด้วย 0 และยาว 9-10 หลัก
    address: data.address.trim().length > 5,
  };
  // โชว์/ซ่อนข้อความผิดพลาดใต้แต่ละช่อง
  for (const [name, ok] of Object.entries(checks)) {
    form.querySelector(`.err[data-for="${name}"]`).classList.toggle("show", !ok);
    form.elements[name].setAttribute("aria-invalid", String(!ok));
  }
  // โฟกัสช่องแรกที่ผิด
  const firstBad = Object.keys(checks).find(k => !checks[k]);
  if (firstBad) form.elements[firstBad].focus();
  return !firstBad;
}

// สร้างหมายเลขคำสั่งซื้อ เช่น LM-251202-4821
function makeOrderNo() {
  const d = new Date();
  const ymd = String(d.getFullYear()).slice(2) +
    String(d.getMonth() + 1).padStart(2, "0") +
    String(d.getDate()).padStart(2, "0");
  return `LM-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`;
}

form.addEventListener("submit", e => {
  e.preventDefault(); // ไม่ส่งฟอร์มไปไหนจริง ๆ
  if (!validate()) return;

  const t = calcTotals();
  const pay = new FormData(form).get("pay");

  // ใบสรุปคำสั่งซื้อ
  $("orderNo").textContent = makeOrderNo();
  $("receipt").innerHTML = `
    <ul>${t.lines.map(l => `<li><span>${l.product.name} × ${l.qty}</span><span>${baht(l.product.price * l.qty)}</span></li>`).join("")}</ul>
    ${t.discount ? `<p><span>ส่วนลด</span><span>-${baht(t.discount)}</span></p>` : ""}
    <p><span>ค่าจัดส่ง</span><span>${t.shipping ? baht(t.shipping) : "ส่งฟรี"}</span></p>
    <p class="total"><span>ยอดรวม</span><span>${baht(t.total)}</span></p>
    <p class="muted">ชำระโดย: ${pay}</p>`;

  form.hidden = true;
  $("success").hidden = false;

  // ล้างตะกร้าหลังสั่งซื้อ
  cart = {};
  couponCode = "";
  save();
  renderAll();
});

// เมื่อปิดหน้าต่าง: รีเซ็ตกลับเป็นขั้นที่ 1
dialog.addEventListener("close", () => {
  form.reset();
  form.hidden = false;
  $("success").hidden = true;
  form.querySelectorAll(".err").forEach(el => el.classList.remove("show"));
});

/* ---------- ผูกเหตุการณ์ (event) กับปุ่มต่าง ๆ ---------- */

// ช่องค้นหา: กรองทันทีที่พิมพ์
$("search").addEventListener("input", e => {
  filters.text = e.target.value;
  renderProducts();
});

// เลือกการเรียงลำดับ
$("sort").addEventListener("change", e => {
  filters.sort = e.target.value;
  renderProducts();
});

// กดปุ่มหมวดหมู่ (ใช้ event delegation: ผูกที่กล่องแม่ครั้งเดียว)
$("cats").addEventListener("click", e => {
  const btn = e.target.closest("[data-cat]");
  if (!btn) return;
  filters.category = btn.dataset.cat;
  renderCategories();
  renderProducts();
});

// กด "ใส่ตะกร้า" บนการ์ดสินค้า
$("grid").addEventListener("click", e => {
  const btn = e.target.closest("[data-add]");
  if (!btn) return;
  changeQty(btn.dataset.add, 1);
  toast(`เพิ่ม "${findProduct(btn.dataset.add).name}" ลงตะกร้าแล้ว`);
  // ขยับปุ่มตะกร้าให้รู้ว่ามีของเข้า
  $("openCart").classList.remove("bump");
  void $("openCart").offsetWidth; // บังคับให้เบราว์เซอร์เริ่มแอนิเมชันใหม่
  $("openCart").classList.add("bump");
});

// ปุ่ม + − ลบ ในตะกร้า
$("cartList").addEventListener("click", e => {
  const t = e.target.closest("button");
  if (!t) return;
  if (t.dataset.inc) changeQty(t.dataset.inc, 1);
  if (t.dataset.dec) changeQty(t.dataset.dec, -1);
  if (t.dataset.remove) removeItem(t.dataset.remove);
});

// คูปอง
$("couponForm").addEventListener("submit", e => {
  e.preventDefault();
  applyCoupon($("couponInput").value);
  $("couponInput").value = "";
});
$("couponMsg").addEventListener("click", e => {
  if (e.target.id === "clearCoupon") {
    couponCode = "";
    save();
    renderCart();
  }
});

// เปิด/ปิดตะกร้า
$("openCart").addEventListener("click", openCart);
$("closeCart").addEventListener("click", closeCart);
$("overlay").addEventListener("click", closeCart);
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && $("drawer").classList.contains("open")) closeCart();
});

// ไปหน้าชำระเงิน
$("checkoutBtn").addEventListener("click", () => {
  closeCart();
  dialog.showModal();
});
// ปุ่มที่มี data-close ในหน้าต่างชำระเงิน = ปิดหน้าต่าง
dialog.addEventListener("click", e => {
  if (e.target.closest("[data-close]")) dialog.close();
});

/* ---------- เริ่มต้นหน้า ---------- */
// ลบสินค้าที่อาจถูกลบออกจาก products.js ไปแล้วแต่ยังค้างในตะกร้าเก่า
for (const id of Object.keys(cart)) {
  if (!findProduct(id)) delete cart[id];
}
$("drawer").inert = true;
renderCategories();
renderAll();
