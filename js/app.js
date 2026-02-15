(() => {
  const CORRECT = "04092025"; // ddmmyyyy
  const $ = (id) => document.getElementById(id);

  // ---------- Mobile viewport fix (Safari/Chrome iOS/Android) ----------
  const LOW_POWER = (() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const small = Math.min(window.innerWidth, window.innerHeight) < 420;
    const cores = navigator.hardwareConcurrency || 4;
    return !!reduce || small || cores <= 4;
  })();


  function setViewportVars(){
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty("--vh", `${vh}px`);
  }
  setViewportVars();
  window.addEventListener("resize", () => {
    setViewportVars();
  }, { passive: true });


  // ---------- Error overlay (fuori dalle slide) ----------
  const errorOverlay = $("errorOverlay");
  const errorText = $("errorText");
  const errorClose = $("errorClose");

  function showError(err, extra) {
    const msg =
      typeof err === "string"
        ? err
        : (err && (err.stack || err.message)) || String(err);

    const more = extra ? "\n\n" + String(extra) : "";

    if (errorText) errorText.textContent = msg + more;

    if (errorOverlay) {
      errorOverlay.hidden = false;
      errorOverlay.setAttribute("aria-hidden", "false");
    } else {
      // fallback estremo
      alert(msg);
    }
  }

  if (errorClose) {
    errorClose.addEventListener("click", () => {
      if (!errorOverlay) return;
      errorOverlay.hidden = true;
      errorOverlay.setAttribute("aria-hidden", "true");
    });
  }

  window.addEventListener("error", (e) => {
    // e.error può essere undefined su alcuni browser (file://)
    const extra = "Fonte: " + (e.filename || "") + ":" + (e.lineno || "") + ":" + (e.colno || "");
    showError(e.error || e.message || "Errore JS sconosciuto", extra);
  });

  window.addEventListener("unhandledrejection", (e) => {
    showError(e.reason || "Promise rejection", "Unhandled promise rejection");
  });

  // ---------- App ----------
  try {
    // Slides
    const slides = $("slides");
    const slideCount = Number(slides?.dataset?.count || 6);
    if (slides) {
      document.documentElement.style.setProperty("--count", String(slideCount));
    }
    let currentSlide = 1;
    let sliding = false;

    function goToSlide(n) {
      if (!slides) return;
      currentSlide = Math.max(1, Math.min(slideCount, n));
      const x = (currentSlide - 1) * 100;
      slides.style.transform = `translate3d(-${x}vw, 0, 0)`;

      // Cancel pending story timers from other slides
      for (let s = 2; s <= slideCount; s++){
        if (s !== currentSlide) clearStoryTimers?.(s);
      }

      if (currentSlide === 7){ playIntroTyping(); }
      startBgEffectForSlide(currentSlide);
    }


    // Welcome/Pass elements
    const welcomeScreen = $("welcomeScreen");
    const passScreen = $("passScreen");
    const btnAccess = $("btnAccess");
    const btnBack = $("btnBack");
    const btnHint = $("btnHint");
    const hintMsg = $("hintMsg");
    const passInput = $("passInput");
    const passcodeDisplay = $("passcodeDisplay");
    const slots = [$("s0"), $("s1"), $("s2"), $("s3"), $("s4"), $("s5"), $("s6"), $("s7")];

    // Celebration elements
    const celebration = $("celebration");
    const confettiBurst = $("confettiBurst");
    const balloons = $("balloons");
    const btnProceed = $("btnProceed");

    // Hint puzzle elements
    const hintOverlay = $("hintOverlay");
    const hintBoard = $("hintBoard");
    const hintFolder = $("hintFolder");
    const hintProgress = $("hintProgress");
    const behindText = $("behindText");
    const hintReset = $("hintReset");
    const hintClose = $("hintClose");

    // Guard: essential elements
    if (!welcomeScreen || !passScreen || !btnAccess || !btnBack || !passInput || !btnProceed) {
      throw new Error("Elementi mancanti nell'HTML (id non trovati).");
    }

    let active = "welcome"; // welcome | pass
    let hintOpen = false;
    let unlocked = false;
    let value = "";

    function renderPass() {
      for (let i = 0; i < 8; i++) {
        const el = slots[i];
        if (!el) continue;
        el.textContent = i < value.length ? "●" : "-";
      }
    }

    function hideCelebration() {
      if (celebration) celebration.hidden = true;
      if (btnProceed) {
        btnProceed.hidden = true;
        btnProceed.classList.remove("show");
      }
      if (confettiBurst) confettiBurst.innerHTML = "";
      if (balloons) balloons.innerHTML = "";
    }

    function hardResetPass() {
      value = "";
      unlocked = false;
      if (hintMsg) hintMsg.textContent = "";
      renderPass();
      hideCelebration();
      passInput.value = "";
    }

    function showPass() {
      active = "pass";
      welcomeScreen.hidden = true;
      passScreen.hidden = false;
      hardResetPass();
      passInput.focus({ preventScroll: true });
    }

    function showWelcome() {
      active = "welcome";
      passScreen.hidden = true;
      welcomeScreen.hidden = false;
      closeHintOverlay();
      hardResetPass();
    }

    btnAccess.addEventListener("click", showPass);
    btnBack.addEventListener("click", showWelcome);

    // Focus helper for physical keyboard
    function focusPassInput() {
      if (active === "pass" && !unlocked && !hintOpen) passInput.focus({ preventScroll: true });
    }
    passScreen.addEventListener("mousedown", focusPassInput);
    passScreen.addEventListener("touchstart", focusPassInput, { passive: true });
    passcodeDisplay?.addEventListener("click", focusPassInput);

    function addDigit(d) {
      if (active !== "pass" || unlocked || hintOpen || sliding) return;
      if (value.length >= 8) return;
      value += d;
      renderPass();
      check();
    }
    function backspace() {
      if (active !== "pass" || unlocked || hintOpen || sliding) return;
      if (value.length === 0) return;
      value = value.slice(0, -1);
      renderPass();
      if (hintMsg) hintMsg.textContent = "";
    }
    function clearAll() {
      if (active !== "pass" || unlocked || hintOpen || sliding) return;
      value = "";
      renderPass();
      if (hintMsg) hintMsg.textContent = "";
    }

    document.addEventListener(
      "keydown",
      (e) => {
        if (active !== "pass") return;

        if (e.key === "Escape") {
          e.preventDefault();
          if (hintOpen) {
            closeHintOverlay();
            return;
          }
          clearAll();
          return;
        }

        if (unlocked || hintOpen || sliding) return;

        if (/^\d$/.test(e.key)) {
          e.preventDefault();
          addDigit(e.key);
          return;
        }
        if (e.key === "Backspace" || e.key === "Delete") {
          e.preventDefault();
          backspace();
          return;
        }
        if (e.key.length === 1) e.preventDefault();
      },
      { capture: true }
    );

    passInput.addEventListener("input", () => {
      if (active !== "pass" || unlocked || hintOpen || sliding) return;
      const digits = (passInput.value || "").replace(/\D+/g, "");
      passInput.value = "";
      for (const ch of digits) addDigit(ch);
    });

    function check() {
      if (value.length !== 8) return;
      if (value === CORRECT) {
        unlocked = true;
        if (hintMsg) hintMsg.textContent = "";
        showCelebration();
      } else {
        if (hintMsg) hintMsg.textContent = "Mmm… riprova 🙂";
        setTimeout(() => {
          value = "";
          renderPass();
          if (hintMsg) hintMsg.textContent = "";
        }, 650);
      }
    }

    // ---------- Celebration ----------
    const confettiColors = [
      "rgba(255,77,166,.95)",
      "rgba(255,122,200,.92)",
      "rgba(255,255,255,.86)",
      "rgba(175,110,255,.86)",
      "rgba(255,220,140,.86)",
      "rgba(120,210,255,.82)",
    ];

    function buildBalloons() {
      if (!balloons) return;
      balloons.innerHTML = "";
      const palette = [
        "rgba(255,77,166,.22)",
        "rgba(255,122,200,.20)",
        "rgba(255,255,255,.16)",
        "rgba(175,110,255,.18)",
        "rgba(255,220,140,.18)",
        "rgba(120,210,255,.16)",
      ];
      const count = LOW_POWER ? 8 : 14;
      for (let i = 0; i < count; i++) {
        const b = document.createElement("span");
        b.className = "balloon";
        b.style.left = (3 + Math.random() * 94).toFixed(2) + "%";
        b.style.setProperty("--w", (30 + Math.random() * 34).toFixed(0) + "px");
        b.style.setProperty("--t", (7.0 + Math.random() * 5.8).toFixed(2) + "s");
        b.style.setProperty("--d", (Math.random() * 2.2).toFixed(2) + "s");
        b.style.setProperty("--x", (Math.random() * 160 - 80).toFixed(0) + "px");
        b.style.setProperty("--o", (0.38 + Math.random() * 0.38).toFixed(2));
        b.style.setProperty("--r0", (Math.random() * 12 - 6).toFixed(1) + "deg");
        b.style.setProperty("--c", palette[Math.floor(Math.random() * palette.length)]);
        balloons.appendChild(b);
      }
    }

    function oneHugeConfettiBurst() {
      if (!confettiBurst) return;
      confettiBurst.innerHTML = "";
      const pieces = LOW_POWER ? 120 : 260;

      // Batch creation to avoid blocking the main thread on mobile
      let i = 0;
      const batch = LOW_POWER ? 24 : 48;

      const makePiece = () => {
        const p = document.createElement("span");
        p.className = "confetti-piece";

        const w = 4 + Math.random() * 14;
        const h = 6 + Math.random() * 22;
        p.style.width = w.toFixed(0) + "px";
        p.style.height = h.toFixed(0) + "px";

        const shapeRoll = Math.random();
        if (shapeRoll < 0.25) p.style.borderRadius = "999px";
        else if (shapeRoll < 0.55) p.style.borderRadius = "2px";
        else p.style.borderRadius = "6px";

        p.style.background = confettiColors[Math.floor(Math.random() * confettiColors.length)];
        p.style.opacity = (0.72 + Math.random() * 0.28).toFixed(2);

        const angle = Math.random() * Math.PI * 2;
        const base = 260 + Math.random() * 240;

        const vx = Math.cos(angle) * base + (Math.random() * 220 - 110);
        const vy = Math.sin(angle) * base - (220 + Math.random() * 240);

        const x0 = 50 + (Math.random() * 18 - 9);
        const y0 = 62 + (Math.random() * 8 - 4);

        p.style.left = x0.toFixed(2) + "%";
        p.style.top = y0.toFixed(2) + "%";
        p.style.setProperty("--tx", vx.toFixed(0) + "px");
        p.style.setProperty("--ty", vy.toFixed(0) + "px");
        p.style.setProperty("--r", (Math.random() * 720 - 360).toFixed(0) + "deg");
        p.style.setProperty("--d", (0.20 + Math.random() * 0.28).toFixed(2) + "s");
        p.style.setProperty("--t", (2.15 + Math.random() * 0.95).toFixed(2) + "s");

        confettiBurst.appendChild(p);
        p.addEventListener("animationend", () => p.remove());
      };

      const pump = () => {
        const end = Math.min(i + batch, pieces);
        for (; i < end; i++) makePiece();
        if (i < pieces) requestAnimationFrame(pump);
      };
      requestAnimationFrame(pump);
    }

    function showCelebration() {
      if (celebration) celebration.hidden = false;
      if (btnProceed) {
        btnProceed.hidden = false;
        btnProceed.classList.remove("show");
      }
      buildBalloons();
      oneHugeConfettiBurst();
      setTimeout(() => btnProceed?.classList.add("show"), 950);
    }

    btnProceed.addEventListener("click", () => {
      if (sliding) return;
      sliding = true;

      // Stop heavy celebration animations immediately (mobile performance)
      hideCelebration();

      // zoom only on slide1 to avoid showing other slides
      document.getElementById("slide1")?.classList.add("zooming");
      goToSlide(2);

      setTimeout(() => {
        revealStoryLines(2);
        document.getElementById("slide1")?.classList.remove("zooming");
        sliding = false;
      }, 3050);
    });


    // ---------- Background chapter effects (bla / emojis) ----------
    const bgBla = $("bgBla");
    const bgEmoji = $("bgEmoji");
    let fxTimer = null;
    let fxTarget = null;

    function clearBgEffects(){
      if (fxTimer){ clearInterval(fxTimer); fxTimer = null; }
      if (bgBla) bgBla.innerHTML = "";
      if (bgEmoji) bgEmoji.innerHTML = "";
      fxTarget = null;
    }

    function spawnFloat(targetEl, kind){
      if (!targetEl) return;

      const item = document.createElement("span");
      item.className = "float-item";

      if (kind === "bla"){
        // randomize "BLA" variants
        const variants = ["bla", "bla!", "BLA", "bla…", "bla bla", "BLA BLA", "bla?"];
        item.textContent = variants[Math.floor(Math.random()*variants.length)];
      } else {
        // emojis
        const variants = ["😊", "❤️", "😊❤️", "❤️😊", "💘", "✨", "🥰", "😘"];
        item.textContent = variants[Math.floor(Math.random()*variants.length)];
      }

      const w = window.innerWidth;
      const h = window.innerHeight;

      const x = Math.floor(Math.random() * (w - 40));
      const y = Math.floor(Math.random() * (h - 40));

      const dx = Math.floor((Math.random()*2-1) * 120);
      const dy = Math.floor((Math.random()*2-1) * 120);

      const dur = 1400 + Math.random()*1700;
      const op = kind === "bla" ? (0.10 + Math.random()*0.14) : (0.22 + Math.random()*0.30);

      const rot = Math.floor((Math.random()*2-1) * 12);

      item.style.setProperty("--x", x + "px");
      item.style.setProperty("--y", y + "px");
      item.style.setProperty("--dx", dx + "px");
      item.style.setProperty("--dy", dy + "px");
      item.style.setProperty("--dur", dur + "ms");
      item.style.setProperty("--op", op.toFixed(2));
      item.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg)`;

      targetEl.appendChild(item);
      item.addEventListener("animationend", () => item.remove());
    }

    function startBgEffectForSlide(slideIndex){
      clearBgEffects();
      if (slideIndex === 4 && bgBla){
        fxTarget = "bla";
        fxTimer = setInterval(() => spawnFloat(bgBla, "bla"), 180);
        // burst initial
        for (let i=0;i<14;i++) setTimeout(()=>spawnFloat(bgBla,"bla"), i*40);
      } else if (slideIndex === 5 && bgEmoji){
        fxTarget = "emoji";
        fxTimer = setInterval(() => spawnFloat(bgEmoji, "emoji"), 240);
        for (let i=0;i<12;i++) setTimeout(()=>spawnFloat(bgEmoji,"emoji"), i*55);
      }
    }

    // ---------- Story reveal + navigation ----------
    const storyTimeouts = new Map();

    function clearStoryTimers(slideIndex){
      const arr = storyTimeouts.get(slideIndex);
      if (arr){ arr.forEach(clearTimeout); }
      storyTimeouts.delete(slideIndex);
    }

    function resetStoryLines(slideIndex){
      const slide = document.getElementById('slide' + slideIndex);
      if (!slide) return;
      slide.querySelectorAll('.story-line').forEach(l => l.classList.remove('show'));
    }

    function revealStoryLines(slideIndex) {
      const slide = document.getElementById("slide" + slideIndex);
      if (!slide) return;

      // prevent timer pile-up (mobile jank)
      clearStoryTimers(slideIndex);
      resetStoryLines(slideIndex);

      const lines = slide.querySelectorAll(".story-line");
      const timers = [];
      lines.forEach((line) => {
        const delay = Number(line.dataset.delay || 0);
        timers.push(setTimeout(() => line.classList.add("show"), delay));
      });
      storyTimeouts.set(slideIndex, timers);
    }

    document.addEventListener("click", (e) => {
      const prevBtn = e.target.closest?.(".story-prev");
      if (prevBtn) {
        const prev = Math.max(2, currentSlide - 1);
        goToSlide(prev);
        setTimeout(() => revealStoryLines(prev), 650);
        return;
      }

      const nextBtn = e.target.closest?.(".story-next");
      if (!nextBtn) return;
      const next = Number(nextBtn.dataset.next || 0);
      if (!next) return;

      goToSlide(next);
      setTimeout(() => revealStoryLines(next), 650);
    });

    // ---------- Hint puzzle ----------
    const COLS = 8,
      ROWS = 6;
    let hintTiles = [];
    let removed = 0;
    let resizeTimer = null;

    function setHintProgress() {
      if (hintProgress) hintProgress.textContent = `${removed} / ${hintTiles.length}`;
    }
    function hintBoardRect() {
      return hintBoard.getBoundingClientRect();
    }
    function hintFolderRect() {
      return hintFolder.getBoundingClientRect();
    }

    function randomizeTextPosition() {
      if (!behindText) return;
      const br = hintBoardRect();
      const pad = 14;
      const yMin = Math.max(pad, br.height * 0.72);
      const yMax = br.height - 12;
      const xMin = pad;
      const xMax = br.width - 220;

      const x = Math.max(xMin, Math.min(xMax, xMin + Math.random() * (xMax - xMin)));
      const y = Math.max(yMin, Math.min(yMax, yMin + Math.random() * (yMax - yMin)));
      const rot = (Math.random() * 6 - 3).toFixed(2);

      behindText.style.left = `${x}px`;
      behindText.style.top = `${y}px`;
      behindText.style.transform = `rotate(${rot}deg)`;
    }

    function clearHintTiles() {
      hintTiles.forEach((t) => t.el.remove());
      hintTiles = [];
      removed = 0;
      setHintProgress();
    }

    function createHintTiles() {
      if (!hintBoard) return;
      clearHintTiles();
      const br = hintBoardRect();
      const w = br.width / COLS;
      const h = br.height / ROWS;

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const el = document.createElement("div");
          el.className = "tile";

          const ww = Math.ceil(w + 0.8);
          const hh = Math.ceil(h + 0.8);
          const x = Math.round(c * w);
          const y = Math.round(r * h);

          el.style.width = `${ww}px`;
          el.style.height = `${hh}px`;
          el.style.left = `${x}px`;
          el.style.top = `${y}px`;
          el.style.backgroundSize = `${Math.round(br.width)}px ${Math.round(br.height)}px`;
          el.style.backgroundPosition = `${-x}px ${-y}px`;

          hintBoard.appendChild(el);
          const tile = { el, homeX: x, homeY: y, removed: false };
          hintTiles.push(tile);
          makeHintDraggable(tile);
        }
      }

      randomizeTextPosition();
      setHintProgress();
    }

    function makeHintDraggable(tile) {
      const el = tile.el;
      let startX = 0,
        startY = 0,
        offsetX = 0,
        offsetY = 0,
        dragging = false;

      const getPoint = (e) => ({ x: e.clientX, y: e.clientY });

      function onDown(e) {
        if (tile.removed) return;
        dragging = true;
        el.classList.add("dragging");
        el.style.zIndex = "50";

        const p = getPoint(e);
        startX = p.x;
        startY = p.y;
        offsetX = parseFloat(el.style.left) || 0;
        offsetY = parseFloat(el.style.top) || 0;

        e.preventDefault();
        el.setPointerCapture?.(e.pointerId);
        window.addEventListener("pointermove", onMove, { passive: false });
        window.addEventListener("pointerup", onUp, { passive: false });
      }

      function onMove(e) {
        if (!dragging) return;
        const p = getPoint(e);
        el.style.left = `${offsetX + (p.x - startX)}px`;
        el.style.top = `${offsetY + (p.y - startY)}px`;
        e.preventDefault();
      }

      function onUp(e) {
        if (!dragging) return;
        dragging = false;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        el.classList.remove("dragging");

        const fr = hintFolderRect();
        const er = el.getBoundingClientRect();
        const cx = er.left + er.width / 2;
        const cy = er.top + er.height / 2;
        const inside = cx >= fr.left && cx <= fr.right && cy >= fr.top && cy <= fr.bottom;

        if (inside) {
          tile.removed = true;
          removed += 1;
          setHintProgress();

          el.style.transition = "transform .18s ease, opacity .18s ease";
          el.style.opacity = "0";
          el.style.transform = "scale(.75)";
          setTimeout(() => {
            el.style.display = "none";
          }, 190);
        } else {
          el.style.transition = "left .18s ease, top .18s ease";
          el.style.left = `${tile.homeX}px`;
          el.style.top = `${tile.homeY}px`;
          setTimeout(() => {
            el.style.transition = "";
            el.style.zIndex = "";
            el.style.transform = "";
          }, 200);
        }
        e.preventDefault();
      }

      el.addEventListener("pointerdown", onDown, { passive: false });
    }

    function resetHint() {
      hintTiles.forEach((t) => {
        t.removed = false;
        t.el.style.display = "block";
        t.el.style.opacity = "1";
        t.el.style.transform = "";
        t.el.style.left = `${t.homeX}px`;
        t.el.style.top = `${t.homeY}px`;
        t.el.style.zIndex = "";
        t.el.style.transition = "";
      });
      removed = 0;
      randomizeTextPosition();
      setHintProgress();
    }

    function openHintOverlay() {
      if (active !== "pass") return;
      if (!hintOverlay) return;
      hintOpen = true;
      hintOverlay.hidden = false;
      hintOverlay.setAttribute("aria-hidden", "false");
      requestAnimationFrame(() => createHintTiles());
    }

    function closeHintOverlay() {
      if (!hintOverlay) return;
      hintOpen = false;
      hintOverlay.hidden = true;
      hintOverlay.setAttribute("aria-hidden", "true");
      clearHintTiles();
      if (active === "pass" && !unlocked) passInput.focus({ preventScroll: true });
    }

    btnHint?.addEventListener("click", openHintOverlay);
    hintClose?.addEventListener("click", closeHintOverlay);
    hintReset?.addEventListener("click", resetHint);
    hintOverlay?.addEventListener("mousedown", (e) => {
      if (e.target === hintOverlay) closeHintOverlay();
    });

    window.addEventListener("resize", () => {
      if (!hintOpen) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => createHintTiles(), 120);
    });

    
    // ---------- Chapter 5 refresh (same slide, no slide change) ----------
    const btnCh5Continue = $("btnCh5Continue");
    const ch5Refresh = $("ch5Refresh");
    const refreshText = $("refreshText");

    btnCh5Continue?.addEventListener("click", () => {
      const sc = document.querySelector("#slide6 .story-content");
      if (sc){
        sc.style.transition = "opacity .7s ease";
        sc.style.opacity = "0";
        setTimeout(()=>{ sc.style.display = "none"; }, 720);
      }
      if (ch5Refresh){
        ch5Refresh.hidden = false;
        ch5Refresh.style.opacity = "0";
        ch5Refresh.style.transition = "opacity .7s ease";
        setTimeout(()=>{ ch5Refresh.style.opacity="1"; }, 40);
      }
      const btn = $("btnShyStart");
      if (btn){
        btn.style.left = "50%";
        btn.style.top = "62%";
        btn.style.transform = "translate(-50%,-50%)";
        btn.style.display = "inline-flex";
      }
    });

    // ---------- Shy button logic (chapter 5 refresh) ----------
    const btnShyStart = $("btnShyStart");
    const shyMessage = $("shyMessage");
    let shyClicks = 0;
    const shyMaxMoves = 5;

    function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

    function randomShyPosition(level){
      if (!btnShyStart) return;

      const w = window.innerWidth;
      const h = window.innerHeight;

      // Avoid center area where the refresh text sits
      const noGoW = Math.min(760, w * 0.80);
      const noGoH = Math.min(520, h * 0.62);
      const noGoLeft = (w - noGoW) / 2;
      const noGoTop  = (h - noGoH) / 2;

      const margin = clamp(150 - level*12, 96, 150);

      function pick(){
        const x = margin + Math.random() * (w - margin*2);
        const y = margin + Math.random() * (h - margin*2);
        return {x, y};
      }

      let p = pick();
      let tries = 0;
      while (tries < 30){
        const insideNoGo =
          p.x > noGoLeft && p.x < noGoLeft + noGoW &&
          p.y > noGoTop  && p.y < noGoTop  + noGoH;
        if (!insideNoGo) break;
        p = pick();
        tries++;
      }

      const dur = clamp(420 - level*55, 140, 420);
      btnShyStart.style.transition = `left ${dur}ms ease, top ${dur}ms ease, transform .18s ease`;

      btnShyStart.style.left = p.x + "px";
      btnShyStart.style.top  = p.y + "px";
      btnShyStart.style.transform = "translate(-50%,-50%)";
    }

    function shiver(level){
      if (!btnShyStart) return;
      btnShyStart.classList.remove("shiver");
      void btnShyStart.offsetWidth;
      btnShyStart.style.animationDuration = clamp(280 - level*18, 170, 280) + "ms";
      btnShyStart.classList.add("shiver");
    }

    btnShyStart?.addEventListener("mouseenter", () => {
      if (shyClicks <= shyMaxMoves) shiver(shyClicks);
    });

    btnShyStart?.addEventListener("click", () => {
      if (shyClicks < shyMaxMoves){
        shyClicks++;
        shiver(shyClicks);
        randomShyPosition(shyClicks);
        return;
      }

      // 6th click: fade out refresh text, show final message, fade it, then go to slide 7
      btnShyStart.classList.add("shy-heart");
      shiver(6);
      setTimeout(() => btnShyStart.classList.add("shy-final-pop"), 220);

      if (refreshText){
        refreshText.classList.add("fade-away");
      }

      setTimeout(() => {
        if (shyMessage) shyMessage.hidden = false;
      }, 950);

      setTimeout(() => {
        shyMessage?.classList.add("fade-out");
      }, 3400);

      setTimeout(() => {
        goToSlide(7);
      }, 5200);
    });

    // ---------- Intro typing (slide 7) ----------
    const introTyping = $("introTyping");
    const introCursor = $("introCursor");
    const openGalleryBtn = $("openGalleryBtn");
    let introPlayed = false;

    function typewriter(el, text, speedMs=40){
      return new Promise((resolve) => {
        if (!el){ resolve(); return; }
        el.textContent = "";
        let i = 0;
        const tick = () => {
          el.textContent = text.slice(0, i);
          i++;
          if (i <= text.length) setTimeout(tick, speedMs);
          else resolve();
        };
        tick();
      });
    }

    async function playIntroTyping(){
      if (introPlayed) return;
      introPlayed = true;
      const text = introTyping?.dataset?.text || "";
      if (!text) return;

      // reset button state if user comes back
      if (openGalleryBtn){
        openGalleryBtn.hidden = true;
        openGalleryBtn.classList.remove("show");
      }

      if (introCursor) introCursor.style.opacity = "1";
      await typewriter(introTyping, text, 40);

      // After 2 seconds, reveal the button under the cursor
      setTimeout(() => {
        if (!openGalleryBtn) return;
        openGalleryBtn.hidden = false;
        // trigger CSS transition
        requestAnimationFrame(() => openGalleryBtn.classList.add("show"));
      }, 2000);
}

// Open gallery (new tab)
openGalleryBtn?.addEventListener("click", () => {
  try {
    // Open a new tab/window with the gallery page
    window.open("./gallery.html", "_blank", "noopener,noreferrer");
  } catch (e) {
    // fallback: same tab
    window.location.href = "./gallery.html";
  }
});

// Initial state
    renderPass();
    goToSlide(1);
    hideCelebration();
  } catch (err) {
    showError(err);
  }
})();