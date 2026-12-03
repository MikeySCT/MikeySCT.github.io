/* =========================================================
   sprites.js — ตัวละครพิกเซลอาร์ต (วาดด้วยโค้ด ไม่ใช้ไฟล์รูป)

   วิธีใช้:  SPRITES.svg("bug")  → ได้โค้ด <svg> ของตัวละคร
   ชื่อที่มี: warrior, mage, bug, bat, ghost, golem, dragon, potion, trophy

   วิธีวาดตัวละครใหม่:
   1) เขียนตาราง "ครึ่งซ้าย" ทีละแถว 7 ตัวอักษร (. = ว่าง)
      โปรแกรมจะกลับด้านให้อีกครึ่งเอง ได้ภาพสมมาตร 14 × 14 จุด
   2) ตัวอักษรแต่ละตัว = สี 1 สี ดูความหมายใน PAL ด้านล่าง
   3) ไม่ต้องวาดเส้นขอบ โปรแกรมจะเติมขอบสีเข้มรอบตัวให้อัตโนมัติ
   4) ของที่ไม่สมมาตร (ดาบ โล่ ไม้เท้า) ใส่ใน overlay เป็นตาราง 18 × 18
   ========================================================= */
const SPRITES = (() => {
  const SIZE = 18;   // ขนาดผืนผ้าใบ (เผื่อขอบ 2 จุดรอบตัวละคร)
  const OUTLINE = "#141622";

  // จานสี: ตัวอักษร → สี
  const PAL = {
    o: OUTLINE,
    w: "#f5f6fa", e: "#10121a", M: "#7a2633",                 // ขาว ดำ(ตา) ปาก
    g: "#5bc95a", G: "#2e8a43", h: "#a6ec86",                 // เขียว (บั๊ก)
    v: "#6e7189", V: "#474a5e", u: "#9a9db3", x: "#e5484d",   // ค้างคาว + ตาแดง
    a: "#e4ecff", A: "#a3b3e3",                               // ผี
    m: "#9aa0ad", N: "#626876", L: "#c9ced8", j: "#ffd35a",   // หิน (โกเลม) + ตาเหลือง
    d: "#d8483f", D: "#93292b", f: "#f3a24a", F: "#c1702f", l: "#ffe08a", // มังกร
    s: "#c0c7d2", S: "#7c8596", H: "#eef2f7",                 // เหล็ก
    k: "#f2c29c", K: "#c98d6b",                               // ผิว
    r: "#d8483f", R: "#93292b",                               // แดง
    b: "#3e64d8", B: "#27408f",                               // น้ำเงิน
    y: "#f2c14e", Y: "#b5832a",                               // ทอง
    n: "#8b5a33", z: "#5c3a20",                               // น้ำตาล (ไม้)
    c: "#74e4f2", C: "#2ba6c5",                               // ฟ้า (คริสตัล/ยา)
    X: "#30323a", Z: "#17181d",                               // ยางรถ / เงาเข้ม
  };

  /* ---------- ข้อมูลตัวละคร ----------
     half    = ครึ่งซ้าย 14 แถว แถวละ 7 ตัวอักษร
     overlay = (ไม่บังคับ) ตาราง 18 × 18 วาดทับ สำหรับส่วนที่ไม่สมมาตร */
  const DEFS = {
    // นักรบ: หมวกเหล็กพู่แดง เกราะ ถือดาบ (ขวา) + โล่ (ซ้าย)
    warrior: {
      half: [
        "......r",
        ".....rr",
        "....HHs",
        "...Hsss",
        "...sSSS",
        "...skek",
        "...SkkK",
        "..Hssss",
        ".ssssSs",
        ".k.ssyy",
        "...sSss",
        "...ss..",
        "...SS..",
        "..zzz..",
      ],
      overlay: [
        "..................",
        "..................",
        "...............H..",
        "...............Hs.",
        "...............Hs.",
        "...............Hs.",
        "...............Hs.",
        "...............Hs.",
        "...............Hs.",
        "...............Hs.",
        "..bbb........yyyy.",
        ".bBybb........kn..",
        ".bByyb.........n..",
        ".bBybb............",
        "..bbb.............",
        "..................",
        "..................",
        "..................",
      ],
    },

    // นักเวท: หมวกแหลม เคราขาว ชุดคลุม ถือไม้เท้าคริสตัล (ขวา)
    mage: {
      half: [
        "......b",
        ".....bb",
        ".....bB",
        "....bbB",
        "..yyyyy",
        ".bbbbbb",
        "...kekk",
        "...kkkk",
        "...wwww",
        "..bwwww",
        ".bbbwww",
        ".bbbbBb",
        "..bbbbB",
        "..zz...",
      ],
      overlay: [
        "..................",
        "...............c..",
        "..............cCc.",
        "...............c..",
        "...............n..",
        "...............n..",
        "...............n..",
        "...............n..",
        "...............n..",
        "...............n..",
        "...............n..",
        "..............kn..",
        "...............n..",
        "...............n..",
        "...............n..",
        "...............z..",
        "..................",
        "..................",
      ],
    },

    // ผู้กล้าโล่: หมวกเหล็กยอดทอง ถือโล่ทรงว่าวบานใหญ่สีน้ำเงินลายกางเขนทองไว้ด้านหน้า
    paladin: {
      half: [
        "......y",
        "....HHs",
        "...Hsss",
        "...sSSS",
        "...skek",
        "...SkkK",
        "..sssss",
        ".ksyyyy",
        ".ksybbY",
        "..syYYY",
        "..sybbY",
        "...ybbY",
        "....ybY",
        ".....yy",
      ],
    },

    // โรก (โจร): ฮู้ดคลุมหน้า ตาเรืองแสงในเงามืด ผ้าพันคอแดง ถือมีดสั้นสองมือ
    rogue: {
      half: [
        "......V",
        ".....VV",
        "....Vvv",
        "...VvZZ",
        "...VZyZ",
        "H..VZZZ",
        "H.VVrrr",
        "HVVvvvv",
        "yVvvvvv",
        "nkvnnnn",
        "..vvvvv",
        "...VV..",
        "...VV..",
        "..zzz..",
      ],
    },

    // บั๊กตัวน้อย: ด้วงเขียว หนวด 2 เส้น ตาโต
    bug: {
      half: [
        "..g....",
        "...g...",
        "....g..",
        "....hgg",
        "..hhggg",
        ".hggggg",
        "hggwegg",
        "gggeegg",
        "ggggggg",
        "GgggggM",
        "GGggggg",
        ".GGgggg",
        "..GGGGG",
        "..G..G.",
      ],
    },

    // ค้างคาว 404: กางปีก หูแหลม ตาแดง
    bat: {
      half: [
        ".......",
        "...u...",
        "...uv..",
        "v..vvvv",
        "vv.vvvv",
        "vvvvxvv",
        "Vvvvvvv",
        "VVvvvvw",
        "V.VVvvv",
        "...V.VV",
        "......V",
        ".......",
        ".......",
        ".......",
      ],
    },

    // ผีแคชค้าง: ผ้าคลุมขาว ชายหยัก ตาดำ ปากเปิด
    ghost: {
      half: [
        "....aaa",
        "..aaaaa",
        ".aaaaaa",
        ".aaaaaa",
        "aaaeeaa",
        "aaaeeaa",
        "aaaaaaa",
        "aaaaaae",
        "aaaaaae",
        "Aaaaaaa",
        "AAaaaaa",
        "AAAaAAa",
        "A.AAA.A",
        "...A...",
      ],
    },

    // โกเลมสแปม: ก้อนหินใหญ่ ไหล่กว้าง ตาเหลือง
    golem: {
      half: [
        ".......",
        "...LLLL",
        "...Lmmm",
        "...mjmm",
        "...mmNN",
        "LLLmmmm",
        "LmmmNmm",
        "mmmmmmm",
        "mmNmmmm",
        "mm.mmmm",
        "NN.mmNm",
        "NN.mmmm",
        "...mm..",
        "..NNN..",
      ],
    },

    // มังกรเซิร์ฟเวอร์ล่ม (บอส): เขาทอง ปีก ท้องส้ม ตาเหลือง
    dragon: {
      half: [
        "..y....",
        "..yd...",
        "...dddd",
        "d..dddd",
        "dd.ddjd",
        "Ddddddd",
        "DDdddll",
        "DDDddMM",
        "D.Ddfff",
        "..ddfFf",
        "..ddfff",
        "..DdfFf",
        "...DDdd",
        "...ll..",
      ],
    },

    /* ----- มอนสเตอร์ดันเจียนยานยนต์ ----- */

    // ยางแบนจอมป่วน: ยางดำมีดอกยาง ดุมเหล็กตรงกลางเป็นหน้า ก้นแบนเพราะลมรั่ว
    tire: {
      half: [
        ".......",
        "...XXXX",
        "..XZXXX",
        ".XZXXss",
        "XXXssss",
        "XZXsses",
        "XXXsses",
        "XZXssss",
        "XXXsssM",
        "XZXssss",
        ".XXXSss",
        "XXZXXXX",
        "ZZZZZZZ",
        ".......",
      ],
    },

    // แบตหมดกลางทาง: แบตเตอรี่สีเทา ขั้วเหล็ก 2 ขั้ว แถบไฟแดง (ไฟใกล้หมด)
    battery: {
      half: [
        ".......",
        "..SS...",
        "..ss...",
        "NNNNNNN",
        "NLmmmmm",
        "Nmmeemm",
        "Nmmeemm",
        "Nmmmmmm",
        "NmmmmMM",
        "Nmmmmmm",
        "NmxxNNN",
        "Nmmmmmm",
        "NNNNNNN",
        ".......",
      ],
    },

    // หัวเทียนบอด: กระเบื้องขาวด้านบน (หน้า) น็อตหกเหลี่ยม เกลียว และประกายไฟปลาย
    plug: {
      half: [
        "......w",
        ".....ww",
        "....www",
        "...wwww",
        "...weww",
        "...weww",
        "...wwww",
        "...wwMM",
        "..SSSSS",
        "..SsSsS",
        "...ssss",
        "...SSSS",
        "....SsS",
        "......y",
      ],
    },

    // เฟืองเกียร์ค้าง: เฟืองเหล็กมีฟันรอบตัว ดุมกลางเป็นหน้า
    gear: {
      half: [
        "...s..s",
        "...ssss",
        ".ssssss",
        "..ssHHH",
        "sssHeHH",
        "sssHeHH",
        ".ssHHHH",
        ".ssHHMM",
        "sssHHHH",
        "sssHHHH",
        "..sssss",
        ".ssssss",
        "...ssss",
        "...s..s",
      ],
    },

    // รถผีสิงโอเวอร์ฮีต (บอส): หน้ารถสีแดง ไฟหน้าเป็นตาสีเหลือง คิ้วขมวด กระจังเป็นปาก
    car: {
      half: [
        ".......",
        "...dddd",
        "..dcccc",
        ".dcccCc",
        ".dddddd",
        "dDDdddd",
        "dyydddd",
        "dyydZZZ",
        "ddddZZZ",
        "SSSSSSS",
        "SSSSSSS",
        "XX.....",
        "XX.....",
        ".......",
      ],
    },

    // ยาฟื้นพลัง: ขวดแก้วน้ำสีแดง
    potion: {
      half: [
        ".......",
        ".......",
        ".....nn",
        ".....ss",
        ".....Hs",
        "....Hss",
        "...Hsss",
        "..srrrr",
        "..rrrrr",
        "..rwrrr",
        "..rrrrr",
        "..RrrrR",
        "...RRRR",
        ".......",
      ],
    },

    // ถ้วยรางวัล
    trophy: {
      half: [
        ".......",
        "..yyyyy",
        ".yyHyyy",
        "y.yHyyy",
        "y.yyyyy",
        ".yyyyyy",
        "..Yyyyy",
        "...YYyy",
        ".....yy",
        ".....Yy",
        "....yyy",
        "...nnnn",
        "...zzzz",
        ".......",
      ],
    },
  };

  // สร้างตารางสี 18 × 18 จากข้อมูลตัวละคร (รวมเติมเส้นขอบอัตโนมัติ)
  function build(def) {
    const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    // 1) ครึ่งซ้าย + กลับด้านเป็นครึ่งขวา วางกลางผืนผ้าใบ
    def.half.forEach((row, y) => {
      const full = row + [...row].reverse().join("");
      [...full].forEach((ch, x) => { if (ch !== ".") grid[y + 2][x + 2] = ch; });
    });
    // 2) วาดทับด้วย overlay (ถ้ามี)
    (def.overlay || []).forEach((row, y) => {
      [...row].forEach((ch, x) => { if (ch !== ".") grid[y][x] = ch; });
    });
    // 3) เติมเส้นขอบ: จุดว่างที่ติดกับตัวละคร (บน ล่าง ซ้าย ขวา) กลายเป็นสีขอบ
    const out = grid.map(r => r.slice());
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (grid[y][x]) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy] && grid[y + dy][x + dx]);
        if (near) out[y][x] = "o";
      }
    }
    return out;
  }

  // แปลงตารางเป็น SVG: รวมจุดสีเดียวกันที่อยู่ติดกันในแถวเป็นสี่เหลี่ยมยาวชิ้นเดียว (ไฟล์เล็กลง)
  const cache = {};
  function svg(name, label = "") {
    if (!cache[name]) {
      const grid = build(DEFS[name]);
      let rects = "";
      grid.forEach((row, y) => {
        for (let x = 0; x < SIZE; ) {
          const ch = row[x];
          if (!ch) { x++; continue; }
          let run = 1;
          while (x + run < SIZE && row[x + run] === ch) run++;
          rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${PAL[ch]}"/>`;
          x += run;
        }
      });
      cache[name] = rects;
    }
    const a11y = label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`;
    return `<svg class="sprite" viewBox="0 0 ${SIZE} ${SIZE}" shape-rendering="crispEdges" ${a11y} focusable="false">${cache[name]}</svg>`;
  }

  return { svg, names: Object.keys(DEFS) };
})();
