/* =========================================================
   products.js — ข้อมูลทั้งหมดของร้าน LAMUN (ร้านสมมติ)
   อยากเพิ่ม/ลบ/แก้สินค้า หมวด คูปอง หรือแบนเนอร์ แก้ที่ไฟล์นี้ไฟล์เดียว

   หมายเหตุ: LAMUN เป็นแบรนด์สมมติ ชื่อรุ่นทั้งหมดตั้งขึ้นเอง
   ห้ามใช้ชื่อ/โลโก้ของแบรนด์จริง (เช่น Samsung) เพราะจะกลายเป็นการแอบอ้าง
   ========================================================= */

/* ---------- หมวดหมู่สินค้า ----------
   id   = รหัสหมวด (ใช้ในลิงก์ เช่น #cat-phone)
   name = ชื่อที่แสดงบนเว็บ
   ลำดับในอาร์เรย์ = ลำดับในเมนู */
const CATEGORIES = [
  { id: "phone",  name: "มือถือ" },
  { id: "tablet", name: "แท็บเล็ต" },
  { id: "watch",  name: "นาฬิกา" },
  { id: "audio",  name: "หูฟัง" },
  { id: "laptop", name: "แล็ปท็อป" },
  { id: "tv",     name: "ทีวี" },
  { id: "acc",    name: "อุปกรณ์เสริม" },
];

/* ---------- สินค้า ----------
   id         รหัสสินค้า (ห้ามซ้ำ)
   name       ชื่อรุ่น
   category   รหัสหมวด (ต้องตรงกับ id ใน CATEGORIES)
   art        แบบภาพที่ art.js จะวาด: phone, tablet, watch, buds, laptop, tv, charger
   artOptions ตัวเลือกเสริมของภาพ เช่น { lenses: 3 } = กล้อง 3 ตัว
   spec       สเปกสั้น ๆ ใต้ชื่อ
   price      ราคาขาย (บาท)
   oldPrice   ราคาก่อนลด (null = ไม่ได้ลด)
   stock      จำนวนในสต็อก รวมทุกสี (0 = สินค้าหมด)
   reviews    จำนวนรีวิว (ใช้เรียง "รีวิวเยอะสุด")
   rating     คะแนนรีวิว 0-5
   isNew      true = ขึ้นป้าย "ใหม่"
   colors     สีที่เลือกได้ { name: ชื่อสี, hex: รหัสสี } สีแรก = สีเริ่มต้น
              ภาพสินค้าจะถูกวาดใหม่เป็นสีที่ลูกค้าเลือกโดยอัตโนมัติ */
const PRODUCTS = [
  {
    id: "p01", name: "Lumen 7 Pro", category: "phone", art: "phone", artOptions: { lenses: 3 },
    spec: "จอ 6.8 นิ้ว · 256GB · กล้อง 200MP",
    price: 34900, oldPrice: 36900, stock: 14, reviews: 1204, rating: 4.8, isNew: true,
    colors: [
      { name: "ไทเทเนียมเงิน", hex: "#c9ccd1" },
      { name: "ไทเทเนียมดำ", hex: "#3a3c41" },
      { name: "ฟ้าน้ำแข็ง", hex: "#a9c4e4" },
    ],
  },
  {
    id: "p02", name: "Lumen 7", category: "phone", art: "phone", artOptions: { lenses: 2 },
    spec: "จอ 6.2 นิ้ว · 128GB · กล้อง 50MP",
    price: 26900, oldPrice: null, stock: 25, reviews: 2310, rating: 4.7, isNew: true,
    colors: [
      { name: "ครีม", hex: "#e6dccb" },
      { name: "เขียวมินต์", hex: "#b2d4c2" },
      { name: "ดำ", hex: "#323337" },
    ],
  },
  {
    id: "p03", name: "Lumen A3", category: "phone", art: "phone", artOptions: { lenses: 2, budget: true },
    spec: "จอ 6.5 นิ้ว · 128GB · แบต 5,000mAh",
    price: 8990, oldPrice: 9990, stock: 40, reviews: 3876, rating: 4.5,
    colors: [
      { name: "น้ำเงินเข้ม", hex: "#33466f" },
      { name: "พีช", hex: "#ecc3b2" },
      { name: "ดำ", hex: "#2d2e32" },
    ],
  },
  {
    id: "p04", name: "Slate 11", category: "tablet", art: "tablet",
    spec: "จอ 11 นิ้ว · 128GB · Wi-Fi",
    price: 17900, oldPrice: null, stock: 12, reviews: 640, rating: 4.6,
    colors: [
      { name: "กราไฟต์", hex: "#5d6168" },
      { name: "เงิน", hex: "#cdd0d4" },
    ],
  },
  {
    id: "p05", name: "Pulse Watch 3", category: "watch", art: "watch",
    spec: "44 มม. · วัดการนอนและหัวใจ · แบต 40 ชม.",
    price: 8990, oldPrice: null, stock: 18, reviews: 980, rating: 4.7, isNew: true,
    colors: [
      { name: "ดำ", hex: "#2e2f33" },
      { name: "เขียวเสจ", hex: "#9caf93" },
      { name: "ทรายทอง", hex: "#d5bf9e" },
    ],
  },
  {
    id: "p06", name: "Aura Buds 2", category: "audio", art: "buds",
    spec: "ตัดเสียงรบกวน · ฟังต่อเนื่อง 8 ชม.",
    price: 4990, oldPrice: 5490, stock: 30, reviews: 2150, rating: 4.6,
    colors: [
      { name: "ขาว", hex: "#ececee" },
      { name: "กราไฟต์", hex: "#3b3c41" },
      { name: "เขียวมะนาว", hex: "#c8d68e" },
    ],
  },
  {
    id: "p07", name: "Aura Buds 2 Pro", category: "audio", art: "buds", artOptions: { pro: true },
    spec: "ตัดเสียงรบกวนขั้นสูง · เสียงรอบทิศทาง",
    price: 6990, oldPrice: null, stock: 0, reviews: 760, rating: 4.8,
    colors: [
      { name: "ขาว", hex: "#f0f0f1" },
      { name: "ไทเทเนียม", hex: "#6e7075" },
    ],
  },
  {
    id: "p08", name: "Vela 14", category: "laptop", art: "laptop",
    spec: "จอ 14 นิ้ว · RAM 16GB · SSD 512GB",
    price: 32900, oldPrice: null, stock: 9, reviews: 310, rating: 4.6,
    colors: [
      { name: "เงิน", hex: "#c9cccf" },
      { name: "กราไฟต์", hex: "#4b4e54" },
    ],
  },
  {
    id: "p09", name: "Vela 16 Pro", category: "laptop", art: "laptop",
    spec: "จอ 16 นิ้ว · RAM 32GB · SSD 1TB",
    price: 52900, oldPrice: 56900, stock: 2, reviews: 128, rating: 4.9,
    colors: [
      { name: "กราไฟต์", hex: "#45484e" },
    ],
  },
  {
    id: "p10", name: "Vista 55 4K", category: "tv", art: "tv",
    spec: "55 นิ้ว · 4K · ระบบสมาร์ททีวี",
    price: 18990, oldPrice: 22990, stock: 7, reviews: 455, rating: 4.5,
    colors: [
      { name: "ดำ", hex: "#2a2b2f" },
    ],
  },
  {
    id: "p11", name: "Vista 65 4K", category: "tv", art: "tv", artOptions: { big: true },
    spec: "65 นิ้ว · 4K · ระบบสมาร์ททีวี",
    price: 29990, oldPrice: 34990, stock: 5, reviews: 268, rating: 4.7,
    colors: [
      { name: "ดำ", hex: "#2a2b2f" },
      { name: "เงิน", hex: "#bfc2c6" },
    ],
  },
  {
    id: "p12", name: "อะแดปเตอร์ชาร์จเร็ว 45W", category: "acc", art: "charger",
    spec: "หัว USB-C · ชาร์จมือถือและแท็บเล็ต",
    price: 990, oldPrice: null, stock: 60, reviews: 4120, rating: 4.7,
    colors: [
      { name: "ขาว", hex: "#f1f1f2" },
      { name: "ดำ", hex: "#2c2d31" },
    ],
  },
];

/* ---------- แบนเนอร์ใหญ่ด้านบน (สไลด์) ----------
   product = รหัสสินค้าที่จะโชว์
   color   = ลำดับสีที่ใช้วาด (เริ่มนับ 0)
   theme   = สีพื้นสไลด์: "dark" (ดำ), "light" (เทาอ่อน), "mist" (เทาอมฟ้า)
   text    = ข้อความใต้ชื่อรุ่น */
const HERO_SLIDES = [
  { product: "p01", color: 0, theme: "dark",  text: "กล้อง 200MP ถ่ายกลางคืนได้คม แบตอยู่ได้ถึงสองวัน" },
  { product: "p05", color: 2, theme: "light", text: "วัดการนอนและการเต้นของหัวใจทุกคืน ชาร์จครั้งเดียวใช้ได้ 40 ชั่วโมง" },
  { product: "p11", color: 0, theme: "mist",  text: "จอ 65 นิ้ว ภาพ 4K สว่างชัดแม้เปิดม่าน" },
];

/* ---------- โค้ดส่วนลด ----------
   type "percent" = ลดเป็น %, "fixed" = ลดเป็นบาท
   min = ยอดขั้นต่ำที่ใช้โค้ดได้, max = ลดได้สูงสุดกี่บาท (เฉพาะแบบ %) */
const COUPONS = {
  STUDENT10:  { type: "percent", value: 10, min: 0, max: 2000, label: "ลด 10% สูงสุด ฿2,000" },
  WELCOME500: { type: "fixed", value: 500, min: 5000, label: "ลด ฿500 เมื่อซื้อครบ ฿5,000" },
};

/* ---------- ค่าจัดส่ง ----------
   ส่งฟรีเมื่อยอด (หลังหักส่วนลด) ถึง FREE_SHIP_MIN ไม่ถึงคิด SHIPPING_FEE */
const SHIPPING_FEE = 80;
const FREE_SHIP_MIN = 3000;
