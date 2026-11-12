/* =====================================================================
   กังวานสิน V2 — hero เลื่อนเล่าเรื่อง 6 ฉาก
   ---------------------------------------------------------------------
   หลักการ
     1. วัดว่าเลื่อนผ่านฉากไปแล้วกี่เปอร์เซ็นต์  ได้ค่า p ระหว่าง 0 ถึง 1
     2. ช่วง 0 ถึง FILM_END เอา p ไปกำหนดเวลาของฟิล์ม เลื่อนเท่ากับกรอเฟรม
     3. ข้อความ 6 จังหวะขึ้นลงตามช่วงที่กำหนดใน BEATS
     4. ท้ายสุดไม่มีการตัดฉาก เพราะเฟรมสุดท้ายของฟิล์มคือภาพถุงอยู่แล้ว
        แค่ไล่ภาพนิ่งคม ๆ ของถุงขึ้นมาทับ เพื่อให้ตัวพิมพ์บนถุงอ่านชัด
   ฟิล์มเข้ารหัสแบบทุกเฟรมเป็นคีย์เฟรม การกรอจึงไม่กระตุก
   ===================================================================== */

(function () {
  "use strict";

  /* ---------- จังหวะทั้งหมด แก้ตัวเลขตรงนี้ที่เดียว ---------- */
  var FILM_END = 0.86;   /* เลื่อนถึงจุดนี้ ฟิล์มจบพอดี */
  var CARD_IN  = 0.835;   /* ภาพนิ่งถุงเริ่มทับ */
  var CARD_OUT = 0.86;   /* ทับเต็ม */
  var OUTRO_IN = 0.895;   /* ปุ่มโผล่ */

  /* ข้อความแต่ละจังหวะ ตรงกับฉากที่ 1 ถึง 6
     คลิปแต่ละตัวคือ "การเดินทาง" จากฉากหนึ่งไปอีกฉาก ตัวฉากจริงจึงอยู่ที่
     ต้นคลิป ข้อความจึงถูกตั้งให้ขึ้นช่วง 0.2 ถึง 4.0 วินาทีแรกของแต่ละคลิป
     ไม่ใช่กลางคลิป ไม่อย่างนั้นข้อความจะไปค้างตอนภาพกลายเป็นฉากถัดไปแล้ว */
  /* ฟิล์มยาว 38.83 วินาที (รุ่น 7) คลิปเริ่มที่วินาที 0 (โรงงาน จบที่ 5.75), 5.25 (ขึ้นรถ), 12.75 (เท), 20.75 (เทแล้วซูมเป็นกองน้ำแข็ง),
     28.75 (ลงแก้ว), 34.75 (ถุงกังวานสิน)  p = วินาที / 40.5 * FILM_END
     ข้อความฉาก 2 กับ 3 รอให้ทรานซิทจบก่อน (ทรานซิทจบที่ 5.75 กับ 13.25 วินาที) */
  var BEATS = [
    { from: 0.0000, to: 0.0873 },
    { from: 0.1311, to: 0.2020 },
    { from: 0.2970, to: 0.3659 },
    { from: 0.5646, to: 0.6629 },
    { from: 0.6956, to: 0.7693 }
  ];

  /* ทรานซิทที่ห้ามหยุดค้างกลางทาง  a คือวินาทีที่เริ่ม b คือวินาทีที่จบ speed คือความเร็วเล่น (วินาทีฟิล์มต่อวินาทีจริง)
     เลื่อนเข้าเขตนี้เมื่อไรฟิล์มจะเล่นผ่านทรานซิทเองจนจบ (เลื่อนย้อนก็ย้อนกลับไปต้นทางเอง) */
  var ZONES = [
    { a: 5.25, b: 5.75, speed: 1.0, st: "a" },    /* โรงงาน -> ขึ้นรถ  จางผ่านขาว */
    { a: 12.75, b: 13.25, speed: 1.0, st: "a" },  /* ขึ้นรถ -> เท  จางผ่านขาว */
    { a: 38.75, b: 39.34, speed: 1.0, st: "a" }    /* ล็อกสั้น ๆ ก่อนถึงภาพสุดท้าย ฟิล์มกับภาพถุงจริงเฟดทับกันเองในครั้งเดียว ไม่ให้ค้างจนเหลื่อมกัน */
  ];

  var scene   = document.getElementById("scene");
  var film    = document.getElementById("film");
  var endcard = document.getElementById("endcard");
  var veil    = document.getElementById("veil");
  var outro   = document.getElementById("outro");
  var fill    = document.getElementById("meterFill");
  var label   = document.getElementById("meterLabel");
  if (!scene || !film) return;

  var beatEls = document.querySelectorAll(".beat");
  var duration = 0;
  var ready = false;
  var lastSeek = -1;
  var targetT = 0;          /* เวลาที่ควรอยู่ ตามตำแหน่งเลื่อน */
  var curT = -1;            /* เวลาที่แสดงอยู่จริง ตามหลังเป้าหมายแบบนุ่ม ๆ */
  var lastRaf = 0;

  /* สั่ง seek ทีละครั้ง รอให้ครั้งก่อนเสร็จก่อนค่อยสั่งครั้งต่อไป
     ถ้าสั่งซ้อนกันทุกเฟรมจอ (เกิน 100 ครั้งต่อวินาที) เบราว์เซอร์จะยกเลิกครั้งก่อนทิ้งตลอด
     ภาพเลยค้างแล้วกระโดด ระหว่างที่รออยู่ให้จำเวลาล่าสุดไว้ พอ seeked เสร็จก็ไปที่เวลานั้นทันที */
  var pendingT = null;
  function seekTo(t) {
    t = Math.min(Math.max(t, 0), duration - 0.001);
    if (lastSeek >= 0 && Math.abs(t - lastSeek) < 1 / 96) return;
    if (film.seeking) { pendingT = t; return; }
    lastSeek = t;
    try { film.currentTime = t; } catch (e) {}
  }
  film.addEventListener("seeked", function () {
    if (pendingT !== null) { var t = pendingT; pendingT = null; seekTo(t); }
  });

  /* หน่วงแบบ exponential ที่คิดตามเวลาจริง ไม่ผูกกับจำนวนเฟรมจอ
     alpha = 1 - e^(-dt/TAU)  dt สั้น (จอ 60 หรือ 144 เฟรม) ก็ไล่ทีละนิดเท่า ๆ กัน
     dt ยาว (rAF ถูกพัก) alpha เข้าใกล้ 1 ก็ไล่ตามทันในครั้งเดียว ไม่ค้างแล้วกระโดด */
  var TAU = 90;             /* มิลลิวินาที ยิ่งมากยิ่งนุ่ม แต่ยิ่งตามนิ้วช้า */
  var lastEase = 0;
  function easeFilm(snap) {
    if (!ready || duration <= 0) return;
    var now = performance.now();
    var dt = lastEase ? now - lastEase : 16;
    lastEase = now;
    if (curT < 0 || snap) { curT = targetT; }
    else {
      var d = targetT - curT;
      var nxt = Math.abs(d) < 0.004 ? targetT : curT + d * (1 - Math.exp(-dt / TAU));
      var lo = Math.min(curT, nxt), hi = Math.max(curT, nxt);
      for (var z = 0; z < ZONES.length; z++) {
        if (lo < ZONES[z].b && hi > ZONES[z].a) {
          var cap = ZONES[z].speed * Math.min(dt, 100) / 1000;
          if (Math.abs(nxt - curT) > cap) nxt = curT + (nxt > curT ? cap : -cap);
          break;
        }
      }
      curT = nxt;
    }
    seekTo(curT);
    updateCard();
  }

  /* ภาพถุงจริงที่คมค่อย ๆ ทับในช่วงท้ายของฟิล์ม ตามเวลาของฟิล์ม ไม่ตามตำแหน่งเลื่อน
     เพื่อให้ฟิล์มกับภาพจริงเปลี่ยนต่อกันเองในครั้งเดียว ไม่ค้างกลางทาง */
  function updateCard() {
    if (!ready || duration <= 0) return;
    endcard.style.opacity = ramp(curT, duration - 0.6, duration - 0.04);
  }

  var lastRaw = -1;
  function throughZones(raw) {
    var dir = lastRaw < 0 ? 0 : raw > lastRaw ? 1 : raw < lastRaw ? -1 : 0;
    lastRaw = raw;
    for (var z = 0; z < ZONES.length; z++) {
      var Z = ZONES[z];
      if (raw <= Z.a) Z.st = "a";
      else if (raw >= Z.b) Z.st = "b";
      else {
        if (dir > 0) Z.st = "b"; else if (dir < 0) Z.st = "a";
        return Z.st === "a" ? Z.a : Z.b;
      }
    }
    return raw;
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ramp(v, from, to) {
    var t = clamp((v - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function progress() {
    var total = scene.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    return clamp(-scene.getBoundingClientRect().top / total, 0, 1);
  }

  function render() {
    var p = progress();

    /* ถ้าฟิล์มอยู่ในแคชอยู่แล้ว loadedmetadata อาจเกิดก่อนสคริปต์จะทันดัก
       จึงต้องคอยหยิบความยาวเองทุกครั้งที่วาด */
    if (!ready && film.readyState >= 1 && film.duration > 0) {
      duration = film.duration;
      ready = true;
    }

    /* --- ฟิล์ม --- เก็บเวลาเป้าหมายไว้ ตัวหน่วง easeFilm() จะค่อย ๆ ไล่ตามให้ภาพไหล
       ไม่กระโดดตามทุกนิ้วที่เลื่อน */
    if (ready && duration > 0) {
      targetT = throughZones(clamp(p / FILM_END, 0, 1) * duration);
      if (curT < 0) { curT = targetT; seekTo(curT); }
    }

    /* --- ภาพนิ่งถุงทับตอนจบ --- */
    if (!ready) endcard.style.opacity = ramp(p, CARD_IN, CARD_OUT);   /* พอฟิล์มพร้อม ความทึบของภาพถุงจริงตามเวลาของฟิล์มแทน (ดู updateCard) */

    /* --- ข้อความ --- */
    for (var i = 0; i < beatEls.length; i++) {
      var b = BEATS[i];
      beatEls[i].classList.toggle("is-on", !!b && p >= b.from && p <= b.to);
    }

    /* --- ฝ้าขาว จางหายตอนไม่มีข้อความค้างอยู่ท้ายเรื่อง --- */
    veil.style.opacity = 1 - ramp(p, 0.7595, 0.7841);   /* ฝ้าขาวอยู่เหนือภาพถุงจริง ต้องหายก่อนฟิล์มเล่นเอง ไม่ให้ความสว่างเปลี่ยนตามการเลื่อนตอนเฟดทับ */

    /* --- ปุ่มตอนจบ --- */
    var o = ramp(p, OUTRO_IN, 0.95);
    outro.style.opacity = o;
    outro.style.pointerEvents = o > 0.9 ? "auto" : "none";

    /* --- ตัวบอกความคืบหน้า --- */
    if (fill) fill.style.height = (p * 100).toFixed(1) + "%";
    if (label) label.textContent = p > 0.97 ? "จบฉาก" : "เลื่อนลง";
  }

  /* ------------------------------------------------------------------
     ตัวขับ ใช้สองทางพร้อมกันเพราะแต่ละทางพังคนละแบบ

       ทาง A  ดักเหตุการณ์ scroll   เร็วและไม่กินแรง
              แต่บนมือถือบางสภาพแวดล้อมเหตุการณ์นี้ไม่ยิงเลย ภาพจะค้าง

       ทาง B  วนด้วย requestAnimationFrame แล้วเช็กว่าตำแหน่งเปลี่ยนไหม
              ครอบกรณีที่ scroll ไม่ยิง
              แต่ถ้าแท็บถูกซ่อน เบราว์เซอร์จะหรี่ rAF จนแทบหยุด

     สองทางรวมกันจึงไม่มีช่องว่าง และรอบที่ตำแหน่งไม่เปลี่ยนก็ออกทันที
     ไม่เปลืองแรงเครื่อง
     ------------------------------------------------------------------ */
  var lastP = -1;

  function renderIfMoved() {
    var p = progress();
    if (p === lastP) return;
    lastP = p;
    render();
  }

  function loop() {
    lastRaf = performance.now();
    renderIfMoved();
    easeFilm(false);
    requestAnimationFrame(loop);
  }

  film.addEventListener("loadedmetadata", function () {
    duration = film.duration || 0;
    ready = true;
    lastP = -1;
    render();
  });
  film.addEventListener("loadeddata", function () { lastP = -1; render(); });

  /* ทาง C  ตาข่ายกันพลาดชั้นสุดท้าย เช็กทุก 250 มิลลิวินาที
     เผื่อทั้ง scroll และ rAF เงียบพร้อมกัน ซึ่งเจอมาแล้วตอนทดสอบจอมือถือ
     รอบที่ตำแหน่งไม่ขยับจะออกทันที แทบไม่กินแรงเครื่อง */
  setInterval(function () {
    renderIfMoved();
    if (performance.now() - lastRaf > 120) easeFilm(false);
  }, 250);

  window.addEventListener("scroll", renderIfMoved, { passive: true });
  window.addEventListener("resize", function () { lastP = -1; render(); });
  document.addEventListener("visibilitychange", function () { lastP = -1; render(); });

  /* กดโลโก้ในเมนู: กลับไปหน้าแรกทันทีจริง ๆ ไม่เลื่อนไล่ย้อนฟิล์มผ่านทุกฉาก
     (การเลื่อนนุ่ม ๆ จะทำให้ฟิล์มไล่ย้อนกลับและข้อความของแต่ละฉากโผล่ขึ้นมาระหว่างทาง) */
  var brandLink = document.querySelector(".nav__brand");
  if (brandLink) {
    brandLink.addEventListener("click", function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "instant" });
      lastRaw = -1;
      for (var z = 0; z < ZONES.length; z++) ZONES[z].st = "a";
      curT = -1; lastSeek = -1; pendingT = null; lastP = -1;
      render();
      if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
    });
  }

  render();
  requestAnimationFrame(loop);
})();
