/* =========================================================
   Grupo Sekron — Hero "Ronda"
   Lanterna que segue o mouse dentro da câmera, relógio ao vivo,
   frase letra a letra, botões magnéticos e saída ao rolar.
   A entrada é chamada pelo main.js (window.SekronHero.intro).
   ========================================================= */
(() => {
  const hero = document.querySelector(".xhero");
  if (!hero) return;

  const $ = (s, c = hero) => c.querySelector(s);
  const $$ = (s, c = hero) => Array.from(c.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGsap = !!window.gsap;

  const cam = $("#xhCam");
  const camInner = $(".xh-cam-inner");

  /* ---------- Frase: quebra em letras (o leitor de tela lê o aria-label) ---------- */
  $$(".xh-split").forEach((el) => {
    const frag = document.createDocumentFragment();
    el.textContent.split(/(\s+)/).forEach((word) => {
      if (/^\s+$/.test(word)) { frag.append(" "); return; }
      const mask = document.createElement("span");
      mask.className = "xh-mask";
      [...word].forEach((ch) => {
        const c = document.createElement("span");
        c.className = "xh-c";
        c.textContent = ch;
        mask.append(c);
      });
      frag.append(mask);
    });
    el.replaceChildren(frag);
  });

  /* ---------- Relógio da câmera ---------- */
  const clock = $("#xhClock");
  const pad = (n) => String(n).padStart(2, "0");
  const tick = () => {
    const d = new Date();
    clock.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };
  tick(); setInterval(tick, 1000);

  /* ---------- Lanterna ---------- */
  // alvo e posição atual (em % da câmera); o "lerp" deixa o movimento macio
  const spot = { x: 50, y: 42, tx: 50, ty: 42, r: 150, tr: 150 };
  let pointerInCam = false, lastMove = 0;
  let camRect = cam.getBoundingClientRect();
  const refreshRect = () => { camRect = cam.getBoundingClientRect(); };
  addEventListener("resize", refreshRect);
  addEventListener("scroll", refreshRect, { passive: true });

  const baseR = () => Math.max(90, camRect.width * 0.34);

  if (finePointer && !reduce) {
    hero.addEventListener("pointermove", (e) => {
      lastMove = performance.now();
      const hx = (e.clientX / innerWidth) * 100, hy = ((e.clientY - hero.getBoundingClientRect().top) / hero.offsetHeight) * 100;
      hero.style.setProperty("--gx", hx + "%");
      hero.style.setProperty("--gy", hy + "%");

      const px = ((e.clientX - camRect.left) / camRect.width) * 100;
      const py = ((e.clientY - camRect.top) / camRect.height) * 100;
      pointerInCam = px > -8 && px < 108 && py > -8 && py < 108;
      // fora da câmera a lanterna "aponta" para o lado do mouse, presa à borda
      spot.tx = Math.min(96, Math.max(4, px));
      spot.ty = Math.min(96, Math.max(4, py));
      spot.tr = pointerInCam ? baseR() : baseR() * 0.7;
    });
    hero.addEventListener("pointerleave", () => { lastMove = 0; });
  }

  // Sem mouse (ou parado): a lanterna faz a ronda sozinha, num caminho em "8"
  const patrol = (t) => {
    const s = t / 1000;
    spot.tx = 50 + Math.sin(s * 0.55) * 30;
    spot.ty = 45 + Math.sin(s * 1.1) * 26;
    spot.tr = baseR() * (0.8 + Math.sin(s * 0.8) * 0.08);
  };

  let tiltX = 0, tiltY = 0, visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(hero);

  const frame = (t) => {
    requestAnimationFrame(frame);
    if (!visible) return;
    if (reduce) { spot.x = 50; spot.y = 40; spot.r = baseR(); }
    else {
      if (!finePointer || t - lastMove > 2600) patrol(t);
      spot.x += (spot.tx - spot.x) * 0.08;
      spot.y += (spot.ty - spot.y) * 0.08;
      spot.r += (spot.tr - spot.r) * 0.06;
    }
    camInner.style.setProperty("--mx", spot.x.toFixed(2) + "%");
    camInner.style.setProperty("--my", spot.y.toFixed(2) + "%");
    camInner.style.setProperty("--r", spot.r.toFixed(1) + "px");

    // leve inclinação 3D da câmera para o lado da lanterna
    if (!reduce && finePointer) {
      tiltX += (((spot.y - 50) / 50) * -5 - tiltX) * 0.06;
      tiltY += (((spot.x - 50) / 50) * 7 - tiltY) * 0.06;
      cam.style.setProperty("--tx", tiltX.toFixed(2) + "deg");
      cam.style.setProperty("--ty", tiltY.toFixed(2) + "deg");
    }
  };
  // as variáveis ficam no .xh-cam-inner (img e mira herdam), a inclinação no .xh-cam
  cam.style.transform = "rotateX(var(--tx, 0deg)) rotateY(var(--ty, 0deg))";
  requestAnimationFrame(frame);

  /* ---------- Botões magnéticos ---------- */
  if (finePointer && !reduce && hasGsap) {
    $$("[data-magnet]").forEach((btn) => {
      const xTo = gsap.quickTo(btn, "x", { duration: 0.6, ease: "power3.out" });
      const yTo = gsap.quickTo(btn, "y", { duration: 0.6, ease: "power3.out" });
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * 0.28);
        yTo((e.clientY - r.top - r.height / 2) * 0.4);
      });
      btn.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
    });
  }

  /* ---------- Contador ---------- */
  const count = (el) => {
    const end = +el.dataset.count;
    if (!hasGsap || reduce) { el.textContent = end.toLocaleString("pt-BR"); return; }
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: 2.2, ease: "expo.out", onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString("pt-BR"); } });
  };

  /* ---------- Entrada (chamada pelo main.js depois do preloader) ---------- */
  const intro = () => {
    const chars = $$(".xh-c");
    const items = $$("[data-xh]");
    if (!hasGsap) { [...chars, ...items].forEach((el) => (el.style.visibility = "visible")); return; }

    const corners = $$(".xh-corner");
    const huds = $$(".xh-hud");
    gsap.set([...chars, ...items], { visibility: "visible" });

    if (reduce) {
      $$("[data-count]").forEach(count);
      return;
    }

    gsap.set(chars, { yPercent: 115, rotate: 6 });
    gsap.set(cam, { clipPath: "inset(50% 50% 50% 50%)" });
    gsap.set($$(".xh-img"), { scale: 1.35 });
    gsap.set(corners, { opacity: 0, scale: 0.4 });
    gsap.set(huds, { opacity: 0 });
    gsap.set($$(".xh-bottom > *, .xh-side"), { opacity: 0, y: 24 });

    gsap.timeline({ defaults: { ease: "expo.out" }, onComplete: refreshRect })
      .to(cam, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.5, ease: "expo.inOut" }, 0)
      .to($$(".xh-img"), { scale: 1, duration: 2.2 }, 0.3)
      .to(corners, { opacity: 1, scale: 1, duration: 1, stagger: 0.06 }, 0.9)
      .to(huds, { opacity: 1, duration: 0.25, stagger: 0.12, ease: "steps(3)" }, 1.1)
      .to(chars, { yPercent: 0, rotate: 0, duration: 1.3, stagger: 0.028 }, 0.35)
      .to($$(".xh-bottom > *, .xh-side"), { opacity: 1, y: 0, duration: 1.1, stagger: 0.08 }, 1)
      .add(() => $$("[data-count]").forEach(count), 1.2)
      .add(() => gsap.set(cam, { clearProps: "clipPath" }));
  };

  /* ---------- Saída ao rolar: frase abre para os lados, câmera aproxima ---------- */
  if (hasGsap && window.ScrollTrigger && !reduce) {
    const st = { trigger: hero, start: "top top", end: "bottom top", scrub: 0.6 };
    gsap.to(".xh-row--1", { xPercent: -18, ease: "none", scrollTrigger: st });
    gsap.to(".xh-row--2", { xPercent: 18, ease: "none", scrollTrigger: st });
    gsap.to(".xh-stage", { yPercent: 18, scale: 1.08, ease: "none", scrollTrigger: st });
    gsap.to(".xh-bottom", { opacity: 0, y: -30, ease: "none", scrollTrigger: { ...st, end: "40% top" } });
  }

  window.SekronHero = { intro };
})();
