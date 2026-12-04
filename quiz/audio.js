/* =========================================================
   audio.js — เสียงแบบเกม 8-bit สร้างด้วยโค้ดล้วน (Web Audio API)
   ไม่มีไฟล์เสียงเลย ทุกเสียงสังเคราะห์จากคลื่นแบบเครื่องเกมยุคเก่า:
   - pulse (สี่เหลี่ยมแคบ) = ทำนองหลัก
   - triangle (สามเหลี่ยม)  = เบส
   - noise (สัญญาณรบกวน)   = กลอง/ฉาบ

   วิธีใช้จาก game.js:
     AUDIO.unlock()        เรียกตอนผู้เล่นกดปุ่มครั้งแรก (เบราว์เซอร์บังคับ)
     AUDIO.play("redline") เริ่มเพลง   AUDIO.stop() หยุดเพลง
     AUDIO.sfx("correct")  เล่นเสียงเอฟเฟกต์
     AUDIO.setMuted(true)  ปิดเสียงทั้งหมด

   เพลงทั้งสองเพลงในไฟล์นี้แต่งขึ้นใหม่ทั้งหมด (ไม่ได้ลอกเพลงใคร)
   ========================================================= */
const AUDIO = (() => {
  const MUTE_KEY = "bugquest-muted";
  let ctx = null;                 // AudioContext (สร้างตอนผู้ใช้กดครั้งแรก)
  let master, musicBus, sfxBus;   // ตัวปรับความดัง: รวม / เพลง / เอฟเฟกต์
  let noiseBuf, pulseWave;
  let muted = localStorage.getItem(MUTE_KEY) === "1";
  let song = null;                // เพลงที่กำลังเล่น { track, step, next, timer }

  /* ---------- เตรียมระบบเสียง ---------- */
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return; // เบราว์เซอร์เก่ามาก ไม่มีเสียงก็เล่นได้ปกติ
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.1;  musicBus.connect(master);
      sfxBus = ctx.createGain();   sfxBus.gain.value = 0.22;   sfxBus.connect(master);

      // สัญญาณรบกวน 1 วินาที (ใช้ทำเสียงกลอง)
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      // คลื่น pulse ความกว้าง 25% (เสียงแหลมใส ๆ แบบเกม 8-bit) สร้างจากอนุกรมฟูเรียร์
      const n = 64, real = new Float32Array(n), imag = new Float32Array(n);
      for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25);
      pulseWave = ctx.createPeriodicWave(real, imag);
    }
    if (ctx.state === "suspended") ctx.resume();
  }

  // ชื่อโน้ต → ความถี่ เช่น "A4" → 440, "F#5" → 739.99
  const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  function freq(note) {
    const m = note.match(/^([A-G]#?)(\d)$/);
    const midi = (Number(m[2]) + 1) * 12 + NAMES.indexOf(m[1]);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  /* ---------- เครื่องกำเนิดเสียงพื้นฐาน ---------- */
  // โน้ต 1 ตัว: wave = "pulse" | "square" | "triangle", slide = ไถความถี่ไปหาค่านี้
  function tone(f, t, dur, { wave = "pulse", vol = 0.5, bus = sfxBus, slide = 0 } = {}) {
    const osc = ctx.createOscillator();
    if (wave === "pulse") osc.setPeriodicWave(pulseWave);
    else osc.type = wave;
    osc.frequency.setValueAtTime(f, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);   // เข้าเร็ว
    g.gain.setValueAtTime(vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);  // จางออก
    osc.connect(g).connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // เสียงซ่า (กลองสแนร์/ฉาบ): type = ชนิดตัวกรอง, cut = ความถี่ตัด
  function hiss(t, dur, { vol = 0.4, bus = sfxBus, type = "highpass", cut = 6000 } = {}) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cut;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(bus);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // กลอง: k = กลองเตะ, s = สแนร์, h = ไฮแฮท
  function drum(ch, t) {
    if (ch === "k") tone(140, t, 0.13, { wave: "triangle", vol: 0.9, bus: musicBus, slide: 40 });
    if (ch === "s") { hiss(t, 0.12, { vol: 0.5, bus: musicBus, type: "bandpass", cut: 1800 }); tone(190, t, 0.06, { wave: "triangle", vol: 0.4, bus: musicBus }); }
    if (ch === "h") hiss(t, 0.035, { vol: 0.22, bus: musicBus, cut: 7500 });
  }

  /* =========================================================
     เพลง (แต่งใหม่ทั้งหมด)
     เขียนทีละห้อง ห้องละ 16 ช่อง (โน้ตตัวละ 1/16)
       ชื่อโน้ต = เล่นโน้ตนั้น,  - = ลากเสียงต่อ,  . = เงียบ
     drums: k = เตะ, s = สแนร์, h = ไฮแฮท, . = เงียบ
     ========================================================= */
  const TRACKS = {
    // ดันเจียนยานยนต์ "Redline Rally": เร็ว คึกคัก เหมือนแข่งรถ (E minor, 150 bpm)
    redline: {
      bpm: 150,
      lead: [
        "E5 - . E5 G5 - A5 - B5 - - - A5 - G5 -",
        "E5 - . E5 G5 - A5 - D6 - - - B5 - - -",
        "C6 - . C6 B5 - A5 - G5 - - - A5 - B5 -",
        "A5 - G5 - F#5 - D5 - E5 - - - . . . .",
        "B5 - . B5 A5 - G5 - E5 - G5 - A5 - - -",
        "G5 - . G5 F#5 - E5 - D5 - E5 - F#5 - - -",
        "C6 - B5 - A5 - G5 - A5 - B5 - C6 - D6 -",
        "B5 - - - A5 - F#5 - E5 - - - . . E5 F#5",
      ],
      bass: [
        "E2 . E3 . E2 . E3 . E2 . E3 . E2 . E3 .",
        "G2 . G3 . G2 . G3 . G2 . G3 . G2 . G3 .",
        "C2 . C3 . C2 . C3 . C2 . C3 . C2 . C3 .",
        "B1 . B2 . B1 . B2 . B1 . B2 . B1 . B2 .",
        "E2 . E3 . E2 . E3 . E2 . E3 . E2 . E3 .",
        "D2 . D3 . D2 . D3 . D2 . D3 . D2 . D3 .",
        "C2 . C3 . C2 . C3 . D2 . D3 . D2 . D3 .",
        "B1 . B2 . B1 . B2 . B1 . B2 . B1 . B2 .",
      ],
      drums: "k.h.s.h.kkh.s.h.",
    },
    // ศึกบอสดันเจียนยานยนต์ "Overheat": ดุดัน เร่งเร้า เบสวิ่ง 16 ส่วนตลอด (D minor, 168 bpm)
    overheat: {
      bpm: 168,
      lead: [
        "D5 - D5 - F5 - D5 - G5 - F5 - E5 - C5 -",
        "D5 - - - A4 - - - C5 - D5 - . . . .",
        "F5 - F5 - A5 - F5 - A#5 - A5 - G5 - E5 -",
        "F5 - - - E5 - - - C#5 - - - . . . .",
        "D6 - . D6 C6 - A#5 - A5 - G5 - F5 - E5 -",
        "F5 - G5 - A5 - - - D5 - - - . . . .",
        "A#5 - A5 - G5 - F5 - G5 - A5 - A#5 - C6 -",
        "A5 - - - C#6 - - - D6 - - - . . . .",
      ],
      bass: [
        "D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3",
        "A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2",
        "A#1 A#2 A#1 A#2 A#1 A#2 A#1 A#2 A#1 A#2 A#1 A#2 A#1 A#2 A#1 A#2",
        "A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2",
        "D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3",
        "D2 D3 D2 D3 D2 D3 D2 D3 F2 F3 F2 F3 F2 F3 F2 F3",
        "G1 G2 G1 G2 G1 G2 G1 G2 G1 G2 G1 G2 G1 G2 G1 G2",
        "A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2",
      ],
      drums: "k.hsk.hsk.hskkhs",
    },
    // ดันเจียนบั๊กเว็บ "Debug Dungeon": ลึกลับนิด ๆ จังหวะกลาง (A minor, 128 bpm)
    debug: {
      bpm: 128,
      lead: [
        "A4 - C5 - E5 - A5 - G5 - E5 - C5 - D5 -",
        "E5 - - - . . E5 F5 G5 - F5 - E5 - D5 -",
        "C5 - E5 - G5 - C6 - B5 - G5 - E5 - D5 -",
        "E5 - - - G#4 - - - A4 - - - . . . .",
      ],
      bass: [
        "A2 . A3 . A2 . A3 . A2 . A3 . A2 . A3 .",
        "F2 . F3 . F2 . F3 . F2 . F3 . F2 . F3 .",
        "C2 . C3 . C2 . C3 . C2 . C3 . C2 . C3 .",
        "E2 . E3 . E2 . E3 . E2 . E3 . E2 . E3 .",
      ],
      drums: "k.h.s.h.k.hks.h.",
    },
  };

  // แปลงตัวโน้ตแบบตัวอักษร เป็นรายการ "ช่องที่ → [โน้ต, ยาวกี่ช่อง]"
  function parse(bars) {
    const tokens = bars.join(" ").trim().split(/\s+/);
    const events = new Array(tokens.length).fill(null);
    tokens.forEach((tok, i) => {
      if (tok === "-" || tok === ".") return;
      let len = 1;
      while (tokens[i + len] === "-") len++;
      events[i] = [tok, len];
    });
    return events;
  }
  for (const tr of Object.values(TRACKS)) {
    tr.leadEvents = parse(tr.lead);
    tr.bassEvents = parse(tr.bass);
    tr.length = tr.leadEvents.length;
  }

  /* ---------- ตัวเล่นเพลง: จองโน้ตล่วงหน้านิดหน่อย จังหวะจะได้เป๊ะ ---------- */
  function schedule() {
    const tr = song.track;
    const stepDur = 60 / tr.bpm / 4; // ความยาวโน้ต 1/16 เป็นวินาที
    while (song.next < ctx.currentTime + 0.12) {
      const s = song.step, t = song.next;
      const lead = tr.leadEvents[s];
      if (lead) tone(freq(lead[0]), t, lead[1] * stepDur * 0.92, { wave: "pulse", vol: 0.32, bus: musicBus });
      const bass = tr.bassEvents[s % tr.bassEvents.length];
      if (bass) tone(freq(bass[0]), t, bass[1] * stepDur * 0.9, { wave: "triangle", vol: 0.55, bus: musicBus });
      drum(tr.drums[s % 16], t);
      song.step = (s + 1) % tr.length;
      song.next += stepDur;
    }
  }

  function play(name) {
    if (!ctx || !TRACKS[name]) return;
    stop();
    song = { track: TRACKS[name], name, step: 0, next: ctx.currentTime + 0.08, timer: null };
    song.timer = setInterval(schedule, 25);
  }

  function stop() {
    if (song) clearInterval(song.timer);
    song = null;
  }

  // สลับไปแท็บอื่น = พักเพลง (เบราว์เซอร์จะหน่วงตัวจับเวลาจนเพลงสะดุดอยู่แล้ว)
  document.addEventListener("visibilitychange", () => {
    if (!song || !ctx) return;
    if (document.hidden) { clearInterval(song.timer); song.timer = null; }
    else if (!song.timer) { song.next = ctx.currentTime + 0.05; song.timer = setInterval(schedule, 25); }
  });

  /* =========================================================
     เสียงเอฟเฟกต์
     ========================================================= */
  const SFX = {
    select:  t => tone(1320, t, 0.04, { vol: 0.25 }),
    start:   t => { tone(freq("G5"), t, 0.08); tone(freq("C6"), t + 0.08, 0.16); },
    correct: t => { tone(freq("E6"), t, 0.06); tone(freq("B6"), t + 0.06, 0.12); },
    crit:    t => ["C6", "E6", "G6", "C7"].forEach((n, i) => tone(freq(n), t + i * 0.045, 0.08)),
    wrong:   t => tone(240, t, 0.28, { wave: "square", vol: 0.3, slide: 90 }),
    hurt:    t => { hiss(t, 0.16, { vol: 0.5, type: "lowpass", cut: 1500 }); tone(120, t, 0.16, { wave: "square", vol: 0.25, slide: 60 }); },
    potion:  t => tone(420, t, 0.24, { wave: "triangle", vol: 0.6, slide: 1300 }),
    dodge:   t => { hiss(t, 0.14, { vol: 0.35, type: "bandpass", cut: 3000 }); tone(900, t, 0.12, { vol: 0.2, slide: 1800 }); },
    gate:    t => { tone(70, t, 0.35, { wave: "triangle", vol: 0.9, slide: 40 }); hiss(t, 0.25, { vol: 0.3, type: "lowpass", cut: 600 }); },
    // ใช้สกิลธรรมดา: เสียงวูบขึ้นสั้น ๆ / ใช้อันติ: คอร์ดไต่ขึ้นยาวพร้อมเสียงลม
    skill:   t => { tone(freq("A5"), t, 0.05, { vol: 0.3 }); tone(freq("E6"), t + 0.05, 0.1, { vol: 0.3, slide: 2000 }); },
    ult:     t => { hiss(t, 0.4, { vol: 0.3, type: "bandpass", cut: 2400 }); ["C5", "G5", "C6", "G6", "C7"].forEach((n, i) => tone(freq(n), t + i * 0.07, 0.14, { wave: "square", vol: 0.3 })); },
    levelup: t =>["C5", "E5", "G5", "C6", "E6", "G6"].forEach((n, i) => tone(freq(n), t + i * 0.06, 0.1)),
    stage:   t => { tone(freq("A5"), t, 0.08); tone(freq("E6"), t + 0.1, 0.14); },
    boss:    t => ["E3", "D#3", "E3", "B2"].forEach((n, i) => tone(freq(n), t + i * 0.16, 0.18, { wave: "square", vol: 0.35 })),
    defeat:  t => ["G5", "D5", "G4"].forEach((n, i) => tone(freq(n), t + i * 0.07, 0.09)),
    win:     t => ["C5", "E5", "G5", "C6", "G5", "C6"].forEach((n, i) => tone(freq(n), t + i * 0.11, i === 5 ? 0.5 : 0.12)),
    lose:    t => ["G4", "E4", "C4", "G3"].forEach((n, i) => tone(freq(n), t + i * 0.2, 0.24, { wave: "square", vol: 0.3 })),
  };

  function sfx(name) {
    if (!ctx || muted || !SFX[name]) return;
    SFX[name](ctx.currentTime + 0.01);
  }

  function setMuted(value) {
    muted = value;
    localStorage.setItem(MUTE_KEY, value ? "1" : "0");
    if (master) master.gain.setTargetAtTime(value ? 0 : 1, ctx.currentTime, 0.02);
  }

  return { unlock, play, stop, sfx, setMuted, isMuted: () => muted };
})();
