/* =========================================================
   game.js — ระบบเกมตอบคำถาม RPG "Bug Quest"
   ลำดับการทำงาน:
   เลือกอาชีพ → เริ่มเกม → ออกมอนสเตอร์ → ถามคำถาม (มีเวลานับถอยหลัง)
   → ตอบถูก: ผู้เล่นโจมตี / ตอบผิด: มอนสเตอร์โจมตี
   → มอนสเตอร์แพ้: ได้ XP (อาจเลเวลอัป) แล้วไปด่านถัดไป
   → ชนะบอสหรือเลือดหมด: หน้าสรุปผล
   ข้อมูลคำถาม/มอนสเตอร์/อาชีพ/ความยาก อยู่ใน questions.js
   ภาพตัวละครพิกเซล วาดโดย sprites.js
   ========================================================= */

/* ---------- ตัวช่วยสั้น ๆ ---------- */
const $ = id => document.getElementById(id);
const BEST_KEY = "bugquest-best"; // คีย์เก็บคะแนนสูงสุดในเบราว์เซอร์

// สลับลำดับอาร์เรย์แบบสุ่ม (Fisher–Yates) คืนอาร์เรย์ใหม่ ไม่แก้ของเดิม
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// สลับไปหน้าจอที่ต้องการ (start / battle / result)
function showScreen(name) {
  for (const s of ["start", "battle", "result"]) {
    $("screen-" + s).hidden = s !== name;
  }
  window.scrollTo(0, 0);
}

const bestScore = () => Number(localStorage.getItem(BEST_KEY)) || 0;

/* ---------- สถานะเกม (ทุกค่าที่เปลี่ยนระหว่างเล่นอยู่ในนี้) ---------- */
let selectedClass = "warrior"; // อาชีพที่เลือกในหน้าแรก
let state = null;              // สร้างใหม่ทุกครั้งที่กดเริ่มเกม
let timerId = null;            // ตัวจับเวลาของ setInterval

function newState() {
  const c = CLASSES[selectedClass];
  return {
    cls: c,
    hp: c.hp, maxHp: c.hp, atk: c.atk,
    level: 1, xp: 0,
    potions: SETTINGS.startPotions,
    stage: 0,          // ด่านปัจจุบัน (0 = มอนสเตอร์ตัวแรก)
    enemy: null,       // มอนสเตอร์ตัวปัจจุบัน (สำเนา จะได้ลด hp ได้)
    combo: 0,          // ตอบถูกติดกันกี่ข้อ
    bestCombo: 0,
    correct: 0,        // ตอบถูกทั้งหมด
    answered: 0,       // ตอบไปทั้งหมด (รวมหมดเวลา)
    queue: [],         // คำถามที่รอถาม
    current: null,     // คำถามที่กำลังถาม
    startedAt: 0,      // เวลาที่เริ่มแสดงคำถาม (ใช้คิดว่าตอบเร็วไหม)
    locked: false,     // true = กำลังเล่นแอนิเมชัน ห้ามกดตอบซ้ำ
  };
}

// XP ที่ต้องใช้เพื่ออัปเลเวลถัดไป (ยิ่งเลเวลสูงยิ่งต้องเยอะ)
const xpToNext = level => level * 50;

/* =========================================================
   หน้าเริ่มเกม
   ========================================================= */
function renderClasses() {
  $("classList").innerHTML = Object.entries(CLASSES).map(([key, c]) => `
    <button class="class-card" type="button" role="radio" data-class="${key}" aria-checked="${key === selectedClass}">
      ${SPRITES.svg(c.sprite)}
      <span class="class-name">${c.name}</span>
      <span class="class-stats">HP ${c.hp} · ATK ${c.atk}</span>
      <span class="class-desc">${c.desc}</span>
    </button>`).join("");
}

// รายชื่อด่านทางขวา: มอนสเตอร์ทั้ง 5 ตัวที่ต้องเจอ
function renderRoster() {
  $("roster").innerHTML = MONSTERS.map((m, i) => `
    <li class="roster-item${m.boss ? " is-boss" : ""}">
      ${SPRITES.svg(m.sprite)}
      <div>
        <span class="roster-name">${m.name}</span>
        <span class="roster-meta">HP ${m.hp} · ATK ${m.atk}</span>
      </div>
      <span class="roster-stage">${m.boss ? "BOSS" : `${i + 1}/${MONSTERS.length}`}</span>
    </li>`).join("");
}

$("classList").addEventListener("click", e => {
  const card = e.target.closest("[data-class]");
  if (!card) return;
  selectedClass = card.dataset.class;
  renderClasses();
  $("classList").querySelector(`[data-class="${selectedClass}"]`).focus();
});

// ปุ่มลูกศรซ้าย/ขวาเปลี่ยนอาชีพ (แบบ radio มาตรฐาน)
$("classList").addEventListener("keydown", e => {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
  e.preventDefault();
  const keys = Object.keys(CLASSES);
  const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
  selectedClass = keys[(keys.indexOf(selectedClass) + step + keys.length) % keys.length];
  renderClasses();
  $("classList").querySelector(`[data-class="${selectedClass}"]`).focus();
});

/* =========================================================
   เริ่มเกม / ออกมอนสเตอร์
   ========================================================= */
function startGame() {
  state = newState();
  $("playerSprite").innerHTML = SPRITES.svg(state.cls.sprite, state.cls.name);
  $("playerName").textContent = state.cls.name;
  $("potionIcon").innerHTML = SPRITES.svg("potion");
  showScreen("battle");
  spawnMonster();
  nextQuestion();
}

function spawnMonster() {
  const m = MONSTERS[state.stage];
  state.enemy = { ...m, maxHp: m.hp }; // คัดลอกมา จะได้ไม่แก้ข้อมูลต้นฉบับ
  $("enemySprite").innerHTML = SPRITES.svg(m.sprite, m.name);
  $("enemySprite").classList.remove("is-defeated");
  $("enemyName").textContent = m.name;
  $("stageText").textContent = m.boss ? "BOSS" : `${state.stage + 1}/${MONSTERS.length}`;
  $("enemyBox").classList.toggle("is-boss", !!m.boss);
  setLog(m.boss ? `บอส ${m.name} ปรากฏตัว` : `${m.name} ปรากฏตัว`);
  updateHUD();
}

/* =========================================================
   คำถาม + ตัวจับเวลา
   ========================================================= */

// ดึงคำถามถัดไป ถ้าหมดคลังแล้วจะสลับใหม่วนอีกรอบ
function takeQuestion() {
  if (state.queue.length === 0) state.queue = shuffle(QUESTIONS);
  const raw = state.queue.pop();
  // สลับตัวเลือก แต่จำไว้ว่าข้อไหนถูก
  const choices = shuffle(raw.choices.map((text, i) => ({ text, correct: i === raw.answer })));
  return { ...raw, choices };
}

function nextQuestion() {
  state.current = takeQuestion();
  state.locked = false;
  const q = state.current;

  $("topic").textContent = q.topic;
  $("questionText").textContent = q.q;
  // สร้างปุ่มตัวเลือก (ใช้ textContent กันคำถามที่มีเครื่องหมาย < > เช่น "<a>")
  $("choices").innerHTML = "";
  q.choices.forEach((c, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "choice";
    btn.dataset.index = i;
    btn.innerHTML = `<span class="key" aria-hidden="true">${i + 1}</span><span></span>`;
    btn.lastElementChild.textContent = c.text;
    $("choices").appendChild(btn);
  });

  startTimer();
  updateHUD();
}

function startTimer() {
  stopTimer();
  state.startedAt = Date.now();
  const total = SETTINGS.timePerQuestion;
  const tick = () => {
    const left = Math.max(0, total - (Date.now() - state.startedAt) / 1000);
    $("timerNum").textContent = Math.ceil(left);
    $("timerBar").style.transform = `scaleX(${left / total})`; // ใช้ transform ไม่ใช้ width จะได้ลื่น
    $("timerBar").classList.toggle("low", left <= 5);        // เหลือน้อยเปลี่ยนเป็นสีแดง
    if (left <= 0) answer(null);                              // หมดเวลา = นับเป็นตอบผิด
  };
  tick();
  timerId = setInterval(tick, 100);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

/* =========================================================
   ตอบคำถาม (index = ลำดับปุ่ม, null = หมดเวลา)
   ========================================================= */
function answer(index) {
  if (!state || state.locked) return;
  state.locked = true;
  stopTimer();

  const seconds = (Date.now() - state.startedAt) / 1000;
  const buttons = [...$("choices").children];
  const isCorrect = index !== null && state.current.choices[index].correct;
  state.answered++;

  // ระบายสีปุ่ม: ข้อที่ถูกเป็นสีเขียวเสมอ ข้อที่เลือกผิดเป็นสีแดง
  buttons.forEach((b, i) => {
    b.disabled = true;
    if (state.current.choices[i].correct) b.classList.add("right");
    else if (i === index) b.classList.add("wrong");
  });

  if (isCorrect) playerAttack(seconds);
  else enemyAttack(index === null);
}

// ผู้เล่นโจมตี
function playerAttack(seconds) {
  state.correct++;
  state.combo++;
  state.bestCombo = Math.max(state.bestCombo, state.combo);

  // ดาเมจ = พลังโจมตี + โบนัสคอมโบ (× คริติคอลถ้าตอบเร็ว)
  const comboBonus = Math.min(state.combo - 1, SETTINGS.comboMax) * SETTINGS.comboBonus;
  const isCrit = seconds <= SETTINGS.quickTime;
  let dmg = state.atk + comboBonus;
  if (isCrit) dmg = Math.round(dmg * state.cls.crit);

  state.enemy.hp = Math.max(0, state.enemy.hp - dmg);
  setLog(`${isCrit ? "คริติคอล · " : ""}ตอบถูก โจมตี ${state.enemy.name} ${dmg} หน่วย`);
  animate("playerBox", "lunge");
  animate("enemyBox", "hit");
  floatText("enemySprite", "-" + dmg, isCrit ? "crit" : "");
  updateHUD();

  setTimeout(() => {
    if (state.enemy.hp <= 0) defeatEnemy();
    else nextQuestion();
  }, 1000);
}

// มอนสเตอร์โจมตี (ตอบผิดหรือหมดเวลา)
function enemyAttack(timeout) {
  state.combo = 0;
  const dmg = state.enemy.atk;
  state.hp = Math.max(0, state.hp - dmg);
  setLog(`${timeout ? "หมดเวลา" : "ตอบผิด"} · ${state.enemy.name} โจมตีคุณ ${dmg} หน่วย`);
  animate("enemyBox", "lunge");
  animate("playerBox", "hit");
  floatText("playerSprite", "-" + dmg, "");
  updateHUD();

  // ให้เวลาดูเฉลยนานกว่าตอนตอบถูกนิดหนึ่ง
  setTimeout(() => {
    if (state.hp <= 0) endGame(false);
    else nextQuestion();
  }, 1600);
}

// ชนะมอนสเตอร์
function defeatEnemy() {
  const e = state.enemy;
  $("enemySprite").classList.add("is-defeated");

  // บอสแพ้ = จบเกม (ชนะ)
  if (e.boss) {
    setLog(`ปราบ ${e.name} สำเร็จ`);
    setTimeout(() => endGame(true), 1200);
    return;
  }

  let msg = `ปราบ ${e.name} สำเร็จ ได้ ${e.xp} XP`;
  if (Math.random() < SETTINGS.potionDropChance) { // สุ่มได้ยา
    state.potions++;
    msg += " · ได้ยา 1 ขวด";
  }
  msg += gainXp(e.xp);
  setLog(msg);
  updateHUD();

  setTimeout(() => {
    state.stage++;
    spawnMonster();
    nextQuestion();
  }, 1600);
}

// เพิ่ม XP และเช็กเลเวลอัป (คืนข้อความไว้ต่อท้าย log)
function gainXp(amount) {
  state.xp += amount;
  let text = "";
  while (state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level++;
    state.maxHp += 12;      // เลเวลอัป: เลือดสูงสุด +12
    state.atk += 4;         // พลังโจมตี +4
    state.hp = state.maxHp; // ฟื้นเลือดเต็ม
    text = ` · เลเวลอัปเป็น LV ${state.level}`;
    animate("playerBox", "levelup");
  }
  return text;
}

/* =========================================================
   ไอเทม: ยาฟื้นพลัง
   ========================================================= */
function usePotion() {
  if (!state || state.locked || state.potions <= 0 || state.hp >= state.maxHp) return;
  const before = state.hp;
  state.hp = Math.min(state.maxHp, state.hp + SETTINGS.potionHeal);
  state.potions--;
  floatText("playerSprite", "+" + (state.hp - before), "heal");
  setLog(`ใช้ยา ฟื้นพลัง ${state.hp - before} หน่วย`);
  updateHUD();
}

/* =========================================================
   อัปเดตตัวเลขและหลอดต่าง ๆ บนจอ
   (หลอดใช้ transform: scaleX แทนการเปลี่ยน width จะได้ลื่นบนเครื่องช้า)
   ========================================================= */
function updateHUD() {
  const s = state;
  $("playerLv").textContent = "LV " + s.level;
  $("playerHpText").textContent = `${s.hp}/${s.maxHp}`;
  $("playerHpBar").style.transform = `scaleX(${s.hp / s.maxHp})`;
  $("playerHpBar").classList.toggle("low", s.hp / s.maxHp <= 0.3);
  $("playerHpLabel").setAttribute("aria-label", `พลังชีวิตผู้เล่น ${s.hp} จาก ${s.maxHp}`);
  $("xpBar").style.transform = `scaleX(${s.xp / xpToNext(s.level)})`;

  $("enemyHpText").textContent = `${s.enemy.hp}/${s.enemy.maxHp}`;
  $("enemyHpBar").style.transform = `scaleX(${s.enemy.hp / s.enemy.maxHp})`;
  $("enemyHpLabel").setAttribute("aria-label", `พลังชีวิต ${s.enemy.name} ${s.enemy.hp} จาก ${s.enemy.maxHp}`);

  $("combo").textContent = s.combo >= 2 ? `คอมโบ ×${s.combo}` : "";
  $("potionCount").textContent = s.potions;
  $("potionBtn").disabled = s.potions <= 0 || s.hp >= s.maxHp;
}

function setLog(text) {
  $("log").textContent = text;
}

// เล่นแอนิเมชัน CSS ครั้งเดียว (ลบคลาสออกก่อนเพื่อให้เล่นซ้ำได้)
function animate(id, cls) {
  const el = $(id);
  el.classList.remove(cls);
  void el.offsetWidth; // บังคับเบราว์เซอร์รีเซ็ตแอนิเมชัน
  el.classList.add(cls);
}

// ตัวเลขดาเมจลอยขึ้นเหนือตัวละคร แล้วลบทิ้งเอง
function floatText(spriteId, text, type) {
  const el = document.createElement("span");
  el.className = "float " + type;
  el.textContent = text;
  el.setAttribute("aria-hidden", "true"); // ข้อความเดียวกันอยู่ใน log แล้ว
  $(spriteId).appendChild(el);
  // ลบหลัง 1 วินาที (ไม่ใช้ animationend เพราะถ้าผู้ใช้ปิดแอนิเมชัน event จะไม่เกิด)
  setTimeout(() => el.remove(), 1000);
}

/* =========================================================
   จบเกม + คะแนน
   ========================================================= */
function endGame(win) {
  stopTimer();
  const s = state;
  const kills = win ? MONSTERS.length : s.stage; // จำนวนมอนสเตอร์ที่ปราบได้
  const accuracy = s.answered ? Math.round((s.correct / s.answered) * 100) : 0;
  // สูตรคะแนน: ถูกข้อละ 10 + ปราบตัวละ 100 + เลเวล × 20 + (ถ้าชนะ) เลือดที่เหลือ × 2
  const score = s.correct * 10 + kills * 100 + s.level * 20 + (win ? s.hp * 2 : 0);

  const best = bestScore();
  const isNewBest = score > best;
  if (isNewBest) localStorage.setItem(BEST_KEY, score);

  // ภาพหน้าสรุป: ชนะ = ถ้วยรางวัล / แพ้ = มอนสเตอร์ที่เอาชนะเราได้
  $("resultSprite").innerHTML = win
    ? SPRITES.svg("trophy", "ถ้วยรางวัล")
    : SPRITES.svg(s.enemy.sprite, s.enemy.name);
  $("resultTitle").textContent = win ? "ปราบบั๊กหมดแล้ว เว็บรอด" : `แพ้ให้ ${s.enemy.name}`;
  $("resultSub").textContent = isNewBest
    ? "ทำสถิติใหม่ของคุณ"
    : `สถิติสูงสุดของคุณ ${best.toLocaleString("th-TH")} คะแนน`;
  $("resultStats").innerHTML = [
    ["คะแนน", score.toLocaleString("th-TH"), "is-score"],
    ["ตอบถูก", `${s.correct}/${s.answered} (${accuracy}%)`],
    ["ปราบมอนสเตอร์", `${kills}/${MONSTERS.length}`],
    ["เลเวล", s.level],
    ["คอมโบสูงสุด", s.bestCombo],
  ].map(([k, v, cls = ""]) => `<div class="${cls}"><dt>${k}</dt><dd>${v}</dd></div>`).join("");

  renderBest();
  showScreen("result");
  $("againBtn").focus();
}

function renderBest() {
  $("bestScore").textContent = bestScore().toLocaleString("th-TH");
}

/* =========================================================
   ผูกปุ่มและคีย์บอร์ด
   ========================================================= */
$("startBtn").addEventListener("click", startGame);
$("againBtn").addEventListener("click", () => {
  showScreen("start");
  $("startBtn").focus();
});
$("potionBtn").addEventListener("click", usePotion);

// คลิกตัวเลือกคำตอบ
$("choices").addEventListener("click", e => {
  const btn = e.target.closest(".choice");
  if (btn) answer(Number(btn.dataset.index));
});

// กดเลข 1-4 เพื่อตอบ, กด P เพื่อใช้ยา (เฉพาะตอนอยู่หน้าต่อสู้)
document.addEventListener("keydown", e => {
  if ($("screen-battle").hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = Number(e.key);
  if (n >= 1 && n <= 4) answer(n - 1);
  if (e.key.toLowerCase() === "p") usePotion();
});

// เริ่มต้น
renderClasses();
renderRoster();
renderBest();
