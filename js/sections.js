/* =====================================================================
   กังวานสิน V2 — ส่วนต่อจาก hero
   ---------------------------------------------------------------------
     1. เลื่อนขึ้นมาทีละชิ้น (reveal)
     3. ปุ่ม "ขอราคา" ของการ์ด เลือกชนิดในฟอร์มให้
     4. ฟอร์ม ตรวจทีละช่องตอนออกจากช่อง และสรุปข้อผิดพลาดตอนส่ง
     5. แถบโทรติดล่างบนมือถือ
   ฟอร์มยังไม่ส่งข้อมูลจริง รอเชื่อม LINE ภายหลัง
   ===================================================================== */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  /* ---------- 1. reveal ---------- */
  var items = document.querySelectorAll("[data-sx-reveal]");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---------- 1b. ตัวเลขวิ่งจาก 0 ไปค่าจริง (3.6 วินาที) เมื่อเลื่อนมาถึง ---------- */
  var counters = document.querySelectorAll("[data-count]");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function runCount(el) {
    var to = parseInt(el.getAttribute("data-count"), 10);
    var dur = 3600, t0 = null;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var e = 1 - Math.pow(1 - p, 4);            /* เริ่มเร็ว ค่อย ๆ ช้าลงตอนใกล้ถึง */
      el.textContent = Math.round(to * e);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if (counters.length && "IntersectionObserver" in window && !reduce) {
    counters.forEach(function (el) { el.textContent = "0"; });
    var cio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { runCount(e.target); cio.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* ---------- 3. ขอราคาจากการ์ด ---------- */
  var sel = document.getElementById("f-product");
  document.querySelectorAll("[data-product]").forEach(function (a) {
    a.addEventListener("click", function () {
      if (sel) sel.value = a.getAttribute("data-product");
    });
  });

  /* ---------- 4. ฟอร์ม ---------- */
  var form = document.getElementById("sxForm");
  if (form) {
    var errSum = document.getElementById("sxErrSum");
    var status = document.getElementById("sxStatus");
    var MSG = {
      name: "กรอกชื่อหรือชื่อร้าน",
      phone: "กรอกเบอร์โทรให้ครบ เช่น 081-375-8635",
      product: "เลือกชนิดน้ำแข็ง",
      area: "กรอกเขตหรืออำเภอที่ตั้งร้าน"
    };
    function valid(input) {
      var v = input.value.trim();
      if (!input.required) return true;
      if (!v) return false;
      if (input.name === "phone") return v.replace(/\D/g, "").length >= 9;
      return true;
    }
    function mark(input, ok) {
      var box = input.closest(".sx-field");
      var err = document.getElementById("e-" + input.name);
      box.classList.toggle("has-error", !ok);
      input.setAttribute("aria-invalid", ok ? "false" : "true");
      if (err) err.textContent = ok ? "" : MSG[input.name];
    }
    form.querySelectorAll("input, select").forEach(function (input) {
      input.addEventListener("blur", function () { if (input.required) mark(input, valid(input)); });
      input.addEventListener("input", function () {
        if (input.closest(".sx-field").classList.contains("has-error")) mark(input, valid(input));
      });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      status.hidden = true; status.className = "sx-form__status";
      var bad = [];
      form.querySelectorAll("[required]").forEach(function (input) {
        var ok = valid(input);
        mark(input, ok);
        if (!ok) bad.push(input);
      });
      if (bad.length) {
        errSum.hidden = false;
        errSum.innerHTML = "กรอกข้อมูลให้ครบก่อนส่ง: " + bad.map(function (i) {
          return '<a href="#' + i.id + '">' + MSG[i.name] + "</a>";
        }).join(" · ");
        errSum.focus();
        return;
      }
      errSum.hidden = true;
      /* ส่งฟอร์ม: ไปที่ตัวรับบน Google Apps Script (บันทึกลงชีต + อีเมล + ไลน์ของเจ้าของ) ดู tools/google-apps-script/
         ถ้ายังไม่ได้ตั้ง SCRIPT_URL หรือส่งไม่สำเร็จ จะถอยกลับไปเปิดไลน์พร้อมข้อความที่กรอกไว้ ลูกค้ากดส่งเอง ข้อมูลไม่หาย */
      var SCRIPT_URL = "https://script.google.com/macros/s/AKfycbydyiYmzK2FvHZLfRXRn5YMN1KZrFWpOwRDF6zYndCmAMo498ZT5H6KvPMp3bVz0WmH/exec";
      var LINE_OA = "";   /* ไอดีบัญชีทางการ เช่น "@kangwaansin" ใช้เฉพาะตอนถอยกลับไปเปิดไลน์ */
      var f = function (n) { return (form.elements[n].value || "").trim(); };
      var payload = { name: f("name"), phone: f("phone"), product: f("product"), qty: f("qty"), area: f("area"), other: f("other"), website: f("website") };
      var text = ["สั่งน้ำแข็ง กังวานสิน",
        "ชื่อ/ร้าน: " + payload.name, "เบอร์โทร: " + payload.phone, "ชนิด: " + payload.product,
        "ปริมาณต่อวัน: " + (payload.qty || "-"), "ที่ตั้ง: " + payload.area, "ติดต่อเพิ่มเติม: " + (payload.other || "-")].join("\n");
      var btn = form.querySelector('button[type="submit"]');
      function openLine() {
        var url = LINE_OA
          ? "https://line.me/R/oaMessage/" + encodeURIComponent(LINE_OA) + "/?" + encodeURIComponent(text)
          : "https://line.me/R/msg/text/?" + encodeURIComponent(text);
        try { if (navigator.clipboard) navigator.clipboard.writeText(text); } catch (err) {}
        status.hidden = false;
        status.textContent = (SCRIPT_URL ? "ส่งอัตโนมัติไม่สำเร็จ " : "") + "กำลังเปิดไลน์ กดส่งข้อความในไลน์เพื่อสั่งซื้อให้เสร็จ (ข้อความถูกคัดลอกไว้แล้ว หากไลน์ไม่เปิดให้วางส่งได้เลย) หรือโทร 081-375-8635";
        window.open(url, "_blank", "noopener");
      }
      if (!SCRIPT_URL) { openLine(); return; }
      var label = btn.textContent;
      btn.disabled = true; btn.textContent = "กำลังส่ง…";
      status.hidden = true;
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
      fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res || !res.ok) throw new Error("rejected");
          form.reset();
          form.querySelectorAll(".has-error").forEach(function (el) { el.classList.remove("has-error"); });
          status.hidden = false; status.className = "sx-form__status is-ok";
          status.textContent = "ส่งข้อความเรียบร้อยแล้ว ทีมงานจะติดต่อกลับโดยเร็ว หากต้องการด่วน โทร 081-375-8635";
        })
        .catch(function () {
          status.hidden = false; status.className = "sx-form__status is-err";
          status.innerHTML = 'ส่งข้อความไม่สำเร็จ โปรดติดต่อเบอร์ <a href="tel:+66813758635">081-375-8635</a> โดยตรง';
        })
        .then(function () { clearTimeout(timer); btn.disabled = false; btn.textContent = label; });
    });
    errSum.addEventListener("click", function (e) {
      var a = e.target.closest("a");
      if (!a) return;
      e.preventDefault();
      var t = document.querySelector(a.getAttribute("href"));
      if (t) t.focus();
    });
  }

  /* ---------- 6. เมนูเป็นกรอบขาวเมื่อพ้น hero ---------- */
  var nav = document.querySelector(".nav");
  var siteEl = document.getElementById("site");
  if (nav && siteEl) {
    var navTick = false;
    function navUpdate() {
      navTick = false;
      var edge = 80;   /* ค่าคงที่ (ไม่ใช้ความสูงเมนูจริง เพราะเมนูเปลี่ยนความสูงเองแล้วจะสั่นกลับไปมา) */
      nav.classList.toggle("is-solid", siteEl.getBoundingClientRect().top < edge);
    }
    window.addEventListener("scroll", function () {
      if (!navTick) { navTick = true; requestAnimationFrame(navUpdate); }
    }, { passive: true });
    window.addEventListener("resize", navUpdate);
    navUpdate();
  }

  /* ---------- 7. ถุงท้าย hero หันตามเมาส์ (ถุงเดี่ยว ๆ พื้นหลังอยู่นิ่ง) ---------- */
  /* หันได้ไม่เกิน 7.2 องศาซ้ายขวา 4.3 องศาบนล่าง จึงไม่เห็นด้านหลังถุง ทำงานเฉพาะตอนภาพท้ายขึ้นเต็มแล้ว
     (ตอนกำลังจางทับฟิล์มต้องไม่ขยับ ไม่งั้นภาพซ้อนเหลื่อมกัน) */
  var card = document.getElementById("endcard");
  var bag = document.getElementById("endcardBag");
  var canTilt = card && bag && window.matchMedia && window.matchMedia("(hover: hover)").matches && !reduce;
  if (canTilt) {
    var IMG_W = 1920, IMG_H = 1072, BAG_CX = 979, BAG_CY = 544;   /* ขนาดภาพต้นฉบับ และจุดกลางถุงในภาพ */
    var MAX_Y = 7.2, MAX_X = 4.3, SHIFT = 14.4;
    var mx = 0, my = 0, cx = 0, cy = 0, ck = 0, last = 0, running = false;
    function placeOrigin() {                                       /* แปลงจุดกลางถุงเป็นพิกัดบนจอ (ภาพเติมเต็มแบบ cover) */
      var W = card.clientWidth, H = card.clientHeight;
      var sc = Math.max(W / IMG_W, H / IMG_H);
      bag.style.transformOrigin = ((W - IMG_W * sc) / 2 + BAG_CX * sc).toFixed(1) + "px " + ((H - IMG_H * sc) / 2 + BAG_CY * sc).toFixed(1) + "px";
    }
    placeOrigin();
    window.addEventListener("resize", placeOrigin);
    function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tiltFrame); } }
    window.addEventListener("mousemove", function (e) {
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
      wake();
    }, { passive: true });
    window.addEventListener("scroll", wake, { passive: true });
    function tiltFrame(now) {
      var dt = Math.min(now - last, 64); last = now;
      var op = parseFloat(card.style.opacity || "0");
      var k = Math.min(Math.max((op - 0.96) / 0.04, 0), 1);       /* 0 จนภาพเกือบทึบ แล้วขึ้นเป็น 1 */
      var a = 1 - Math.exp(-dt / 140);                             /* นุ่ม ตามเมาส์ช้า ๆ */
      cx += (mx * k - cx) * a; cy += (my * k - cy) * a;
      var still = Math.abs(mx * k - cx) < 0.002 && Math.abs(my * k - cy) < 0.002;
      bag.style.transform = (Math.abs(cx) < 0.002 && Math.abs(cy) < 0.002) ? "" :
        "translate(" + (cx * SHIFT).toFixed(2) + "px," + (cy * SHIFT * 0.6).toFixed(2) + "px) perspective(1400px) rotateY(" + (cx * MAX_Y).toFixed(3) + "deg) rotateX(" + (-cy * MAX_X).toFixed(3) + "deg)";
      if (still) running = false; else requestAnimationFrame(tiltFrame);
    }
  }

  /* ---------- 8. พื้นหลังท้าย hero เป็นวิดีโอวนซ้ำ เล่นเฉพาะตอนภาพท้ายโผล่แล้ว ---------- */
  var plateVid = document.getElementById("endcardPlate");
  if (plateVid && card && !reduce) {
    var vidOn = false;
    function plateCheck() {
      var op = parseFloat(card.style.opacity || "0");
      var show = op >= 0.98;                 /* ภาพท้ายขึ้นเต็มแล้วค่อยเริ่มเล่นและจางเข้า */
      if (show && !vidOn) {
        vidOn = true;
        var p = plateVid.play(); if (p && p.catch) p.catch(function () { vidOn = false; });
        plateVid.classList.add("is-live");
      } else if (op < 0.9 && vidOn) {
        vidOn = false; plateVid.classList.remove("is-live");
        setTimeout(function () { if (!vidOn) plateVid.pause(); }, 1900);
      }
    }
    window.addEventListener("scroll", plateCheck, { passive: true });
    setInterval(plateCheck, 500);
    plateCheck();
  }

  /* ---------- 10. เล่าเรื่องบริษัท ภาพขวาเปลี่ยนตามช่วงที่อยู่กลางจอ + แท่งสี่เหลี่ยมวิ่งตามขอบภาพ ---------- */
  var story = document.getElementById("about");
  if (story) {
    var sBlocks = story.querySelectorAll(".sx-story__block");
    var sFigs = story.querySelectorAll(".sx-story__fig");
    var sBar = document.getElementById("sxStoryBar");
    var sCount = document.getElementById("sxStoryCount");
    var sMedia = story.querySelector(".sx-story__media");
    var sIce = document.getElementById("sxStoryIce");
    var sCur = -1, sTick = false;
    var sGrid = story.querySelector(".sx-story__grid");
    var sMQ = window.matchMedia ? window.matchMedia("(min-width: 901px)") : { matches: true };
    /* ---- ทางเดินคดเคี้ยวเฉพาะช่องว่างระหว่างหัวข้อ (แต่ละช่วงรูปทางไม่เหมือนกัน) + คนส่งของมองจากด้านบน ----
       ทางโผล่เมื่อกำลังเลื่อนไปหาหัวข้อถัดไป พอเดินถึงหัวข้อแล้วหายไป ข้อสุดท้ายมีลูกค้ามารับของ */
    var NS = "http://www.w3.org/2000/svg";
    var sText = story.querySelector(".sx-story__text");
    var walk = { svg: null, gaps: [], key: "", end: null };
    function smooth(t) { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); }
    /* เส้นโค้งผ่านจุดที่กำหนด (Catmull-Rom แปลงเป็น cubic bezier) */
    function curveThrough(P) {
      var d = "M" + P[0][0].toFixed(1) + " " + P[0][1].toFixed(1);
      for (var i = 0; i < P.length - 1; i++) {
        var p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || P[i + 1];
        var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
        var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += " C" + c1x.toFixed(1) + " " + c1y.toFixed(1) + " " + c2x.toFixed(1) + " " + c2y.toFixed(1) + " " + p2[0].toFixed(1) + " " + p2[1].toFixed(1);
      }
      return d;
    }
    /* ตัวละครมองจากด้านบน หันขึ้นด้านบนของภาพ  shirt = สีเสื้อ  withBag = ถือถุงน้ำแข็งอยู่ */
    function personMarkup(shirt, withBag) {
      var bag = '<g class="bag"' + (withBag ? "" : ' style="display:none"') + '><rect x="12" y="2" width="22" height="15" rx="3" fill="#fff" stroke="#003E74" stroke-width="2"/><path d="M16 8h14M16 12h14" stroke="#BFDFF6" stroke-width="2" stroke-linecap="round"/></g>';
      return '<g transform="translate(-23 -23)">' + bag +
        '<path d="M12 25 L14 15 M34 25 L32 15" stroke="' + shirt + '" stroke-width="5" stroke-linecap="round"/>' +
        '<ellipse cx="23" cy="29" rx="14" ry="7" fill="' + shirt + '"/>' +
        '<circle cx="23" cy="29" r="6" fill="#fff" stroke="' + shirt + '" stroke-width="2"/>' +
        '<path d="M17.5 27.5a6 6 0 0 1 11 0z" fill="#BFDFF6"/></g>';
    }
    /* เส้นเอสที่มีวงกลมหนึ่งรอบ: ฐานเป็นเส้นโค้ง cubic แล้วบวกการหมุนเป็นวงกลมช่วงกลางทาง (สุ่มจุดเป็นเส้นต่อเนื่อง) */
    function loopPath(xa, y0, xb, y1, g, r) {
      var d = "", N = 160;
      for (var k = 0; k <= N; k++) {
        var t = k / N, m = 1 - t;
        var bx = m * m * m * xa + 3 * m * m * t * xa + 3 * m * t * t * xb + t * t * t * xb;
        var by = m * m * m * y0 + 3 * m * m * t * (y0 + g * 0.66) + 3 * m * t * t * (y1 - g * 0.42) + t * t * t * y1;
        var th = 2 * Math.PI * smooth((t - 0.34) / 0.3);
        bx += r * (1 - Math.cos(th));
        by += r * Math.sin(th);
        d += (k ? " L" : "M") + bx.toFixed(1) + " " + by.toFixed(1);
      }
      return d;
    }
    /* รถตู้ความเย็นมองจากด้านบน (หันขึ้นด้านบนของภาพ): หัวรถสีน้ำเงิน ตู้บรรทุกสีขาวมีเกล็ดหิมะบนหลังคา ล้อ กระจกข้าง และถุงน้ำแข็งที่ท้ายตู้ */
    function vanMarkup() {
      var N = "#003E74";
      var flake = '<g stroke="' + N + '" stroke-width="1.7" stroke-linecap="round" transform="translate(13 36)"><path d="M0 -8V8M-7 -4L7 4M-7 4L7 -4"/><path d="M-2 -7L0 -5L2 -7M-2 7L0 5L2 7" fill="none" stroke-width="1.3"/></g>';
      return '<g transform="translate(-13 -30)"><g class="bag" style="display:none"></g>' +
        '<rect x="0" y="17" width="26" height="41" rx="3" fill="#fff" stroke="' + N + '" stroke-width="2"/>' +
        '<rect x="0" y="17" width="26" height="6" fill="' + N + '"/>' + flake +
        '<path d="M2 17 L3 6 Q13 1 23 6 L24 17 Z" fill="' + N + '"/>' +
        '<path d="M5 9 Q13 5.5 21 9 L20.5 13.5 L5.5 13.5 Z" fill="#fff"/>' +
        '</g>';
    }
    function mk(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
    /* ลายตกแต่งข้างทาง (ผีเสื้อ ก้อนหิน หญ้า) สไตล์เส้นเดียวกับทางเดิน โผล่เมื่อคนส่งของเดินผ่านและคงอยู่ */
    function decoMarkup(type) {
      var N = "#003E74", L = "#5F8DB5";
      /* ผีเสื้อ */
      if (type === 0) return '<g fill="' + N + '" stroke="' + N + '" stroke-width="1.4" stroke-linejoin="round"><ellipse cx="-6" cy="-3" rx="6" ry="4.5"/><ellipse cx="6" cy="-3" rx="6" ry="4.5"/><ellipse cx="-4.5" cy="4" rx="4" ry="3"/><ellipse cx="4.5" cy="4" rx="4" ry="3"/><path d="M0 -6q-3 -5 -5 -6M0 -6q3 -5 5 -6" fill="none" stroke-linecap="round"/><path d="M0 -5V6" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"/></g>';
      /* ก้อนหิน: ทรงเหลี่ยมมนมีหน้าแสงและหน้าเงา */
      if (type === 1) return '<g stroke-linejoin="round"><path d="M-13 7L-10 -3L-2 -9L8 -7L14 0L12 7Z" fill="' + N + '" stroke="' + N + '" stroke-width="1.6"/><path d="M-10 -3L-2 -9L8 -7L2 -1L-6 1Z" fill="' + L + '"/><path d="M2 -1L8 -7L14 0L12 7L4 7Z" fill="#00294d"/></g>';
      /* หญ้าทึบ */
      if (type === 2) return '<g fill="' + N + '"><path d="M-8 9Q-9 -1 -12 -10Q-4 -4 -3 9Z"/><path d="M-3 9Q-3 -4 0 -14Q4 -4 3 9Z"/><path d="M3 9Q5 -1 12 -9Q10 -1 8 9Z"/></g>';
      /* ดอกไม้: ต้นกับดอกเท่านั้น */
      return '<g stroke="' + N + '" fill="' + N + '" stroke-linejoin="round" stroke-linecap="round"><path d="M0 2V15" stroke-width="2.2" fill="none"/><circle cx="0" cy="-6" r="4"/><circle cx="5.5" cy="-2" r="4"/><circle cx="3.5" cy="4" r="4" transform="translate(0 -1)"/><circle cx="-3.5" cy="4" r="4" transform="translate(0 -1)"/><circle cx="-5.5" cy="-2" r="4"/><circle cx="0" cy="-1" r="2.4" fill="#fff" stroke="none"/></g>';
    }

    /* ลายตกแต่ง: เรียงสลับซ้าย–ขวาของเส้นทางให้เป็นจังหวะเท่าๆ กัน ชนิดไม่ซ้ำกับตัวข้างเคียง ห่างเส้นอย่างน้อย 60px */
    function walkDeco(gp, x0max, seedBase) {
      var items = [], placed = [], samples = [], n = 6;
      for (var L = 0; L <= gp.total; L += 8) { var pp = gp.base.getPointAtLength(L); samples.push({ x: pp.x, y: pp.y, t: L / gp.total }); }
      var order = [0, 3, 1, 2, 1, 3, 2, 0];
      var shift = Math.round(seedBase / 31) * 2;
      var tMax = gp.cutAt < gp.total ? 0.68 : 0.94;                    /* ช่วงสุดท้าย: เว้นปลายเส้นที่เป็นรถกับลูกค้า */
      function nearestDist(x, y) { var m = 1e9, tn = 0; samples.forEach(function (q) { var d = Math.sqrt((q.x - x) * (q.x - x) + (q.y - y) * (q.y - y)); if (d < m) { m = d; tn = q.t; } }); return { d: m, t: tn }; }
      for (var k = 0; k < n; k++) {
        var tt = 0.08 + (tMax - 0.08) * (k / (n - 1));
        var idx = Math.min(samples.length - 2, Math.round(tt * (samples.length - 1)));
        var a0 = samples[idx], a1 = samples[idx + 1];
        var nx = -(a1.y - a0.y), ny = (a1.x - a0.x), nl = Math.sqrt(nx * nx + ny * ny) || 1;
        var side = k % 2 ? 1 : -1, done = false;
        for (var tryI = 0; tryI < 14 && !done; tryI++) {
          var sd = tryI % 2 ? -side : side, off = sd * (84 + Math.floor(tryI / 2) * 22);
          var dx = a0.x + nx / nl * off, dy = a0.y + ny / nl * off;
          if (dy < gp.y0 + 6 || dy > gp.y1 - 6 || dx < 22 || dx > x0max - 22) continue;
          var nd = nearestDist(dx, dy);
          if (nd.d < 60) continue;
          if (placed.some(function (q) { return Math.sqrt((q[0] - dx) * (q[0] - dx) + (q[1] - dy) * (q[1] - dy)) < 90; })) continue;
          placed.push([dx, dy]); done = true;
          var type = order[(k + shift) % order.length], sc = 1.15 + ((k * 7) % 4) * 0.08, rot = ((k * 37) % 41) - 20;
          var g = mk("g", { "class": "walk-deco" });
          g.innerHTML = decoMarkup(type);
          g.setAttribute("transform", "translate(" + dx.toFixed(1) + " " + dy.toFixed(1) + ") rotate(" + (type === 1 ? rot / 2 : rot) + ") scale(" + sc.toFixed(2) + ")");
          gp.grp.appendChild(g);
          items.push({ el: g, t: nd.t, type: type, dx: dx, dy: dy, rot: rot, sc: sc });
        }
      }
      gp.deco = items;
    }

    function walkBuild() {
      if (!sText || !sMQ.matches) return;
      var cr = sText.getBoundingClientRect();
      var pts = Array.prototype.map.call(sBlocks, function (b) {
        var r = b.querySelector(".sx-story__in").getBoundingClientRect();
        return { x: r.left - cr.left + 26, top: r.top - cr.top, bottom: r.bottom - cr.top };
      });
      var key = pts.map(function (p) { return Math.round(p.top) + ":" + Math.round(p.bottom) + ":" + Math.round(p.x); }).join("|") + "|" + Math.round(cr.width);
      if (key === walk.key) return;
      walk.key = key;
      if (walk.svg && walk.svg.parentNode) walk.svg.parentNode.removeChild(walk.svg);
      var svg = mk("svg", { "class": "sx-story__walk", "aria-hidden": "true" }), defs = mk("defs", {});
      svg.appendChild(defs);
      walk.gaps = [];
      var W = cr.width;
      for (var i = 0; i < pts.length - 1; i++) {
        var y0 = pts[i].bottom + 30, y1 = pts[i + 1].top - 36, g = y1 - y0;   /* อยู่ในช่องว่างระหว่างข้อความเท่านั้น */
        var xa, xb, d;
        if (i % 3 === 0) {          /* แนวเอส แต่มีวนเป็นวงกลมหนึ่งรอบกลางทาง */
          xa = W * 0.1; xb = W * 0.84;
          d = loopPath(xa, y0, xb, y1, g, 60);
        } else if (i % 3 === 1) {   /* เอสกลับด้าน (ขวาไปซ้าย) ไม่สมมาตร: ช่วงโค้งบนยาว ช่วงล่างสั้น */
          xa = W * 0.76; xb = W * 0.27;
          d = "M" + xa + " " + y0 + " C" + (xa + W * 0.05) + " " + (y0 + g * 0.72) + " " + (xb - W * 0.07) + " " + (y1 - g * 0.46) + " " + xb + " " + y1;
        } else {                    /* โค้งเอสนุ่ม ๆ จากกลางไปขวา (แบบที่ชอบ ไม่แก้) */
          xa = W * 0.36; xb = W * 0.68;
          d = "M" + xa + " " + y0 + " C" + (xa - W * 0.1) + " " + (y0 + g * 0.34) + " " + (xb + W * 0.13) + " " + (y1 - g * 0.74) + " " + xb + " " + y1;
        }
        var x = xb;
        var id = "sxWalkMask" + i;
        var mask = mk("mask", { id: id, maskUnits: "userSpaceOnUse", x: "-60", y: String(y0 - 60), width: String(cr.width + 600), height: String(g + 120) });
        var mp = mk("path", { d: d, "class": "walk-mask" }); mask.appendChild(mp); defs.appendChild(mask);
        var grp = mk("g", { "class": "walk-gap" });
        var base = mk("path", { d: d, "class": "walk-base" });
        var isLastGap = (i === pts.length - 2);
        var done = mk("path", { d: d, "class": "walk-done", mask: "url(#" + id + ")" });
        grp.appendChild(base); grp.appendChild(done); svg.appendChild(grp);
        var total = base.getTotalLength();
        mp.style.strokeDasharray = total; mp.style.strokeDashoffset = total;
        var cutAt = isLastGap ? total - 62 : total;                  /* ช่วงสุดท้าย: เส้นจบที่จุดที่รถหยุด ไม่มีเส้นไปหาลูกค้า */
        if (isLastGap) {
          var bid = "sxWalkBase" + i;
          var bm = mk("mask", { id: bid, maskUnits: "userSpaceOnUse", x: "-60", y: String(y0 - 60), width: String(cr.width + 600), height: String(g + 120) });
          var bp = mk("path", { d: d, "class": "walk-mask" }); bp.style.strokeDasharray = cutAt + " " + (total + 10); bm.appendChild(bp); defs.appendChild(bm);
          base.setAttribute("mask", "url(#" + bid + ")");
        }
        walk.gaps.push({ y0: y0, ys: (pts[i].top + pts[i].bottom) / 2, y1: y1, xb: xb, cutAt: cutAt, grp: grp, base: base, mask: mp, total: total, t: 0, vis: 0 });
      }
      /* ผู้ส่งของ */
      var man = mk("g", { "class": "walk-man" }); man.innerHTML = vanMarkup(); svg.appendChild(man);
      /* ฉากรับของท้ายเรื่อง: ลูกค้ามองจากด้านบน มารับถุงที่หัวข้อสุดท้าย */
      var cust = mk("g", { "class": "walk-cust" }); cust.innerHTML = personMarkup("#1670BC", false); svg.appendChild(cust);
      walk.man = man; walk.cust = cust; walk.endX = walk.gaps[walk.gaps.length - 1].xb; walk.endY = pts[pts.length - 1].top - 36;
      sText.insertBefore(svg, sText.firstChild);
      walk.svg = svg;
      walk.gaps.forEach(function (gp, gi) { walkDeco(gp, cr.width, 7 + gi * 31); });
    }
    function place(g, x, y, ang, sc, op) {
      g.setAttribute("transform", "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + ang.toFixed(1) + ") scale(" + sc + ")");
      g.style.opacity = op;
    }
    function walkUpdate(mid) {
      if (!sMQ.matches || !sText) return;
      walkBuild();
      if (!walk.svg || !walk.gaps.length) return;
      var cr = sText.getBoundingClientRect(), y = mid - cr.top, inGap = -1;
      walk.gaps.forEach(function (gp, i) {
        /* เส้นทางโผล่ตอนเลื่อนออกจากย่อหน้าท้ายของข้อก่อน แล้วคงไว้ตลอด (ไม่ลบออกหลังผู้ส่งของเดินผ่านไปแล้ว)
           ผู้ส่งของเห็นเฉพาะตอนกำลังเดินอยู่ในช่วงนั้น */
        var enter = smooth((y - (gp.ys - 70)) / 70);      /* เริ่มตั้งแต่ภาพอยู่กึ่งกลางหัวข้อของช่วงนั้น */
        var leaveMan = (i === walk.gaps.length - 1) ? 1 : 1 - smooth((y - (gp.y1 + 6)) / 60);
        gp.grp.style.opacity = enter.toFixed(2);
        var t = Math.min(Math.max((y - gp.ys) / (gp.y1 - gp.ys), 0), 1);
        gp.mask.style.strokeDashoffset = (gp.total - Math.min(gp.total * t, gp.cutAt)).toFixed(1);
        gp.vis = Math.min(enter, leaveMan);          /* ความทึบของผู้ส่งของในช่วงนี้ */
        if (gp.deco) gp.deco.forEach(function (it) { it.el.classList.toggle("is-on", t >= it.t - 0.02); });
        if (gp.vis > 0.01) inGap = i;
        gp.t = t;
      });
      var lastGap = walk.gaps[walk.gaps.length - 1], sc = y - lastGap.y1;   /* sc = ระยะที่เลื่อนเลยปลายทางของช่วงสุดท้าย */
      var bagMan = walk.man.querySelector(".bag"), bagCust = walk.cust.querySelector(".bag");
      var STOP = 62;                       /* ผู้ส่งของหยุดก่อนถึงปลายทางเท่านี้ เพราะลูกค้ายืนรออยู่ข้างหน้า */
      var custOp = 0, handed = false;
      if (inGap >= 0) {
        var gp = walk.gaps[inGap], isLast = inGap === walk.gaps.length - 1;
        var L = gp.total * gp.t;
        if (isLast) L = Math.min(L, gp.total - STOP);
        var p0 = gp.base.getPointAtLength(Math.max(L - 2, 0)), p1 = gp.base.getPointAtLength(Math.min(L + 2, gp.total)), p = gp.base.getPointAtLength(L);
        var ang = Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180 / Math.PI + 90;
        var manOp = gp.vis;
        if (isLast) {
          /* ผู้ส่งของคงอยู่ที่ฉากรับของ ไม่จางหาย */
          /* ลูกค้าโผล่ที่ปลายทาง (หันกลับมาหาผู้ส่งของ) เมื่อผู้ส่งของเดินใกล้เข้ามา ยืนอยู่กับที่ ไม่เดิน */
          var near = gp.total * gp.t;
          custOp = smooth((near - (gp.total - 250)) / 60);
          handed = sc > 40;
          var e0 = gp.base.getPointAtLength(gp.total - 3), e1 = gp.base.getPointAtLength(gp.total);
          var eAng = Math.atan2(e1.y - e0.y, e1.x - e0.x) * 180 / Math.PI + 90 + 180;
          place(walk.cust, e1.x, e1.y, eAng, 0.95, custOp.toFixed(2));   /* ลูกค้าตัวเล็กลงครึ่งนึง เหลือช่องว่างระหว่างรถกับคน */
        }
        place(walk.man, p.x, p.y, ang, 1.15, manOp.toFixed(2));
      } else {
        walk.man.style.opacity = 0; walk.cust.style.opacity = 0;
      }
      bagMan.style.display = handed ? "none" : "";
      bagCust.style.display = handed ? "" : "none";
    }
    window.addEventListener("load", function () { walk.key = ""; storyWake(); });
    window.addEventListener("resize", function () { walk.key = ""; });
    function storyUpdate() {
      sTick = false;
      var mid = window.innerHeight * 0.5, best = 0, bestD = 1e9;
      if (sMedia && sMQ.matches) mid = (parseFloat(window.getComputedStyle(sMedia).top) || 0) + sMedia.offsetHeight / 2;   /* กึ่งกลางรูปที่ตรึงอยู่ */
      {
        sBlocks.forEach(function (b, i) {
          var r = b.getBoundingClientRect();
          var d = (r.top <= mid && r.bottom >= mid) ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
          if (d < bestD) { bestD = d; best = i; }
        });
      }
      /* รูปที่ 2 และ 3 ให้เปลี่ยนเมื่อหัวข้อของข้อนั้นเลื่อนมาถึงกึ่งกลางรูปที่ตรึงอยู่ ไม่ใช่ตอนที่กล่องข้อความยังอยู่ไกล (รูปที่ 4 คงเดิม) */
      if (best === 1 || best === 2) {
        var innB = sBlocks[best].querySelector(".sx-story__in");
        if (innB && mid < innB.getBoundingClientRect().top + 12) best = best - 1;
      }
      /* ทางเดิน: จุดที่หัวข้อเปลี่ยนเป็นสีเต็มเมื่อเดินถึง และคนส่งของเดินตามเส้นประไปตามการเลื่อน */
      sBlocks.forEach(function (b) {
        var inn = b.querySelector(".sx-story__in");
        var dotY = inn ? inn.getBoundingClientRect().top + 12 : b.getBoundingClientRect().top;
        b.classList.toggle("is-passed", mid >= dotY);
      });
      walkUpdate(mid);
      /* จอใหญ่: เปลี่ยนรูปตามรถบรรทุกที่เดินอยู่บนเส้นทาง เมื่อรถเดินไปได้ 3/4 ของช่วงนั้นแล้ว (กึ่งกลางรูปที่ตรึงอยู่ = ครึ่งจอ) ให้เปลี่ยนเป็นรูปถัดไปทันที
         ช่วงที่ i เชื่อมหัวข้อ i กับ i+1 จึงนับจำนวนช่วงที่รถผ่าน 3/4 แล้ว = ลำดับรูป */
      if (sMQ.matches && walk.gaps && walk.gaps.length) {
        var passed = 0;
        walk.gaps.forEach(function (gp) { if (gp.t >= 0.75) passed++; });
        best = Math.min(passed, sBlocks.length - 1);
      }
      if (best !== sCur) {
        sCur = best;
        sBlocks.forEach(function (b, i) { b.classList.toggle("is-active", i === best); });
        sFigs.forEach(function (f, i) { f.classList.toggle("is-active", i === best); });
        if (sCount) sCount.textContent = "0" + (best + 1) + " / 0" + sBlocks.length;
      }
      /* ก้อนน้ำแข็งใหญ่เลื่อนลงช้า ๆ และหมุนตามความคืบหน้าของกริด (เฉพาะจอใหญ่) */
      if (sIce && sMQ.matches && sGrid) {
        var gq = sGrid.getBoundingClientRect();
        var q = Math.min(Math.max((window.innerHeight * 0.5 - gq.top) / gq.height, 0), 1);
        var colW = (sBlocks[0] ? sBlocks[0].parentNode.clientWidth : 600);
        var iw = sIce.offsetWidth, ih = sIce.offsetHeight;
        var yy = q * (gq.height - ih);
        var xx = colW * 0.55 + Math.sin(q * Math.PI * 4) * colW * 0.12 - iw / 2;
        sIce.style.setProperty("--ice-y", yy.toFixed(1) + "px");
        sIce.style.setProperty("--ice-x", xx.toFixed(1) + "px");
        sIce.style.setProperty("--ice-r", (q * 540 - 40).toFixed(1) + "deg");
      }
      /* แท่งสี่เหลี่ยมวิ่งขึ้นลงตามสัดส่วนที่เลื่อนผ่านส่วนนี้ */
      if (sBar && sMedia) {
        var sr = story.getBoundingClientRect();
        var p = Math.min(Math.max((mid - sr.top) / sr.height, 0), 1);
        var travel = sMedia.clientHeight - sBar.offsetHeight;
        sBar.style.setProperty("--bar-y", (p * travel).toFixed(1) + "px");
        sBar.style.setProperty("--bar-r", (p * 720).toFixed(1) + "deg");
      }
    }
    function storyWake() { if (!sTick) { sTick = true; requestAnimationFrame(storyUpdate); } }
    window.addEventListener("scroll", storyWake, { passive: true });
    window.addEventListener("resize", storyWake);
    storyUpdate();
  }

  /* ---------- 5. แถบโทรติดล่าง ---------- */
  var bar = document.getElementById("sxCallbar");
  var site = document.getElementById("site");
  var contact = document.getElementById("contact");
  if (bar && site && "IntersectionObserver" in window) {
    var inSite = false, inContact = false;
    function upd() { bar.classList.toggle("is-on", inSite && !inContact); }
    new IntersectionObserver(function (es) { inSite = es[0].isIntersecting; upd(); }, { threshold: 0.02 }).observe(site);
    if (contact) new IntersectionObserver(function (es) { inContact = es[0].isIntersecting; upd(); }, { threshold: 0.25 }).observe(contact);
  }
})();

/* ---------- 9. รูปสินค้าเลื่อนซ้ายขวา ---------- */
(function () {
  "use strict";
  document.querySelectorAll("[data-slides]").forEach(function (box) {
    var track = box.querySelector(".sx-slides");
    var dots = box.querySelectorAll(".sx-slides__dot");
    var prev = box.querySelector(".sx-slides__nav--prev");
    var next = box.querySelector(".sx-slides__nav--next");
    if (!track) return;
    var n = track.children.length;
    function idx() { return Math.max(0, Math.min(n - 1, Math.round(track.scrollLeft / track.clientWidth))); }
    function go(i) { track.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * track.clientWidth, behavior: "smooth" }); }
    var tick = false;
    function sync() {
      tick = false;
      var i = idx();
      dots.forEach(function (d, k) { d.classList.toggle("is-on", k === i); });
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === n - 1;
    }
    track.addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(sync); } }, { passive: true });
    if (prev) prev.addEventListener("click", function () { go(idx() - 1); });
    if (next) next.addEventListener("click", function () { go(idx() + 1); });
    dots.forEach(function (d, k) { d.addEventListener("click", function () { go(k); }); });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); go(idx() - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); go(idx() + 1); }
    });
    /* ลากด้วยเมาส์ (จอสัมผัสเลื่อนเองตามธรรมชาติอยู่แล้ว) */
    var down = false, sx = 0, sl = 0, moved = 0;
    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = 0; sx = e.clientX; sl = track.scrollLeft;
      track.classList.add("is-drag");
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      moved = Math.max(moved, Math.abs(e.clientX - sx));
      track.scrollLeft = sl - (e.clientX - sx);
    });
    function end() {
      if (!down) return;
      down = false; track.classList.remove("is-drag");
      var cur = track.scrollLeft / track.clientWidth;
      var dir = track.scrollLeft - sl;
      go(Math.abs(dir) > track.clientWidth * 0.18 ? (dir > 0 ? Math.ceil(sl / track.clientWidth + 0.01) : Math.floor(sl / track.clientWidth - 0.01)) : Math.round(sl / track.clientWidth));
    }
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    sync();
  });
})();

/* ---------- 10. กดลิงก์เมนูหรือปุ่มสั่งซื้อ ให้เลื่อนไปจอดที่ตำแหน่งเต็มหน้าเสมอ ---------- */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* หาตำแหน่งจริงของหัวข้อส่วน (ไม่รวมแอนิเมชันเลื่อนขึ้นที่ทำให้ตำแหน่งเหลื่อมชั่วคราว) */
  function absTop(el) {
    var y = 0;
    while (el) { y += el.offsetTop; el = el.offsetParent; }
    return y;
  }
  function targetY(id) {
    var sec = document.querySelector(id);
    if (!sec) return null;
    var head = sec.querySelector(".sx-eyebrow") || sec;
    var gap = window.innerWidth < 860 ? 96 : 140;      /* หัวข้อจอดใต้เมนูเท่านี้ */
    return Math.max(0, absTop(head) - gap);
  }
  var token = 0;
  function snapTo(id) {
    var y = targetY(id);
    if (y === null) return;
    var my = ++token;
    window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
    /* เลื่อนครั้งเดียวไปที่ตำแหน่ง  พอการเลื่อนหยุดแล้วค่อยเช็กตำแหน่งครั้งเดียว (รูปโหลดช้าอาจทำให้ขยับ)
       ถ้าผู้ใช้ลงมือเลื่อนเอง (ล้อเมาส์ สัมผัส คีย์บอร์ด) ยกเลิกการปรับทันที ไม่ดึงกลับ */
    var evs = ["wheel", "touchstart", "keydown", "mousedown"];
    var tm = null, done = false;
    function cleanup() {
      done = true;
      evs.forEach(function (n) { window.removeEventListener(n, cancel, true); });
      window.removeEventListener("scroll", onScroll);
      clearTimeout(tm);
    }
    function cancel() { cleanup(); }
    function finish() {
      if (done) return;
      cleanup();
      if (my !== token) return;
      var t = targetY(id);
      if (t !== null && Math.abs(window.scrollY - t) > 3) window.scrollTo({ top: t, behavior: "instant" });
    }
    function onScroll() { clearTimeout(tm); tm = setTimeout(finish, 180); }
    evs.forEach(function (n) { window.addEventListener(n, cancel, { capture: true, passive: true }); });
    window.addEventListener("scroll", onScroll, { passive: true });
    tm = setTimeout(finish, 1800);
  }
  var MAP = { "#products": "#products", "#contact": "#contact" };
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var h = a.getAttribute("href");
    if (!MAP[h]) return;
    e.preventDefault();
    snapTo(MAP[h]);
    if (history.replaceState) history.replaceState(null, "", h);
  });
})();

/* ============================ §ZOOM ============================ */
/* ปุ่มแว่นขยายอยู่ถัดจากจุดเลื่อนรูปของการ์ดสินค้า: กดแล้วแสดงรูปที่เห็นอยู่ขยายใหญ่ประมาณหนึ่งในสี่ของจอ
   ทุกรูปถูกครอปชิดตัวสินค้า (ตัดขอบว่างโปร่งใส) แล้วขยายให้เต็มกรอบเท่ากัน รูปเล็กก็ซูมขึ้นมา */
(function () {
  "use strict";
  var shade = document.createElement("div"); shade.className = "sx-zoomshade";
  var pop = document.createElement("div"); pop.className = "sx-zoom"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "รูปน้ำแข็งขยาย");
  var big = document.createElement("img"); big.alt = ""; pop.appendChild(big);
  function mkNav(dir) {
    var b = document.createElement("button"); b.type = "button"; b.className = "sx-zoom__nav sx-zoom__nav--" + (dir < 0 ? "prev" : "next");
    b.setAttribute("aria-label", dir < 0 ? "รูปก่อนหน้าของน้ำแข็งนี้" : "รูปถัดไปของน้ำแข็งนี้");
    b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="' + (dir < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7") + '"/></svg>';
    b.addEventListener("click", function (e) { e.stopPropagation(); step(dir); });
    pop.appendChild(b); return b;
  }
  mkNav(-1); mkNav(1);
  var note = document.createElement("div"); note.className = "sx-zoom__note"; pop.appendChild(note);
  document.body.appendChild(shade); document.body.appendChild(pop);
  var open = null, cache = {}, items = [], cur = -1, cs = 0;
  function slideImg(box) {
    var track = box.querySelector(".sx-slides");
    if (!track) return box.querySelector("img");
    var imgs = track.querySelectorAll("img");
    var i = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
    return imgs[Math.min(Math.max(i, 0), imgs.length - 1)];
  }
  /* ครอปชิดเนื้อภาพ: ใช้ช่องอัลฟาของภาพโปร่งใส (ภาพทึบทั้งใบจะไม่ถูกครอป) */
  function tight(im, done) {
    var src = im.currentSrc || im.src;
    if (cache[src]) return done(cache[src]);
    var src0 = src, pic = new Image();      /* โหลดสำเนาใหม่ ไม่พึ่งภาพที่อาจยังโหลดแบบ lazy ไม่เสร็จ */
    pic.onload = function () {
      try {
        var w = pic.naturalWidth, h = pic.naturalHeight;
        var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        var cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(pic, 0, 0);
        var d = cx.getImageData(0, 0, w, h).data, x0 = w, x1 = -1, y0 = h, y1 = -1;
        for (var y = 0; y < h; y += 2) for (var x = 0; x < w; x += 2) { if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        if (x1 < 0 || (x1 - x0 > w * 0.985 && y1 - y0 > h * 0.985)) { cache[src0] = src0; return done(src0); }
        var pad = Math.round(Math.max(w, h) * 0.012); x0 = Math.max(x0 - pad, 0); y0 = Math.max(y0 - pad, 0); x1 = Math.min(x1 + pad, w - 1); y1 = Math.min(y1 + pad, h - 1);
        var c2 = document.createElement("canvas"); c2.width = x1 - x0 + 1; c2.height = y1 - y0 + 1;
        c2.getContext("2d").drawImage(cv, x0, y0, c2.width, c2.height, 0, 0, c2.width, c2.height);
        cache[src0] = c2.toDataURL("image/png"); done(cache[src0]);
      } catch (e) { cache[src0] = src0; done(src0); }
    };
    pic.onerror = function () { done(src0); };
    pic.src = src0;
  }
  function slidesOf(box) { var tr = box.querySelector(".sx-slides"); return tr ? tr.querySelectorAll("img") : box.querySelectorAll("img"); }
  function slideIndex(box) {
    var tr = box.querySelector(".sx-slides"); if (!tr) return 0;
    return Math.min(Math.max(Math.round(tr.scrollLeft / Math.max(tr.clientWidth, 1)), 0), slidesOf(box).length - 1);
  }
  /* แสดงรูปขยายของสไลด์ที่ si ในการ์ด idx (รูปที่เลื่อนอยู่ในการ์ดเดียวกัน) พร้อมเลื่อนสไลด์ในการ์ดตามให้ตรงกัน */
  function show(idx, si) {
    cur = idx; var it = items[idx], imgs = slidesOf(it.box); if (!imgs.length) return;
    if (si === undefined) si = slideIndex(it.box);
    cs = si; var im = imgs[si];
    var nt = im.getAttribute("data-zoom-note") || ""; note.textContent = nt; note.style.display = nt ? "" : "none";
    open = it.btn; it.btn.setAttribute("aria-expanded", "true");
    var tr = it.box.querySelector(".sx-slides");
    if (tr && imgs.length > 1) tr.scrollTo({ left: tr.clientWidth * si, behavior: "smooth" });
    tight(im, function (u) {
      if (cur !== idx || cs !== si || !open) return;           /* เปลี่ยนรูปหรือปิดไปแล้วระหว่างรอโหลด */
      big.setAttribute("src", u); big.alt = im.alt || "";
      pop.classList.add("is-on"); shade.classList.add("is-on");
    });
  }
  function step(dir) {      /* เลื่อนดูรูปอื่นในการ์ดเดียวกัน วนรอบได้ */
    if (cur < 0) return; var n = slidesOf(items[cur].box).length; if (n < 2) return;
    show(cur, (cs + dir + n) % n);
  }
  function hide() {
    pop.classList.remove("is-on"); shade.classList.remove("is-on");
    if (open) { open.setAttribute("aria-expanded", "false"); open = null; } cur = -1; cs = 0;
  }
  var ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6"/></svg>';
  document.querySelectorAll(".sx-card").forEach(function (card) {
    var box = card.querySelector(".sx-card__media"); if (!box) return;
    var dots = box.querySelector(".sx-slides__dots"); if (!dots) return;
    var sp = document.createElement("span"); sp.className = "sx-slides__spacer"; sp.setAttribute("aria-hidden", "true");
    dots.insertBefore(sp, dots.firstChild);
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "sx-zoombtn";
    btn.setAttribute("aria-label", "ขยายรูปน้ำแข็ง"); btn.setAttribute("aria-expanded", "false"); btn.innerHTML = ICON;
    dots.appendChild(btn);
    var nm = card.querySelector(".sx-card__name"); items.push({ box: box, btn: btn, name: nm ? nm.textContent : "" });
    var myIdx = items.length - 1;
    btn.addEventListener("click", function (e) { e.stopPropagation(); if (open === btn) hide(); else show(myIdx); });
  });
  pop.addEventListener("click", hide); shade.addEventListener("click", hide);
  document.addEventListener("keydown", function (e) {
    if (!open) return;
    if (e.key === "Escape") hide();
    else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
  });
  window.addEventListener("scroll", function () { if (open) hide(); }, { passive: true });
})();
