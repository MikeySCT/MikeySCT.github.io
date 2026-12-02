/* =========================================================
   products.js — ข้อมูลสินค้าทั้งหมดของร้าน
   อยากเพิ่ม/ลบ/แก้สินค้า แก้ที่ไฟล์นี้ไฟล์เดียว ไม่ต้องแตะ HTML

   ความหมายของแต่ละช่อง:
   id       รหัสสินค้า (ห้ามซ้ำกัน)
   name     ชื่อสินค้า
   category หมวดหมู่ (ชื่อหมวดใหม่จะกลายเป็นปุ่มกรองให้อัตโนมัติ)
   price    ราคาขายจริง (บาท)
   oldPrice ราคาก่อนลด (ใส่ null ถ้าไม่ได้ลดราคา)
   stock    จำนวนในสต็อก (0 = สินค้าหมด กดซื้อไม่ได้)
   sold     ยอดขาย ใช้เรียง "ยอดนิยม"
   rating   คะแนนรีวิว 0-5
   emoji    รูปแทนสินค้าชั่วคราว
   image    ถ้ามีรูปจริง ใส่ path เช่น "img/mug.jpg" (ใส่แล้วจะแสดงรูปแทน emoji)
   color    สีพื้นหลังของรูปตัวอย่าง
   ========================================================= */
const PRODUCTS = [
  { id: "p01", name: "แก้วเซรามิกปั้นมือ", category: "ครัว", price: 290, oldPrice: 350, stock: 12, sold: 184, rating: 4.8, emoji: "☕", image: null, color: "#c98b5a" },
  { id: "p02", name: "จานไม้สักทรงกลม", category: "ครัว", price: 420, oldPrice: null, stock: 8, sold: 76, rating: 4.6, emoji: "🍽️", image: null, color: "#8a6a4a" },
  { id: "p03", name: "เทียนหอมกลิ่นตะไคร้", category: "ของแต่งบ้าน", price: 189, oldPrice: 220, stock: 30, sold: 312, rating: 4.9, emoji: "🕯️", image: null, color: "#a7b86a" },
  { id: "p04", name: "กระถางต้นไม้ปูนเปลือย", category: "ของแต่งบ้าน", price: 159, oldPrice: null, stock: 20, sold: 140, rating: 4.5, emoji: "🪴", image: null, color: "#6f8f7a" },
  { id: "p05", name: "ผ้าคลุมโซฟาฝ้ายทอมือ", category: "ผ้า", price: 890, oldPrice: 1090, stock: 4, sold: 41, rating: 4.7, emoji: "🧶", image: null, color: "#b0566a" },
  { id: "p06", name: "กระเป๋าผ้าแคนวาส", category: "ผ้า", price: 249, oldPrice: null, stock: 25, sold: 205, rating: 4.4, emoji: "👜", image: null, color: "#c7a25a" },
  { id: "p07", name: "สมุดบันทึกปกผ้า", category: "เครื่องเขียน", price: 175, oldPrice: null, stock: 18, sold: 98, rating: 4.6, emoji: "📓", image: null, color: "#4f6fa8" },
  { id: "p08", name: "ชุดปากกาหมึกซึม", category: "เครื่องเขียน", price: 520, oldPrice: 600, stock: 0, sold: 63, rating: 4.8, emoji: "🖋️", image: null, color: "#3d4a63" },
  { id: "p09", name: "ที่รองแก้วจากเสื่อกก (4 ชิ้น)", category: "ครัว", price: 120, oldPrice: null, stock: 40, sold: 260, rating: 4.3, emoji: "🧺", image: null, color: "#a8925a" },
  { id: "p10", name: "โคมไฟไม้ไผ่", category: "ของแต่งบ้าน", price: 1250, oldPrice: null, stock: 3, sold: 22, rating: 4.9, emoji: "🏮", image: null, color: "#c2703d" },
  { id: "p11", name: "ผ้าเช็ดหน้ามัดย้อมคราม", category: "ผ้า", price: 99, oldPrice: 129, stock: 50, sold: 402, rating: 4.5, emoji: "🧣", image: null, color: "#3b5f9a" },
  { id: "p12", name: "ที่คั่นหนังสือทองเหลือง", category: "เครื่องเขียน", price: 89, oldPrice: null, stock: 35, sold: 151, rating: 4.2, emoji: "🔖", image: null, color: "#b08a3a" },
];

/* =========================================================
   โค้ดส่วนลด: ใส่โค้ดใหม่ได้ที่นี่
   type "percent" = ลดเป็น %, "fixed" = ลดเป็นบาท
   min = ยอดขั้นต่ำที่ใช้โค้ดได้
   ========================================================= */
const COUPONS = {
  STUDENT10: { type: "percent", value: 10, min: 0, label: "ลด 10%" },
  WELCOME50: { type: "fixed", value: 50, min: 300, label: "ลด ฿50 เมื่อซื้อครบ ฿300" },
};

/* ค่าจัดส่ง: ส่งฟรีเมื่อยอด (หลังหักส่วนลด) ถึง FREE_SHIP_MIN */
const SHIPPING_FEE = 50;
const FREE_SHIP_MIN = 500;
