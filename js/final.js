// Finale: slide + typing effect inside the heart
(function(){
  const slides = Array.from(document.querySelectorAll('.final-slide'));
  if (!slides.length) return;

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  function typeInto(el, text, speed=22){
    if (!el) return Promise.resolve();
    el.textContent = '';
    return new Promise((resolve) => {
      let i = 0;
      const tick = () => {
        i += 1;
        // Basic markdown-ish bold support for the final emphasis
        // We keep it simple: render **...** as <strong>...</strong>
        const raw = text.slice(0, i);
        const html = raw
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/\n/g, '<br>');
        el.innerHTML = html;

        if (i >= text.length) return resolve();
        const ch = text[i - 1];
        const extra = (ch === '\n') ? 220 : 0;
        setTimeout(tick, speed + extra);
      };
      tick();
    });
  }

  let idx = 0;
  let typingToken = 0;

  function setSlide(i){
    idx = Math.max(0, Math.min(slides.length - 1, i));

    slides.forEach((s, k) => {
      const active = (k === idx);
      s.hidden = !active;
      s.classList.toggle('is-active', active);
    });

    // typing
    const slide = slides[idx];
    const typeEl = slide.querySelector('.type');
    const text = typeEl?.getAttribute('data-text') || '';
    const normalizedText = text.replace(/\\r/g,'').replace(/\\n/g,'\n');

    typingToken += 1;
    const myToken = typingToken;

    // ensure top
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // slight delay to feel like a slide transition
    sleep(120).then(async () => {
      if (myToken !== typingToken) return;
      // Clear then type
      await typeInto(typeEl, normalizedText, 21);
      if (myToken !== typingToken) return;
      // auto-scroll text to bottom if it overflows
      try{ typeEl?.scrollTo({ top: 0 }); }catch{}
    });

    // prev/next buttons
    const prevBtn = slide.querySelector('[data-prev]');
    const nextBtn = slide.querySelector('[data-next]');

    if (prevBtn){
      prevBtn.disabled = (idx === 0);
      prevBtn.onclick = () => setSlide(idx - 1);
    }
    if (nextBtn){
      const isLast = (idx === slides.length - 1);
      nextBtn.disabled = isLast;
      nextBtn.textContent = isLast ? 'Fine' : 'Continua ➜';
      nextBtn.onclick = () => { if (!isLast) setSlide(idx + 1); };
    }
  }

  // keyboard support (desktop)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') setSlide(idx - 1);
    if (e.key === 'ArrowRight') setSlide(idx + 1);
  });

  // Basic swipe support (mobile)
  let touchX = null;
  document.addEventListener('touchstart', (e) => {
    if (!e.touches || !e.touches.length) return;
    touchX = e.touches[0].clientX;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const endX = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0].clientX : null;
    if (endX === null) { touchX = null; return; }
    const dx = endX - touchX;
    touchX = null;
    if (Math.abs(dx) < 60) return;
    if (dx > 0) setSlide(idx - 1);
    else setSlide(idx + 1);
  }, { passive: true });

  setSlide(0);
})();


  function refitCurrent(){
    const textEl = document.getElementById("heartText");
    fitTextToBox(textEl, 12, 20);
  }
  window.addEventListener("resize", () => setTimeout(refitCurrent, 60), { passive:true });
  window.addEventListener("orientationchange", () => setTimeout(refitCurrent, 120), { passive:true });
