/* =========================================================
   Rian — สคริปต์หน้าแลนดิ้ง (ไม่ใช้ไลบรารี)
   แบ่งเป็นฟังก์ชันตามส่วนของหน้า เรียงจากบนลงล่าง
   ข้อมูลที่แก้บ่อย (ตารางเปรียบเทียบ, การ์ดเป้าหมาย) อยู่ใน COMPARE และ GOALS ด้านล่าง
   ========================================================= */
(function () {
  "use strict";

  /* ---------- ข้อมูล: ตารางเปรียบเทียบ ----------
     cells = [Rian, บัญชีออมทรัพย์ทั่วไป, เก็บเงินสดเอง]
     true = มี (ไอคอนถูก) / false = ไม่มี (ไอคอนกากบาท) / ข้อความ = แสดงข้อความตรง ๆ
     เป็นข้อมูลตัวอย่าง ไม่อ้างอิงธนาคารหรือบริการจริงรายใด */
  const COMPARE = {
    features: [
      { title: "แยกเงินเป็นก้อนตามเป้า", sub: "เห็นว่าแต่ละเป้าไปถึงไหนแล้ว", cells: [true, "ต้องเปิดหลายบัญชี", false] },
      { title: "ปัดเศษทุกการจ่าย", sub: "เก็บเศษเข้าเป้าให้อัตโนมัติ", cells: [true, false, false] },
      { title: "ออมอัตโนมัติวันเงินเดือนออก", sub: "แบ่งเข้าแต่ละเป้าตามสัดส่วน", cells: [true, "บางธนาคาร", false] },
      { title: "ถอนได้ทุกเมื่อ", sub: "ไม่ต้องรอครบกำหนด", cells: [true, true, true] }
    ],
    fees: [
      { title: "เปิดบัญชี", sub: "ค่าใช้จ่ายตอนเริ่ม", cells: ["ฟรี", "ฟรี", "ไม่มี"] },
      { title: "ค่ารักษาบัญชี", sub: "ค่าใช้จ่ายรายเดือนหรือรายปี", cells: ["ไม่มี", "อาจมีเมื่อไม่เคลื่อนไหว", "ไม่มี"] },
      { title: "ถอนเงิน", sub: "โอนเข้าบัญชีธนาคาร", cells: ["ฟรี", "ฟรีผ่านแอป", "ไม่มี"] },
      { title: "เริ่มออมขั้นต่ำ", sub: "ยอดแรกที่ต้องใส่", cells: ["1 บาท", "ขึ้นกับธนาคาร", "ไม่มี"] }
    ],
    safety: [
      { title: "ยืนยันตัวตนก่อนถอน", sub: "ใบหน้า ลายนิ้วมือ หรือรหัส", cells: [true, true, false] },
      { title: "แจ้งเตือนทุกรายการ", sub: "รู้ทันทีเมื่อเงินเข้าหรือออก", cells: [true, "บางธนาคาร", false] },
      { title: "โทรศัพท์หาย เงินไม่หาย", sub: "ล็อกบัญชีจากเครื่องอื่นได้", cells: [true, true, false] },
      { title: "ดูประวัติย้อนหลัง", sub: "ทุกรายการตรวจสอบได้", cells: [true, true, false] }
    ]
  };

  /* ---------- ข้อมูล: การ์ดเป้าหมาย ----------
     icon = ชื่อไอคอนใน sprite ของ index.html (เช่น plane → #i-plane)
     target = ยอดเป้า / saved = ออมแล้ว / monthly = ออมต่อเดือน (บาท) */
  const GOALS = [
    { name: "ทริปญี่ปุ่น", icon: "plane", target: 45000, saved: 27900, monthly: 3420 },
    { name: "เงินฉุกเฉิน", icon: "umbrella", target: 15000, saved: 12000, monthly: 1000 },
    { name: "ดาวน์คอนโด", icon: "home", target: 300000, saved: 96000, monthly: 8500 },
    { name: "ค่าเทอม", icon: "cap", target: 28000, saved: 21000, monthly: 3500 },
    { name: "งานแต่ง", icon: "heart", target: 250000, saved: 40000, monthly: 10000 },
    { name: "มือถือใหม่", icon: "phone", target: 32900, saved: 9870, monthly: 2000 }
  ];

  /* ---------- เครื่องมือเล็ก ๆ ใช้ทั้งไฟล์ ---------- */
  // ผู้ใช้ตั้งค่า "ลดการเคลื่อนไหว" ในเครื่องไว้ไหม (ถ้าใช่ = ข้ามแอนิเมชัน แสดงค่าสุดท้ายทันที)
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // ใส่จุลภาคให้ตัวเลข เช่น 18250 → "18,250"
  const money = (n) => Math.round(n).toLocaleString("en-US");
  // ความเร็วแบบเร็วตอนต้น ช้าลงตอนจบ (ใกล้กับ --ease ใน CSS)
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  // นับค่าจาก from ไป to ภายใน ms มิลลิวินาที แล้วเรียก draw(ค่าปัจจุบัน) ทุกเฟรม
  // คืนฟังก์ชันสำหรับยกเลิก (ใช้ตอนผู้ใช้เลื่อนแถบใหม่ก่อนนับเสร็จ)
  function tween(from, to, ms, draw) {
    if (reduceMotion || from === to) { draw(to); return () => {}; }
    let start = null;
    let raf = 0;
    const step = (now) => {
      if (start === null) start = now;
      const t = Math.min((now - start) / ms, 1);
      draw(from + (to - from) * easeOut(t));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }

  // ปุ่มลูกศรสำหรับกลุ่มแท็บ: คืนเลขแท็บถัดไป หรือ null ถ้าไม่ใช่ปุ่มที่เกี่ยวข้อง
  function nextTabIndex(key, i, count) {
    if (key === "ArrowDown" || key === "ArrowRight") return (i + 1) % count;
    if (key === "ArrowUp" || key === "ArrowLeft") return (i - 1 + count) % count;
    if (key === "Home") return 0;
    if (key === "End") return count - 1;
    return null;
  }

  /* ---------- 1) เนื้อหาค่อย ๆ ปรากฏเมื่อเลื่อนมาถึง ---------- */
  function setupReveal() {
    const items = $$(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-in"));
      countBalance();
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        if (entry.target.classList.contains("phone")) countBalance();
        io.unobserve(entry.target); // แสดงครั้งเดียวพอ เลื่อนกลับขึ้นไปไม่ต้องซ่อนซ้ำ
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    items.forEach((el) => io.observe(el));
  }

  /* ---------- 2) ยอดเงินในมือถือ hero นับขึ้นตอนแสดง ---------- */
  function countBalance() {
    const el = $("[data-count]");
    if (!el || el.dataset.done) return;
    el.dataset.done = "1";
    const target = Number(el.dataset.count);
    tween(target * 0.82, target, 1400, (v) => { el.textContent = money(v); });
  }

  /* ---------- 3) เมนูบนมือถือ ---------- */
  function setupMenu() {
    const btn = $("#menuBtn");
    const sheet = $("#menuSheet");
    const icon = $("use", btn);

    function setOpen(open) {
      sheet.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "ปิดเมนู" : "เปิดเมนู");
      icon.setAttribute("href", open ? "#i-close" : "#i-menu");
    }

    btn.addEventListener("click", () => setOpen(sheet.hidden));
    // กดลิงก์ในเมนู = ไปส่วนนั้นแล้วปิดเมนู
    sheet.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    // กด Esc = ปิดเมนูแล้วคืนโฟกัสให้ปุ่ม
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !sheet.hidden) { setOpen(false); btn.focus(); }
    });
    // คลิกนอกแถบนำทาง = ปิดเมนู
    document.addEventListener("click", (e) => {
      if (!sheet.hidden && !e.target.closest("#nav")) setOpen(false);
    });
    // ขยายจอจนเห็นเมนูเต็มแล้ว = ปิดเมนูมือถือ
    window.matchMedia("(min-width: 861px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });
  }

  /* ---------- 4) ลิงก์ในแถบนำทางสว่างขึ้นตามส่วนที่กำลังอ่าน ---------- */
  function setupNavSpy() {
    if (!("IntersectionObserver" in window)) return;
    const links = $$(".nav-links a");
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const link = links.find((a) => a.getAttribute("href") === "#" + entry.target.id);
        if (link) link.classList.toggle("is-on", entry.isIntersecting);
      });
    }, { rootMargin: "-45% 0px -50% 0px" }); // นับเฉพาะส่วนที่อยู่กลางจอ
    links.forEach((a) => {
      const section = document.getElementById(a.getAttribute("href").slice(1));
      if (section) io.observe(section);
    });
  }

  /* ---------- 5) ประติมากรรมเหรียญ (วาดด้วย SVG) ----------
     วงรีบาง ๆ หลายสิบวงซ้อนกันแล้วบิดเป็นเกลียว เหมือนเหรียญที่ลอยต่อกันขึ้นไป
     สีไล่จาก from (ล่าง) ไป to (บน) = เงินที่ค่อย ๆ โตขึ้น */
  function mixColor(a, b, t) {
    const A = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const B = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return "rgb(" + A.map((v, k) => Math.round(v + (B[k] - v) * t)).join(",") + ")";
  }

  function drawSculpture(el, from, to, rings) {
    if (!el) return;
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 400 400");
    svg.setAttribute("focusable", "false");
    for (let i = 0; i < rings; i++) {
      const t = i / (rings - 1);                              // 0 = วงล่างสุด, 1 = วงบนสุด
      const cx = 200 + Math.sin(t * Math.PI * 2) * 36;        // แกนกลางส่ายซ้าย-ขวาเป็นเกลียว
      const cy = 330 - t * 250;                               // ไล่จากล่างขึ้นบน
      const rx = 84 + 40 * t;                                 // ยิ่งสูงยิ่งกว้าง = เงินที่โตขึ้น
      const tilt = -30 + t * 40;                              // ค่อย ๆ หมุนทีละนิด
      const ring = document.createElementNS(NS, "ellipse");
      ring.setAttribute("cx", cx.toFixed(1));
      ring.setAttribute("cy", cy.toFixed(1));
      ring.setAttribute("rx", rx.toFixed(1));
      ring.setAttribute("ry", (rx * 0.26).toFixed(1));
      ring.setAttribute("transform", `rotate(${tilt.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`);
      ring.setAttribute("fill", "none");
      ring.setAttribute("stroke", mixColor(from, to, Math.pow(t, 1.4)));
      ring.setAttribute("stroke-width", "1.4");
      svg.appendChild(ring);
    }
    el.appendChild(svg);
  }

  /* ---------- 6) แท็บฟีเจอร์ (แนวตั้ง) ---------- */
  function setupFeatureTabs() {
    const tabs = $$(".ftab");
    const panels = $$(".panel");
    const sculpture = $("#sculptureA");

    function select(i, moveFocus) {
      tabs.forEach((tab, k) => {
        const on = k === i;
        tab.setAttribute("aria-selected", String(on));
        tab.tabIndex = on ? 0 : -1;
        document.getElementById(tab.getAttribute("aria-controls")).hidden = !on;
      });
      // ภาพซ้ายเปลี่ยนตามแท็บ และประติมากรรมหมุนไปทีละนิด
      panels.forEach((p) => { p.hidden = Number(p.dataset.panel) !== i; });
      if (sculpture) sculpture.style.setProperty("--turn", i);
      if (moveFocus) tabs[i].focus();
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(i, false));
      tab.addEventListener("keydown", (e) => {
        const next = nextTabIndex(e.key, i, tabs.length);
        if (next !== null) { e.preventDefault(); select(next, true); }
      });
    });
  }

  /* ---------- 7) ตารางเปรียบเทียบ + แท็บหมวด ---------- */
  function cellHtml(value) {
    if (value === true) return '<svg class="icon yes" aria-hidden="true"><use href="#i-check"/></svg><span class="sr-only">มี</span>';
    if (value === false) return '<svg class="icon no" aria-hidden="true"><use href="#i-x"/></svg><span class="sr-only">ไม่มี</span>';
    return value;
  }

  function setupCompare() {
    const body = $("#cmpBody");
    const tabs = $$(".seg [data-cmp]");
    // ชื่อคอลัมน์จากหัวตาราง ใช้เป็นป้ายในแต่ละช่องตอนเป็นการ์ดบนมือถือ
    const labels = $$(".cmp thead th").slice(1).map((th) => th.textContent.trim());

    function render(key) {
      body.innerHTML = COMPARE[key].map((row) => (
        "<tr>" +
          `<td><span class="cmp-title">${row.title}</span><span class="cmp-sub">${row.sub}</span></td>` +
          row.cells.map((v, k) => `<td${k === 0 ? ' class="us"' : ""} data-label="${labels[k]}">${cellHtml(v)}</td>`).join("") +
        "</tr>"
      )).join("");
      // เล่นแอนิเมชันจางเข้าใหม่ทุกครั้งที่เปลี่ยนหมวด
      body.style.animation = "none";
      void body.offsetWidth;
      body.style.animation = "";
    }

    function select(i, moveFocus) {
      tabs.forEach((tab, k) => {
        tab.setAttribute("aria-selected", String(k === i));
        tab.tabIndex = k === i ? 0 : -1;
      });
      render(tabs[i].dataset.cmp);
      if (moveFocus) tabs[i].focus();
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(i, false));
      tab.addEventListener("keydown", (e) => {
        const next = nextTabIndex(e.key, i, tabs.length);
        if (next !== null) { e.preventDefault(); select(next, true); }
      });
    });
    render("features");
  }

  /* ---------- 8) เครื่องคิดเลขเงินออม ---------- */
  function setupCalc() {
    const daily = $("#daily");
    const months = $("#months");
    const totalOut = $("#totalOut");
    const live = $("#calcLive");
    const DAYS_PER_MONTH = 365 / 12; // ≈ 30.4 วัน (ครบ 12 เดือน = 365 วันพอดี)
    let shown = Number(totalOut.textContent.replace(/[^\d]/g, "")) || 0;
    let cancel = () => {};
    let liveTimer = 0;

    // ระบายสีส่วนที่เลือกแล้วของแถบเลื่อน (ใช้กับ --fill ใน style.css)
    const paintFill = (input) => {
      const p = ((input.value - input.min) / (input.max - input.min)) * 100;
      input.style.setProperty("--fill", p + "%");
    };

    function update() {
      const d = Number(daily.value);
      const m = Number(months.value);
      const total = Math.round(d * m * DAYS_PER_MONTH);

      $("#dailyOut").textContent = money(d);
      $("#monthsOut").textContent = m;
      $("#dailyVal").textContent = money(d) + " บาท";
      $("#monthsVal").textContent = m + " เดือน";
      daily.setAttribute("aria-valuetext", money(d) + " บาทต่อวัน");
      months.setAttribute("aria-valuetext", m + " เดือน");
      paintFill(daily);
      paintFill(months);

      // ยอดรวมค่อย ๆ นับไปค่าใหม่ใน 0.4 วินาที
      cancel();
      cancel = tween(shown, total, 400, (v) => { shown = v; totalOut.textContent = "฿" + money(v); });

      // บอกผลกับโปรแกรมอ่านหน้าจอครั้งเดียว หลังผู้ใช้หยุดเลื่อน (ไม่อ่านทุกตัวเลขที่วิ่ง)
      clearTimeout(liveTimer);
      liveTimer = setTimeout(() => {
        live.textContent = `ออมวันละ ${money(d)} บาท นาน ${m} เดือน จะมีเงิน ${money(total)} บาท`;
      }, 700);
    }

    daily.addEventListener("input", update);
    months.addEventListener("input", update);
    update();
  }

  /* ---------- 9) การ์ดเป้าหมาย (เลื่อนแนวนอน) ---------- */
  function setupGoals() {
    const track = $("#goalTrack");
    const dotsBox = $("#goalDots");
    const prev = $("#prevGoal");
    const next = $("#nextGoal");

    track.innerHTML = GOALS.map((g) => {
      const p = g.saved / g.target;
      const monthsLeft = Math.ceil((g.target - g.saved) / g.monthly);
      return `<li class="goal">
        <svg class="goal-art" aria-hidden="true"><use href="#i-${g.icon}"/></svg>
        <svg class="icon goal-icon" aria-hidden="true"><use href="#i-${g.icon}"/></svg>
        <h3>${g.name}</h3>
        <p class="goal-plan">฿${money(g.saved)} / ฿${money(g.target)}</p>
        <div class="meter"><i style="--p:${p.toFixed(3)}"></i></div>
        <p class="goal-pct">${Math.round(p * 100)}% · ออมเดือนละ ฿${money(g.monthly)} อีก ${monthsLeft} เดือน</p>
      </li>`;
    }).join("");
    track.tabIndex = 0; // ให้ใช้ปุ่มลูกศรซ้าย-ขวาเลื่อนได้ด้วยคีย์บอร์ด

    const cards = $$(".goal", track);
    const stepSize = () => cards[0].getBoundingClientRect().width + 16; // กว้างการ์ด + ช่องว่าง
    const maxScroll = () => track.scrollWidth - track.clientWidth;

    // จำนวนจุด = จำนวนตำแหน่งที่เลื่อนไปได้ (ไม่ใช่จำนวนการ์ด เพราะจอกว้างเห็นหลายใบพร้อมกัน)
    function renderDots() {
      const count = Math.max(1, Math.round(maxScroll() / stepSize()) + 1);
      dotsBox.innerHTML = "<i></i>".repeat(count);
      dotsBox.hidden = count < 2;
      sync();
    }

    function sync() {
      const x = track.scrollLeft;
      const max = maxScroll();
      const dots = Array.from(dotsBox.children);
      const at = x >= max - 2 ? dots.length - 1 : Math.round(x / stepSize());
      dots.forEach((d, k) => d.classList.toggle("on", k === at));
      prev.disabled = x <= 2;
      next.disabled = x >= max - 2;
    }

    // คำนวณตำแหน่งปลายทางเป็นเลขการ์ดแน่นอน (ไม่ใช้ scrollBy) เพื่อให้ไปถึงการ์ดสุดท้ายได้เสมอ
    const go = (dir) => {
      const max = maxScroll();
      const step = stepSize();
      const at = track.scrollLeft >= max - 2 ? Math.ceil(max / step) : Math.round(track.scrollLeft / step);
      const left = Math.min(Math.max(at + dir, 0) * step, max);
      track.scrollTo({ left, behavior: reduceMotion ? "auto" : "smooth" });
    };
    prev.addEventListener("click", () => go(-1));
    next.addEventListener("click", () => go(1));

    let ticking = false;
    track.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; sync(); });
    }, { passive: true });
    track.addEventListener("scrollend", sync); // เลื่อนเสร็จแล้วอัปเดตจุด/ปุ่มอีกรอบให้ตรงแน่นอน
    window.addEventListener("resize", renderDots);
    renderDots();
  }

  /* ---------- 10) ประติมากรรมท้ายหน้าหมุนตามการเลื่อน ---------- */
  function setupScrollSpin() {
    const el = $("#sculptureB");
    if (!el || reduceMotion) return;
    let ticking = false;
    function update() {
      ticking = false;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return; // อยู่นอกจอ ไม่ต้องคำนวณ
      const progress = (vh - r.top) / (vh + r.height); // 0 = เพิ่งโผล่ล่างจอ, 1 = กำลังพ้นบนจอ
      el.style.setProperty("--spin", (progress * 24 - 12).toFixed(2));
    }
    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  /* ---------- เริ่มทำงาน ---------- */
  drawSculpture($("#sculptureA"), "#2c3631", "#c4f1a9", 44);
  drawSculpture($("#sculptureB"), "#c9d0c4", "#2d6b39", 44);
  setupReveal();
  setupMenu();
  setupNavSpy();
  setupFeatureTabs();
  setupCompare();
  setupCalc();
  setupGoals();
  setupScrollSpin();
})();
