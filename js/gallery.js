// Gallery + Player (offline friendly)
// Foto attese: assets/img/gallery/001.jpg ... (fino a PHOTO_COUNT)
// Audio atteso: assets/audio/01.mp3, 02.mp3, 03.mp3

function getSiteBase(){
  // Works with:
  // - /gallery.html (same folder as assets/)
  // - /gallery/     (pretty URL folder that serves gallery.html)
  // In the latter case, assets/ is one level up.
  const url = new URL(window.location.href);
  const isFolderLike = url.pathname.endsWith("/");
  return new URL(isFolderLike ? "../" : "./", url);
}

const tracks = (() => {
  // mobile viewport fix
  const setViewportVars = () => {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);
  };
  setViewportVars();
  window.addEventListener('resize', setViewportVars, { passive:true });
  window.addEventListener('orientationchange', () => setTimeout(setViewportVars, 50), { passive:true });

  const base = getSiteBase();
  const m = window.MEDIA_MANIFEST;
  const names = (m && Array.isArray(m.audio) && m.audio.length)
    ? m.audio
    : ["01.mp3","02.mp3","03.mp3"];
  return names.map((name, i) => ({
    title: String(i + 1).padStart(2, "0"),
    src: new URL(`assets/audio/${name}`, base).href
  }));
})();

(() => {
  const $ = (id) => document.getElementById(id);
  const statusEl = $("status");
  const setStatus = (msg) => { if (statusEl) statusEl.textContent = msg || ""; };

  // ---------------- Future message overlay (typing) ----------------
  const intro = $("intro");
  const introTextEl = $("introText");
  const introBack = $("introBack");
  const introContinue = $("introContinue");

  const INTRO_MESSAGE =
    "Queste sono solo alcune delle nostre foto…\n" +
    "ma i ricordi più belli devono ancora arrivare.\n" +
    "Ci aspettano nuovi sorrisi, nuovi momenti, nuove avventure…\n" +
    "e chissà quante cose meravigliose ci riserverà il futuro. 💞";

  function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }

  function typeText(el, text, speed = 26){
    if (!el) return Promise.resolve();
    el.textContent = "";
    return new Promise((resolve) => {
      let i = 0;
      const tick = () => {
        i += 1;
        el.textContent = text.slice(0, i);
        if (i >= text.length) return resolve();
        const ch = text[i - 1];
        const extra = (ch === "\n") ? 260 : 0;
        setTimeout(tick, speed + extra);
      };
      tick();
    });
  }

  async function openFutureMessage(){
    if (!intro || !introTextEl || !introBack || !introContinue) return;
    intro.classList.remove("is-hidden");
    introBack.classList.remove("is-show");
    introContinue.classList.remove("is-show");
    introBack.disabled = true;
    introContinue.disabled = true;

    await typeText(introTextEl, INTRO_MESSAGE, 24);
    await sleep(450);

    introBack.disabled = false;
    introContinue.disabled = false;
    introBack.classList.add("is-show");
    introContinue.classList.add("is-show");

    return new Promise((resolve) => {
      introBack.addEventListener("click", () => {
        intro.classList.add("is-hidden");
        resolve(true);
      }, { once: true });

      introContinue.addEventListener("click", () => {
        window.location.href = new URL("final.html", getSiteBase()).href;
        resolve(true);
      }, { once: true });
    });
  }

  // ---------------- Photos ----------------
  // Quante foto vuoi gestire (se ne metti meno, la galleria si ferma automaticamente all’ultima esistente).
  const PHOTO_COUNT = 69;

  // 001.jpg, 002.jpg, ...
  const photos = Array.from({ length: PHOTO_COUNT }, (_, i) => {
    const n = String(i + 1).padStart(3, "0");
    return new URL(`assets/img/gallery/${n}.jpg`, getSiteBase()).href;
  });

  let index = 0;

  // Se qualche foto manca, riduciamo maxOk automaticamente al primo errore trovato.
  let maxOk = photos.length - 1;

  const photoEl = $("photo");
  const thumbsRow = $("thumbsRow");
  const prevBtn = $("prev");
  const nextBtn = $("next");
  const futureBtn = $("futureBtn");
  const thumbPrev = $("thumbPrev");
  const thumbNext = $("thumbNext");
  // numero anteprime visibili: ora è automatico (dipende dalla larghezza)
  let endUnlocked = false;
  let probing = true; // all'avvio cerchiamo l'ultima foto esistente

  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
  const len = () => (maxOk + 1);

  function renderThumbs(){
    if (!thumbsRow) return;

    // Renderizziamo TUTTE le anteprime (maxOk+1). Lo scorrimento è gestito via CSS (overflow-x)
    // e i pulsanti ❮ ❯ fanno scroll “smooth” del viewport.
    thumbsRow.innerHTML = "";

    for (let i = 0; i < len(); i++){
      const src = photos[i];
      const b = document.createElement("button");
      b.type = "button";
      b.className = "thumb";
      b.setAttribute("aria-label", `Apri foto ${i + 1}`);
      b.dataset.index = String(i);

      const img = document.createElement("img");
      img.src = src;
      img.alt = `Anteprima ${i + 1}`;
      b.appendChild(img);

      if (i === index) b.classList.add("active");

      b.addEventListener("click", () => {
        index = i;
        renderAll();
    updateThumbNav();
      });

      thumbsRow.appendChild(b);
    }

    // dopo il render, centra l’anteprima attiva
    centerActiveThumb(false);
  }

  function centerActiveThumb(smooth = true){
    const btn = thumbsRow?.querySelector(`.thumb[data-index="${index}"]`);
    const viewport = document.querySelector(".thumbs-viewport");
    if (!btn || !viewport) return;

    // scrollIntoView con inline:center è il modo più robusto cross-browser
    try{
      btn.scrollIntoView({ behavior: smooth ? "smooth" : "auto", inline: "center", block: "nearest" });
    }catch{
      // fallback: niente
    }
  }

  function updateNav(){
    if (prevBtn) prevBtn.disabled = (index <= 0);
    if (nextBtn) nextBtn.disabled = (index >= maxOk);

    const atEnd = (index >= maxOk);

    if (futureBtn){
      // Compare SOLO quando arrivi all’ultima foto
      if (atEnd && !endUnlocked){
        endUnlocked = true;
        futureBtn.parentElement?.classList.remove("is-hidden");
        futureBtn.classList.add("is-show");
      }
      if (!endUnlocked){
        futureBtn.parentElement?.classList.add("is-hidden");
      }
      futureBtn.disabled = !atEnd;
    }
  }

  function setPhotoSrc(i){
    if (!photoEl) return;

    const src = photos[i];

    // Importantissimo: impostare prima gli handler, poi src
    photoEl.onerror = () => {
      setStatus(`Foto non trovata: ${src}`);
      // Se stiamo “sondando” la coda, basta tagliare maxOk e uscire
      if (probing){
        maxOk = Math.max(0, i - 1);
        probing = false;
        index = clamp(index, 0, maxOk);
        renderAll();
        return;
      }

      // In uso normale: se una foto manca, riduci maxOk e torna all’ultima valida
      maxOk = Math.min(maxOk, i - 1);
      index = clamp(index, 0, maxOk);
      renderAll();
    };

    photoEl.onload = () => { setStatus(""); };

    photoEl.src = src;
  }

  function renderAll(){
    setPhotoSrc(index);
    renderThumbs();
    updateNav();
    centerActiveThumb(true);
  }

  function gotoNext(){
    if (index >= maxOk) return;
    index += 1;
    renderAll();
  }

  function gotoPrev(){
    if (index <= 0) return;
    index -= 1;
    renderAll();
  }

  // Scorrimento anteprime (carousel)
  function thumbsBack(){
    const viewport = document.querySelector(".thumbs-viewport");
    if (!viewport) return;
    viewport.scrollBy({ left: -(viewport.clientWidth * 0.9), behavior: "smooth" });
  }
  function thumbsFwd(){
    const viewport = document.querySelector(".thumbs-viewport");
    if (!viewport) return;
    viewport.scrollBy({ left: +(viewport.clientWidth * 0.9), behavior: "smooth" });
  }

  // Sonda iniziale: carichiamo l’ultima foto teorica per capire quante esistono davvero
  // (Se tutte esistono, non cambia niente; se ne mancano, si riduce maxOk senza “bloccare” lo script.)
  function probeTail(){
    if (!photoEl) return;
    probing = true;
    // proviamo a caricare l’ultima: se fallisce, onerror riduce maxOk
    setPhotoSrc(maxOk);
  }

  // Eventi foto
  prevBtn?.addEventListener("click", gotoPrev);
  nextBtn?.addEventListener("click", gotoNext);

  document.addEventListener("keydown", (e) => {
    if (intro && !intro.classList.contains("is-hidden")) return; // se overlay aperto, ignora
    if (e.key === "ArrowLeft") gotoPrev();
    if (e.key === "ArrowRight") gotoNext();
  });

  // Eventi anteprime
  
  const thumbsViewport = document.querySelector(".thumbs-viewport");
  function updateThumbNav(){
    if (!thumbsViewport) return;
    const maxScroll = thumbsViewport.scrollWidth - thumbsViewport.clientWidth;
    const x = thumbsViewport.scrollLeft;
    if (thumbPrev) thumbPrev.disabled = (x <= 1);
    if (thumbNext) thumbNext.disabled = (x >= maxScroll - 1);
  }
  thumbsViewport?.addEventListener("scroll", () => requestAnimationFrame(updateThumbNav));
  thumbPrev?.addEventListener("click", thumbsBack);
  thumbNext?.addEventListener("click", thumbsFwd);

  // CTA finale
  futureBtn?.addEventListener("click", openFutureMessage);

  // ---------------- Player (iPhone compact) ----------------
  const audio = $("audio");
  if (audio){
    audio.onerror = () => setStatus(`Audio non trovato: ${audio.currentSrc || audio.src}`);
    audio.onloadedmetadata = () => { if (audio.duration && isFinite(audio.duration)) setStatus(""); };
  }
  const seek = $("seek");
  const vol = $("vol");
  const tCur = $("tCur");
  const tDur = $("tDur");
  const trackTitle = $("trackTitle");

  const btnPlay = $("btnPlay");
  const btnBack10 = $("btnBack10");
  const btnFwd10 = $("btnFwd10");
  const btnPrevTrack = $("btnPrevTrack");
  const btnNextTrack = $("btnNextTrack");
  const btnFs = $("btnFs");

  let currentTrack = 0;

  function fmtTime(sec){
    if (!isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function setPlayIcon(){
    if (!btnPlay || !audio) return;
    btnPlay.textContent = audio.paused ? "▶" : "⏸";
  }

  function loadTrack(i, autoplay=false){
    if (!audio) return;
    currentTrack = clamp(i, 0, tracks.length - 1);

    const tr = tracks[currentTrack];
    if (trackTitle) trackTitle.textContent = tr.title;

    // reset UI
    if (seek) seek.value = "0";
    if (tCur) tCur.textContent = "0:00";
    if (tDur) tDur.textContent = "-0:00";

    audio.src = tr.src;

    // Nota iOS: play() deve essere in risposta a un gesto utente.
    if (autoplay){
      audio.play().catch(() => {});
    }
    setPlayIcon();
  }

  function togglePlay(){
    if (!audio) return;
    if (audio.paused){
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
    setPlayIcon();
  }

  function jump(delta){
    if (!audio || !isFinite(audio.currentTime)) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || Infinity, audio.currentTime + delta));
  }

  btnPlay?.addEventListener("click", togglePlay);
  btnBack10?.addEventListener("click", () => jump(-10));
  btnFwd10?.addEventListener("click", () => jump(10));

  btnPrevTrack?.addEventListener("click", () => {
    if (!tracks.length) return;
    loadTrack((currentTrack - 1 + tracks.length) % tracks.length, true);
  });
  btnNextTrack?.addEventListener("click", () => {
    if (!tracks.length) return;
    loadTrack((currentTrack + 1) % tracks.length, true);
  });

  vol?.addEventListener("input", () => {
    if (!audio) return;
    audio.volume = Number(vol.value);
  });

  seek?.addEventListener("input", () => {
    if (!audio) return;
    const p = Number(seek.value) / 100;
    if (isFinite(audio.duration)) audio.currentTime = p * audio.duration;
  });

  audio?.addEventListener("timeupdate", () => {
    if (!audio) return;
    if (seek && isFinite(audio.duration) && audio.duration > 0){
      seek.value = String((audio.currentTime / audio.duration) * 100);
    }
    if (tCur) tCur.textContent = fmtTime(audio.currentTime);
    if (tDur && isFinite(audio.duration)){
      tDur.textContent = `-${fmtTime(Math.max(0, audio.duration - audio.currentTime))}`;
    }
  });

  audio?.addEventListener("loadedmetadata", () => {
    if (!audio) return;
    if (tDur && isFinite(audio.duration)) tDur.textContent = `-${fmtTime(audio.duration)}`;
  });

  audio?.addEventListener("play", setPlayIcon);
  audio?.addEventListener("pause", setPlayIcon);
  audio?.addEventListener("ended", () => {
    // passa al brano successivo; quando finisce l’ultimo ricomincia dal primo
    if (!tracks.length) return;
    const next = (currentTrack + 1) % tracks.length;
    loadTrack(next, true);
  });

  // fullscreen best-effort
  btnFs?.addEventListener("click", async () => {
    const root = $("galleryRoot") || document.documentElement;
    try{
      if (!document.fullscreenElement){
        await root.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    }catch(e){}
  });

  // Init
  // Player: carica il primo brano (senza autoplay)
  if (audio){
    audio.preload = "auto";
    audio.volume = Number(vol?.value ?? 0.8);
  }
  loadTrack(0, false);

  // Foto: render iniziale e poi sonda la coda per capire quante immagini esistono
  renderAll();
  probeTail();
})();
