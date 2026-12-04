/* =========================================================
   game.js — ระบบเกมตอบคำถาม RPG "Bug Quest"
   ลำดับการทำงาน:
   เลือกดันเจียน + อาชีพ → เริ่มเกม (เพลงประจำดันเจียนเริ่มเล่น)
   → ป้ายเปิดตัวด่าน → ถามคำถาม (มีเวลานับถอยหลัง)
   → ตอบถูก: ผู้เล่นโจมตี / ตอบผิด: มอนสเตอร์โจมตี
   → มอนสเตอร์แพ้: ได้ XP (อาจเลเวลอัป) แล้วไปด่านถัดไป
   → ชนะบอสหรือเลือดหมด: หน้าสรุปผล
   ข้อมูลดันเจียน/คำถาม/มอนสเตอร์/อาชีพ อยู่ใน questions.js
   ภาพพิกเซลวาดโดย sprites.js  เสียงและเพลงมาจาก audio.js
   ========================================================= */

/* ---------- ตัวช่วยสั้น ๆ ---------- */
const $ = id => document.getElementById(id);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const DUNGEON_KEY = "bugquest-dungeon"; // จำดันเจียนที่เลือกล่าสุด

// คีย์เก็บคะแนนสูงสุด แยกตามดันเจียน
const bestKey = id => `bugquest-best-${id}`;
// ย้ายคะแนนจากเวอร์ชันเก่า (ตอนมีดันเจียนเดียว) มาเป็นของดันเจียนเว็บ
if (localStorage.getItem("bugquest-best") && !localStorage.getItem(bestKey("web"))) {
  localStorage.setItem(bestKey("web"), localStorage.getItem("bugquest-best"));
}
const bestScore = id => Number(localStorage.getItem(bestKey(id))) || 0;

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

// สั่นเครื่องเบา ๆ (ได้เฉพาะมือถือที่รองรับ เช่น Android)
// (เบราว์เซอร์อนุญาตให้สั่นได้หลังผู้ใช้แตะหน้าจอแล้วเท่านั้น เลยเช็ก userActivation ก่อน)
const buzz = ms => {
  const touched = !navigator.userActivation || navigator.userActivation.hasBeenActive;
  if (navigator.vibrate && touched && !AUDIO.isMuted()) navigator.vibrate(ms);
};

/* ---------- สถานะเกม (ทุกค่าที่เปลี่ยนระหว่างเล่นอยู่ในนี้) ---------- */
let selectedClass = "warrior"; // อาชีพที่เลือกในหน้าแรก
let selectedDungeon = DUNGEONS.some(d => d.id === localStorage.getItem(DUNGEON_KEY))
  ? localStorage.getItem(DUNGEON_KEY) : DUNGEONS[0].id;
let state = null;              // สร้างใหม่ทุกครั้งที่กดเริ่มเกม
let timerId = null;            // ตัวจับเวลาของ setInterval

const currentDungeon = () => DUNGEONS.find(d => d.id === selectedDungeon);

function newState() {
  const c = CLASSES[selectedClass];
  return {
    cls: c,
    dungeon: currentDungeon(),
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
    locked: true,      // true = ห้ามกดตอบ (กำลังเล่นแอนิเมชัน/ป้ายเปิดตัว)
    // ---- สกิล ----
    skills: SKILLS[selectedClass], // สกิล 3 อันของอาชีพนี้ (ลำดับ = ปุ่ม Q / W / E)
    cd: [0, 0, 0],     // คูลดาวน์ที่เหลือของแต่ละสกิล (หน่วย = ข้อ)
    charge: 0,         // แต้มสะสมอันติ (ตอบถูก +1)
    power: 1,          // ตัวคูณดาเมจของการตอบถูกครั้งถัดไป (จากสกิลแบบ power)
    block: null,       // สกิลกันการโจมตีครั้งถัดไป (ถ้ามี)
    buffs: [],         // บัฟที่อยู่ได้หลายข้อ เช่น { name, turns, atkMult, enemyAtk, immune }
    skillsUsed: 0,     // ใช้สกิลไปกี่ครั้ง (โชว์ในหน้าสรุป)
  };
}

// รวมค่าจากบัฟที่ยังอยู่ เช่น ตัวคูณดาเมจทั้งหมด
const buffMult = key => state.buffs.reduce((m, b) => m * (b[key] || 1), 1);
const isImmune = () => state.buffs.some(b => b.immune);

// XP ที่ต้องใช้เพื่ออัปเลเวลถัดไป (ยิ่งเลเวลสูงยิ่งต้องเยอะ)
const xpToNext = level => level * 50;

/* =========================================================
   หน้าเริ่มเกม: เลือกดันเจียน / อาชีพ / ดูรายชื่อด่าน
   ========================================================= */
function renderDungeons() {
  $("dungeonList").innerHTML = DUNGEONS.map(d => `
    <button class="dungeon-card" type="button" role="radio" data-dungeon="${d.id}" aria-checked="${d.id === selectedDungeon}">
      ${SPRITES.svg(d.sprite)}
      <span class="dungeon-name">${d.name}</span>
      <span class="dungeon-meta">${d.blurb}</span>
      <span class="dungeon-stats px">${d.questions.length} Q · BEST ${bestScore(d.id).toLocaleString("th-TH")}</span>
    </button>`).join("");
  $("startTitle").textContent = currentDungeon().title;
}

function renderClasses() {
  $("classList").innerHTML = Object.entries(CLASSES).map(([key, c]) => `
    <button class="class-card" type="button" role="radio" data-class="${key}" aria-checked="${key === selectedClass}">
      ${SPRITES.svg(c.sprite)}
      <span class="class-name">${c.name}</span>
      <span class="class-stats">HP ${c.hp} · ATK ${c.atk}</span>
      <span class="class-desc">${c.desc}</span>
    </button>`).join("");
  renderSkillPreview();
}

// ข้อความสั้น ๆ บอกเงื่อนไขของสกิล: "CD 3 ข้อ" หรือ "ชาร์จ 6 ข้อ"
const skillCost = s => s.type === "ult" ? `ชาร์จ ${s.charge} ข้อ` : `CD ${s.cd} ข้อ`;
const SKILL_KEYS = ["Q", "W", "E"];

// ใต้การ์ดอาชีพ: โชว์สกิล 3 อันของอาชีพที่เลือก (ธรรมดา 2 + อันติ 1)
function renderSkillPreview() {
  const c = CLASSES[selectedClass];
  $("skillPreviewTitle").textContent = `สกิลของ${c.name}`;
  $("skillPreview").innerHTML = SKILLS[selectedClass].map((s, i) => `
    <li class="skill-row${s.type === "ult" ? " is-ult" : ""}">
      <span class="skill-tag px">${s.type === "ult" ? "ULT" : "SKILL"}</span>
      <div>
        <span class="skill-row-name">${s.name}<span class="skill-row-cost">${skillCost(s)} · ปุ่ม ${SKILL_KEYS[i]}</span></span>
        <span class="skill-row-desc">${s.desc}</span>
      </div>
    </li>`).join("");
}

// รายชื่อด่านทางขวา: มอนสเตอร์ทั้ง 5 ตัวของดันเจียนที่เลือก
function renderRoster() {
  const list = currentDungeon().monsters;
  // style="--i" = ลำดับ ใช้หน่วงเวลาให้แต่ละแถวสไลด์เข้ามาทีละตัว
  $("roster").innerHTML = list.map((m, i) => `
    <li class="roster-item${m.boss ? " is-boss" : ""}" style="--i:${i}">
      ${SPRITES.svg(m.sprite)}
      <div>
        <span class="roster-name">${m.name}</span>
        <span class="roster-meta">HP ${m.hp} · ATK ${m.atk}</span>
      </div>
      <span class="roster-stage">${m.boss ? "BOSS" : `${i + 1}/${list.length}`}</span>
    </li>`).join("");
}

function renderStart() {
  renderDungeons();
  renderClasses();
  renderRoster();
  renderBest();
}

// กลุ่มปุ่มแบบ radio: คลิก หรือกดลูกศรซ้าย/ขวาเพื่อเปลี่ยนตัวเลือก
function radioGroup(listId, attr, getKeys, getValue, setValue) {
  const pick = value => {
    setValue(value);
    AUDIO.sfx("select");
    renderStart();
    $(listId).querySelector(`[${attr}="${value}"]`).focus();
  };
  $(listId).addEventListener("click", e => {
    const card = e.target.closest(`[${attr}]`);
    if (card) pick(card.getAttribute(attr));
  });
  $(listId).addEventListener("keydown", e => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const keys = getKeys();
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    pick(keys[(keys.indexOf(getValue()) + step + keys.length) % keys.length]);
  });
}
radioGroup("classList", "data-class", () => Object.keys(CLASSES), () => selectedClass, v => { selectedClass = v; });
radioGroup("dungeonList", "data-dungeon", () => DUNGEONS.map(d => d.id), () => selectedDungeon, v => {
  selectedDungeon = v;
  localStorage.setItem(DUNGEON_KEY, v);
});

/* =========================================================
   เริ่มเกม / ออกมอนสเตอร์ (พร้อมป้ายเปิดตัวด่าน)
   ========================================================= */
function startGame() {
  AUDIO.unlock();              // เบราว์เซอร์ยอมให้มีเสียงหลังผู้ใช้กดปุ่มเท่านั้น
  AUDIO.sfx("start");
  $("startBtn").disabled = true; // กันกดซ้ำระหว่างประตูกำลังปิด
  // ประตูดันเจียนปิดลง → สลับเป็นหน้าต่อสู้ → ประตูเปิดออก
  enterGate(() => {
    state = newState();
    $("playerSprite").innerHTML = SPRITES.svg(state.cls.sprite, state.cls.name);
    $("playerName").textContent = state.cls.name;
    $("potionIcon").innerHTML = SPRITES.svg("potion");
    renderSkillButtons();
    showScreen("battle");
    $("startBtn").disabled = false;
    AUDIO.play(state.dungeon.music); // เพลงประจำดันเจียน
    spawnMonster();
  });
}

// แอนิเมชันประตูดันเจียน: บานซ้าย-ขวาปิดเข้าหากัน มีชื่อดันเจียนตรงกลาง แล้วเปิดออก
function enterGate(onClosed) {
  if (reduceMotion.matches) { onClosed(); return; }
  const gate = $("gate");
  $("gateName").textContent = currentDungeon().name;
  gate.hidden = false;
  gate.className = "gate is-closing";
  setTimeout(() => AUDIO.sfx("gate"), 380);   // เสียงประตูกระแทกตอนปิดสนิท
  setTimeout(() => {
    onClosed();
    gate.className = "gate is-opening";
    setTimeout(() => { gate.hidden = true; }, 550);
  }, 950);
}

function spawnMonster() {
  const list = state.dungeon.monsters;
  const m = list[state.stage];
  state.enemy = { ...m, maxHp: m.hp }; // คัดลอกมา จะได้ไม่แก้ข้อมูลต้นฉบับ
  state.locked = true;
  $("enemySprite").innerHTML = SPRITES.svg(m.sprite, m.name);
  $("enemySprite").classList.remove("is-defeated");
  $("enemyName").textContent = m.name;
  $("stageText").textContent = m.boss ? "BOSS" : `${state.stage + 1}/${list.length}`;
  $("enemyBox").classList.toggle("is-boss", !!m.boss);
  setLog(m.boss ? `บอส ${m.name} ปรากฏตัว` : `${m.name} ปรากฏตัว`);
  updateHUD();

  // เคลียร์คำถามเก่าระหว่างป้ายเปิดตัว
  stopTimer();
  $("questionText").textContent = "เตรียมตัว…";
  $("choices").innerHTML = "";
  $("timerBar").style.transform = "scaleX(1)";
  $("timerNum").textContent = SETTINGS.timePerQuestion;

  // ป้ายเปิดตัวด่าน: "STAGE 2 · ค้างคาว 404" หรือ "BOSS" สีแดง
  $("introTag").textContent = m.boss ? "BOSS" : `STAGE ${state.stage + 1}`;
  $("introName").textContent = m.name;
  $("stageIntro").classList.toggle("is-boss", !!m.boss);
  $("stageIntro").classList.remove("is-ult");
  animate("stageIntro", "is-showing");
  AUDIO.sfx(m.boss ? "boss" : "stage");
  if (m.boss) {
    shake("hard");
    // ดันเจียนที่มีเพลงบอสแยก: เปลี่ยนเพลงหลังเสียงเปิดตัวบอสจบ
    if (state.dungeon.bossMusic) setTimeout(() => AUDIO.play(state.dungeon.bossMusic), 700);
  }

  setTimeout(nextQuestion, reduceMotion.matches ? 500 : m.boss ? 1900 : 1300);
}

/* =========================================================
   คำถาม + ตัวจับเวลา
   ========================================================= */

// ดึงคำถามถัดไปของดันเจียนนี้ ถ้าหมดคลังแล้วจะสลับใหม่วนอีกรอบ
function takeQuestion() {
  if (state.queue.length === 0) state.queue = shuffle(state.dungeon.questions);
  const raw = state.queue.pop();
  // สลับตัวเลือก แต่จำไว้ว่าข้อไหนถูก
  const choices = shuffle(raw.choices.map((text, i) => ({ text, correct: i === raw.answer })));
  return { ...raw, choices };
}

function nextQuestion() {
  if ($("screen-battle").hidden) return; // กดออกไปแล้ว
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
  // ข้อที่โดนสกิลตาทิพย์ตัดทิ้งแล้ว กดไม่ได้ (กันกดเลขบนคีย์บอร์ด)
  if (index !== null && $("choices").children[index].disabled) return;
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

  // ตอบไป 1 ข้อ: คูลดาวน์ลด 1 และบัฟแบบหลายข้อเหลือน้อยลง 1
  state.cd = state.cd.map(n => Math.max(0, n - 1));
  state.buffs = state.buffs
    .map(b => ({ ...b, turns: b.turns - 1 }))
    .filter(b => b.turns > 0);
  updateHUD();
}

// ผู้เล่นโจมตี
function playerAttack(seconds) {
  state.correct++;
  state.combo++;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.charge = Math.min(state.charge + 1, ultSkill().charge); // สะสมอันติ

  // ดาเมจ = (พลังโจมตี + โบนัสคอมโบ) × คริติคอลถ้าตอบเร็ว × สกิล/บัฟที่ทำงานอยู่
  const comboBonus = Math.min(state.combo - 1, SETTINGS.comboMax) * SETTINGS.comboBonus;
  const isCrit = seconds <= (state.cls.quick || SETTINGS.quickTime); // โรกมีช่วงเวลาติดคริยาวกว่า
  const powered = state.power > 1;
  let dmg = state.atk + comboBonus;
  if (isCrit) dmg *= state.cls.crit;
  dmg = Math.round(dmg * state.power * buffMult("atkMult"));
  state.power = 1; // สกิลแบบ power ใช้ได้ครั้งเดียว

  state.enemy.hp = Math.max(0, state.enemy.hp - dmg);
  setLog(`${isCrit ? "คริติคอล · " : ""}${powered ? "ฟันเต็มแรง · " : ""}ตอบถูก โจมตี ${state.enemy.name} ${dmg} หน่วย`);
  AUDIO.sfx(isCrit ? "crit" : "correct");
  if (isCrit) shake("soft");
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
  const why = timeout ? "หมดเวลา" : "ตอบผิด";

  // สกิลกันการโจมตี (โล่สะท้อน / ระเบิดควัน): กันได้ทั้งหมด 1 ครั้ง
  if (state.block) {
    const b = state.block;
    state.block = null;
    if (!b.keepCombo) state.combo = 0;
    let text = `${why} · ${b.name} กันการโจมตีของ ${state.enemy.name} ไว้ได้`;
    AUDIO.sfx("dodge");
    animate("enemyBox", "lunge");
    floatText("playerSprite", "BLOCK", "heal");
    if (b.reflect) {
      const back = Math.round(state.enemy.atk * b.reflect);
      state.enemy.hp = Math.max(0, state.enemy.hp - back);
      text += ` และสะท้อนกลับ ${back} หน่วย`;
      setTimeout(() => { animate("enemyBox", "hit"); floatText("enemySprite", "-" + back, ""); }, 250);
    }
    if (b.keepCombo && state.combo) text += " (คอมโบยังอยู่)";
    setLog(text);
    updateHUD();
    setTimeout(() => {
      if (state.enemy.hp <= 0) defeatEnemy();
      else nextQuestion();
    }, 1600);
    return;
  }
  state.combo = 0;

  // บัฟไม่โดนดาเมจ (ป้อมปราการ) หรือ โรกหลบได้ตามโอกาส
  const immune = isImmune();
  if (immune || Math.random() < (state.cls.dodge || 0)) {
    setLog(immune ? `${why} · ป้อมปราการกันดาเมจไว้ทั้งหมด` : `${why} · แต่หลบการโจมตีของ ${state.enemy.name} ได้`);
    AUDIO.sfx("dodge");
    animate("enemyBox", "lunge");
    floatText("playerSprite", immune ? "BLOCK" : "MISS", "heal");
    updateHUD();
    setTimeout(nextQuestion, 1600);
    return;
  }

  // ผู้กล้าโล่: ลดดาเมจตามค่า defense / เสียงคำราม: มอนสเตอร์ตีเบาลง (ปัดเป็นจำนวนเต็ม อย่างน้อย 1)
  const dmg = Math.max(1, Math.round(state.enemy.atk * buffMult("enemyAtk") * (1 - (state.cls.defense || 0))));
  state.hp = Math.max(0, state.hp - dmg);
  setLog(`${why} · ${state.enemy.name} โจมตีคุณ ${dmg} หน่วย${state.cls.defense ? " (โล่ช่วยกันไว้)" : ""}`);
  AUDIO.sfx("wrong");
  setTimeout(() => AUDIO.sfx("hurt"), 120);
  shake(state.enemy.boss ? "hard" : "soft");
  buzz(state.enemy.boss ? 120 : 60);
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
  AUDIO.sfx("defeat");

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
    setTimeout(() => AUDIO.sfx("levelup"), 250);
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
  AUDIO.sfx("potion");
  floatText("playerSprite", "+" + (state.hp - before), "heal");
  setLog(`ใช้ยา ฟื้นพลัง ${state.hp - before} หน่วย`);
  updateHUD();
}

/* =========================================================
   สกิล: ธรรมดา 2 อัน (มีคูลดาวน์) + อันติ 1 อัน (ต้องสะสมแต้ม)
   ข้อมูลสกิลอยู่ใน SKILLS ใน questions.js
   ========================================================= */
const ultSkill = () => state.skills.find(s => s.type === "ult");

// สกิลนี้กดได้ตอนนี้ไหม
function skillReady(i) {
  const s = state.skills[i];
  if (state.locked) return false;                        // ระหว่างแอนิเมชัน/ยังไม่มีคำถาม
  if (s.type === "ult" ? state.charge < s.charge : state.cd[i] > 0) return false;
  // สกิลที่ฟื้นเลือดอย่างเดียว ไม่ต้องให้กดตอนเลือดเต็ม
  if (s.heal && !s.turns && state.hp >= state.maxHp) return false;
  // กันการโจมตีซ้อนกันไม่ได้ (ยังมีอันเดิมค้างอยู่)
  if (s.block && state.block) return false;
  return true;
}

function useSkill(i) {
  if (!state || !state.skills[i] || !skillReady(i)) return;
  const s = state.skills[i];
  const isUlt = s.type === "ult";
  const notes = [];   // ข้อความผลของสกิล เอาไปต่อกันใน log
  state.skillsUsed++;
  if (isUlt) state.charge = 0; else state.cd[i] = s.cd;

  AUDIO.sfx(isUlt ? "ult" : "skill");
  animate("playerBox", isUlt ? "levelup" : "cast");
  if (isUlt) {
    shake("hard");
    buzz(80);
    // ป้ายใหญ่กลางสนาม ใช้ป้ายเดียวกับป้ายเปิดด่าน
    $("introTag").textContent = "ULTIMATE";
    $("introName").textContent = s.name;
    $("stageIntro").classList.remove("is-boss");
    $("stageIntro").classList.add("is-ult");
    animate("stageIntro", "is-showing");
  }

  // ฟื้นเลือด
  if (s.heal) {
    const before = state.hp;
    state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * s.heal));
    if (state.hp > before) {
      floatText("playerSprite", "+" + (state.hp - before), "heal");
      notes.push(`ฟื้นเลือด ${state.hp - before}`);
    }
  }
  // ได้ยาเพิ่ม
  if (s.potion) {
    state.potions += s.potion;
    notes.push(`ได้ยา ${s.potion} ขวด`);
  }
  // ตัดตัวเลือกผิดทิ้ง
  if (s.cut) {
    const wrong = [...$("choices").children].filter((b, k) => !b.disabled && !state.current.choices[k].correct);
    shuffle(wrong).slice(0, s.cut).forEach(b => { b.disabled = true; b.classList.add("is-cut"); });
    notes.push(`ตัดตัวเลือกผิดทิ้ง ${s.cut} ข้อ`);
  }
  // บัฟตอบถูกครั้งถัดไป / กันการโจมตีครั้งถัดไป / บัฟหลายข้อ
  if (s.power) { state.power = s.power; notes.push(`ตอบถูกครั้งถัดไป ดาเมจ ×${s.power}`); }
  if (s.block) { state.block = { name: s.name, reflect: s.reflect, keepCombo: s.keepCombo }; notes.push("พร้อมกันการโจมตีครั้งถัดไป"); }
  if (s.turns) {
    state.buffs.push({ name: s.name, turns: s.turns, atkMult: s.atkMult, enemyAtk: s.enemyAtk, immune: s.immune });
    notes.push(`มีผล ${s.turns} ข้อ`);
  }

  // โจมตีทันที (ไม่ต้องตอบ) ถ้ามีหลายครั้งจะตีรัวทีละนิด
  if (s.dmg) {
    const hits = s.hits || 1;
    const per = Math.max(1, Math.round(state.atk * s.dmg));
    const total = Math.min(state.enemy.hp, per * hits);
    state.enemy.hp = Math.max(0, state.enemy.hp - per * hits);
    for (let k = 0; k < hits; k++) {
      setTimeout(() => {
        animate("enemyBox", "hit");
        floatText("enemySprite", "-" + per, isUlt ? "crit" : "");
        if (k > 0) AUDIO.sfx("correct");
      }, 200 + k * 160);
    }
    animate("playerBox", "lunge");
    notes.push(`โจมตี ${state.enemy.name} ${hits > 1 ? `${hits} ครั้ง รวม ` : ""}${total} หน่วย`);

    // มอนสเตอร์แพ้จากสกิล: ปิดคำถามข้อนี้ทิ้ง ไม่นับว่าตอบ
    if (state.enemy.hp <= 0) {
      state.locked = true;
      stopTimer();
      [...$("choices").children].forEach(b => { b.disabled = true; });
      setTimeout(defeatEnemy, 500 + hits * 160);
    }
  }

  setLog(`${isUlt ? "อันติ" : "สกิล"} ${s.name} · ${notes.join(" · ")}`);
  updateHUD();
}

// สร้างปุ่มสกิล 3 ปุ่มตอนเริ่มเกม (ชื่อ/คำอธิบายเปลี่ยนตามอาชีพ)
function renderSkillButtons() {
  $("skills").innerHTML = state.skills.map((s, i) => `
    <button class="skill-btn${s.type === "ult" ? " is-ult" : ""}" type="button" data-skill="${i}"
      title="${s.name}: ${s.desc}" aria-label="${s.type === "ult" ? "อันติ" : "สกิล"} ${s.name}: ${s.desc}">
      <span class="key" aria-hidden="true">${SKILL_KEYS[i]}</span>
      <span class="skill-name">${s.name}</span>
      <span class="skill-state px" id="skillState${i}"></span>
      ${s.type === "ult" ? `<i class="skill-charge" aria-hidden="true"><b id="skillCharge${i}"></b></i>` : ""}
    </button>`).join("");
}

// อัปเดตปุ่มสกิล: พร้อม / คูลดาวน์เหลือกี่ข้อ / แต้มอันติ
function updateSkills() {
  state.skills.forEach((s, i) => {
    const btn = $("skills").children[i];
    const label = $("skillState" + i);
    btn.disabled = !skillReady(i);
    if (s.type === "ult") {
      const full = state.charge >= s.charge;
      label.textContent = full ? "READY" : `${state.charge}/${s.charge}`;
      $("skillCharge" + i).style.transform = `scaleX(${state.charge / s.charge})`;
      btn.classList.toggle("is-full", full);
    } else {
      label.textContent = state.cd[i] > 0 ? `CD ${state.cd[i]}` : "READY";
    }
  });

  // ป้ายบัฟที่ทำงานอยู่ (โชว์ในแถวบนของกล่องคำถาม)
  const chips = [];
  if (state.power > 1) chips.push(`ดาเมจ ×${state.power}`);
  if (state.block) chips.push(state.block.name);
  state.buffs.forEach(b => chips.push(`${b.name} ${b.turns} ข้อ`));
  $("buffs").innerHTML = chips.map(t => `<span class="buff">${t}</span>`).join("");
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
  updateSkills();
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

// สั่นจอ: "soft" = เบา (คริติคอล/โดนตี), "hard" = แรง (บอส)
function shake(level) {
  const arena = $("arena");
  arena.classList.remove("shake-soft", "shake-hard");
  void arena.offsetWidth;
  arena.classList.add("shake-" + level);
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
  AUDIO.stop();
  AUDIO.sfx(win ? "win" : "lose");
  const s = state;
  const total = s.dungeon.monsters.length;
  const kills = win ? total : s.stage; // จำนวนมอนสเตอร์ที่ปราบได้
  const accuracy = s.answered ? Math.round((s.correct / s.answered) * 100) : 0;
  // สูตรคะแนน: ถูกข้อละ 10 + ปราบตัวละ 100 + เลเวล × 20 + (ถ้าชนะ) เลือดที่เหลือ × 2
  const score = s.correct * 10 + kills * 100 + s.level * 20 + (win ? s.hp * 2 : 0);

  const best = bestScore(s.dungeon.id);
  const isNewBest = score > best;
  if (isNewBest) localStorage.setItem(bestKey(s.dungeon.id), score);

  // ภาพหน้าสรุป: ชนะ = ถ้วยรางวัล / แพ้ = มอนสเตอร์ที่เอาชนะเราได้
  $("resultSprite").innerHTML = win
    ? SPRITES.svg("trophy", "ถ้วยรางวัล")
    : SPRITES.svg(s.enemy.sprite, s.enemy.name);
  $("resultTitle").textContent = win ? s.dungeon.winTitle : `แพ้ให้ ${s.enemy.name}`;
  $("resultSub").textContent = isNewBest
    ? `ทำสถิติใหม่ใน${s.dungeon.name}`
    : `สถิติสูงสุดใน${s.dungeon.name} ${best.toLocaleString("th-TH")} คะแนน`;
  $("resultStats").innerHTML = [
    ["คะแนน", score.toLocaleString("th-TH"), "is-score"],
    ["ตอบถูก", `${s.correct}/${s.answered} (${accuracy}%)`],
    ["ปราบมอนสเตอร์", `${kills}/${total}`],
    ["เลเวล", s.level],
    ["คอมโบสูงสุด", s.bestCombo],
    ["ใช้สกิล", `${s.skillsUsed} ครั้ง`],
  ].map(([k, v, cls = ""]) => `<div class="${cls}"><dt>${k}</dt><dd>${v}</dd></div>`).join("");

  renderBest();
  showScreen("result");
  $("againBtn").focus();
}

function renderBest() {
  $("bestScore").textContent = bestScore(selectedDungeon).toLocaleString("th-TH");
}

/* =========================================================
   ปุ่มเสียง
   ========================================================= */
function renderSoundBtn() {
  const on = !AUDIO.isMuted();
  $("soundBtn").setAttribute("aria-pressed", String(on));
  $("soundBtn").setAttribute("aria-label", on ? "เสียง: เปิด" : "เสียง: ปิด");
  $("soundBtn").querySelector("use").setAttribute("href", on ? "#i-sound" : "#i-mute");
}
$("soundBtn").addEventListener("click", () => {
  AUDIO.unlock();
  AUDIO.setMuted(!AUDIO.isMuted());
  renderSoundBtn();
  // เปิดเสียงกลับมาระหว่างเล่น = เล่นเพลงต่อ
  // (ถ้ากำลังสู้บอสในดันเจียนที่มีเพลงบอส ให้เล่นเพลงบอสต่อ)
  if (!AUDIO.isMuted() && state && !$("screen-battle").hidden) {
    AUDIO.play(state.enemy && state.enemy.boss && state.dungeon.bossMusic || state.dungeon.music);
  }
});

/* =========================================================
   ผูกปุ่มและคีย์บอร์ด
   ========================================================= */
$("startBtn").addEventListener("click", startGame);
$("againBtn").addEventListener("click", () => {
  showScreen("start");
  renderStart();
  $("startBtn").focus();
});
$("potionBtn").addEventListener("click", usePotion);

// คลิกปุ่มสกิล
$("skills").addEventListener("click", e => {
  const btn = e.target.closest(".skill-btn");
  if (btn) useSkill(Number(btn.dataset.skill));
});

// คลิกตัวเลือกคำตอบ
$("choices").addEventListener("click", e => {
  const btn = e.target.closest(".choice");
  if (btn) answer(Number(btn.dataset.index));
});

// กดเลข 1-4 เพื่อตอบ, Q / W / E ใช้สกิล, P ใช้ยา (เฉพาะตอนอยู่หน้าต่อสู้)
document.addEventListener("keydown", e => {
  if ($("screen-battle").hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = Number(e.key);
  const key = e.key.toUpperCase();
  if (n >= 1 && n <= 4) answer(n - 1);
  if (SKILL_KEYS.includes(key)) useSkill(SKILL_KEYS.indexOf(key));
  if (key === "P") usePotion();
});

// เริ่มต้น
renderStart();
renderSoundBtn();
