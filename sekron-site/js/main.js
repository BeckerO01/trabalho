/* =========================================================
   Grupo Sekron — Home
   ========================================================= */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGsap = !!window.gsap;
  if (hasGsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---------- Rolagem suave (Lenis), como no site de referência ---------- */
  let lenis = null;
  if (hasGsap && window.ScrollTrigger && window.Lenis && !reduceMotion) {
    lenis = new Lenis({ lerp: 0.1, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    if (document.documentElement.classList.contains("is-loading")) lenis.stop();
  }

  const fmt = (n) => Math.round(n).toLocaleString("pt-BR");

  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Depoimentos: duplica os cards para o loop infinito ---------- */
  const tTrack = $("#tTrack");
  if (tTrack) Array.from(tTrack.children).forEach((c) => {
    const clone = c.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    tTrack.appendChild(clone);
  });

  /* ---------- Rodapé: voltar ao topo ---------- */
  const toTop = $("#toTop");
  if (toTop) toTop.addEventListener("click", () => (lenis ? lenis.scrollTo(0) : window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" })));

  /* ---------- Rodapé: brilho dourado que sobe no fim da página ----------
     Adaptado do "Ruixen Gradient Footer" (React) para JS puro, com as cores da marca. */
  (() => {
    const band = $("#fGlow");
    if (!band) return;
    // Faixas nítidas (sem desfoque): um respiro entre as colunas e tons alternados
    const VBW = 1271, VBH = 599, BARS = 11, GAP = 7, PEAK = 0.98, VALLEY = 0.55;
    // chão (0) → topo (1): âmbar escuro → dourado → dourado claro → transparente
    const STOPS = [
      [0, "#1a0f00"], [0.16, "#6b4300"], [0.3, "#b07c00"], [0.44, "#fabe21"],
      [0.58, "#ffd35c"], [0.72, "#fff0c2"], [0.86, "#fabe2155"], [1, "#fabe2100"],
    ];
    // versão um tom abaixo, usada em colunas alternadas para as faixas se destacarem
    const STOPS_B = [
      [0, "#120a00"], [0.16, "#4a2e00"], [0.3, "#8f6400"], [0.44, "#d9a419"],
      [0.58, "#f2c240"], [0.72, "#ffe39a"], [0.86, "#fabe2140"], [1, "#fabe2100"],
    ];
    const grad = (id, stops) => `<linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
    const mid = (BARS - 1) / 2, colW = VBW / BARS;
    const bars = Array.from({ length: BARS }, (_, i) => {
      const t = mid === 0 ? 0 : Math.abs(i - mid) / mid;          // 0 no centro → 1 na borda
      const h = PEAK * VBH * (VALLEY + (1 - VALLEY) * (1 - Math.pow(t, 1.24)));
      return `<rect x="${i * colW + GAP / 2}" y="${VBH - h}" width="${colW - GAP}" height="${h}" fill="url(#${i % 2 ? "fGlowGradB" : "fGlowGrad"})"/>`;
    }).join("");
    band.innerHTML = `<svg viewBox="0 0 ${VBW} ${VBH}" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        ${grad("fGlowGrad", STOPS)}${grad("fGlowGradB", STOPS_B)}
      </defs>${bars}</svg>`;

    // Começa a subir quando falta menos que a altura do brilho para o fim da página; cheio no final.
    let ticking = false;
    const measure = () => {
      ticking = false;
      const h = band.offsetHeight || 1;
      const left = document.documentElement.scrollHeight - innerHeight - scrollY;
      const p = Math.max(0, Math.min(1, (h - left) / h));
      band.style.transform = `scaleY(${p})`;
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(measure); } };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    measure();
  })();

  /* ---------- Header ---------- */
  const header = $("#header");
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 30);
  onScroll(); addEventListener("scroll", onScroll, { passive: true });

  const toggle = $("#menuToggle");
  toggle.addEventListener("click", () => {
    const open = document.body.classList.toggle("menu-open");
    toggle.setAttribute("aria-expanded", open);
  });
  $$("#nav a").forEach((a) => a.addEventListener("click", () => document.body.classList.remove("menu-open")));

  /* ---------- Service cards: luz seguindo o mouse ---------- */
  $$(".service-card").forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", `${e.clientX - r.left}px`);
      c.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });

  /* ---------- Serviços: carrossel automático em loop, com seta ---------- */
  (() => {
    const viewport = $("#hsViewport"), track = $("#hsTrack"), bar = $("#hsBar");
    if (!viewport || !track) return;
    const DELAY = 4500;
    let busy = false, timer = null, paused = false, visible = false;

    const slideW = () => track.firstElementChild.getBoundingClientRect().width;

    function restartTimer() {
      clearTimeout(timer);
      if (bar) { bar.style.animation = "none"; void bar.offsetWidth; }
      if (reduceMotion || paused || !visible || document.hidden) return;
      if (bar) bar.style.animation = `hsTimer ${DELAY}ms linear forwards`;
      timer = setTimeout(next, DELAY);
    }

    function next() {
      if (busy) return;
      busy = true;
      track.style.transition = reduceMotion ? "none" : "";
      track.style.transform = `translateX(${-slideW()}px)`;
      const done = () => {
        track.style.transition = "none";
        track.appendChild(track.firstElementChild);   // o primeiro vai para o fim: loop infinito
        track.style.transform = "translateX(0)";
        void track.offsetWidth;
        track.style.transition = "";
        busy = false;
        restartTimer();
      };
      reduceMotion ? done() : track.addEventListener("transitionend", done, { once: true });
    }

    function prev() {
      if (busy) return;
      busy = true;
      track.style.transition = "none";
      track.prepend(track.lastElementChild);
      track.style.transform = `translateX(${-slideW()}px)`;
      void track.offsetWidth;
      track.style.transition = reduceMotion ? "none" : "";
      track.style.transform = "translateX(0)";
      const done = () => { busy = false; restartTimer(); };
      reduceMotion ? done() : track.addEventListener("transitionend", done, { once: true });
    }

    $("#hsNext").addEventListener("click", next);
    $$("[data-hs-next]").forEach((b) => b.addEventListener("click", next));

    // Pausa com o mouse em cima, fora da tela ou com a aba escondida
    viewport.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { paused = true; restartTimer(); } });
    viewport.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { paused = false; restartTimer(); } });
    document.addEventListener("visibilitychange", restartTimer);
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; restartTimer(); }, { threshold: 0.3 }).observe(viewport);

    // Quando a seção se aproxima, carrega todas as fotos (as de "fora da tela" no lado não piscam ao entrar)
    const preload = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      $$("img", track).forEach((img) => (img.loading = "eager"));
      preload.disconnect();
    }, { rootMargin: "800px 0px" });
    preload.observe(viewport);

    // Arrastar no celular
    let startX = null;
    viewport.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
    viewport.addEventListener("touchend", (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
    });
  })();

  /* ---------- Contato: formulário com abas; envia a mensagem pronta pelo WhatsApp ---------- */
  const ctForm = $("#ctForm");
  if (ctForm) {
    const WA = "554198750995";
    const SUBJECTS = {
      orcamento: { label: "Pedido de orçamento", intro: "Conte o que você precisa e um especialista Sekron monta a proposta para você." },
      vagas: { label: "Trabalhe conosco", intro: "Conte um pouco sobre você e a vaga que procura. Depois de enviar, anexe o seu currículo na conversa do WhatsApp." },
      outros: { label: "Outros assuntos", intro: "Administrativo, imprensa ou ouvidoria: deixe a sua mensagem que a gente responde." },
    };
    let subject = "orcamento";
    const tabs = $$(".ct-tab", ctForm);
    const setSubject = (s) => {
      subject = SUBJECTS[s] ? s : "orcamento";
      tabs.forEach((t) => { const on = t.dataset.subject === subject; t.classList.toggle("is-active", on); t.setAttribute("aria-selected", on); });
      $$("[data-only]", ctForm).forEach((f) => { f.hidden = f.dataset.only !== subject; });
      $("#ctIntro").textContent = SUBJECTS[subject].intro;
    };
    tabs.forEach((t) => t.addEventListener("click", () => setSubject(t.dataset.subject)));
    // links do site: contato.html#vagas e contato.html#outros abrem a aba certa
    const hash = (window.__sekronHash || "").replace("#", "");
    if (SUBJECTS[hash]) setSubject(hash);

    // máscara simples de celular: (41) 99999-9999
    const cel = ctForm.elements.celular;
    cel.addEventListener("input", () => {
      const d = cel.value.replace(/\D/g, "").slice(0, 11);
      cel.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
    });

    ctForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = ctForm.elements;
      const required = [f.nome, f.celular, f.mensagem];
      let ok = true;
      required.forEach((el) => {
        const bad = !el.value.trim() || (el === f.celular && el.value.replace(/\D/g, "").length < 10);
        el.closest(".ct-field").classList.toggle("is-invalid", bad);
        if (bad) ok = false;
      });
      $("#ctError").hidden = ok;
      if (!ok) { required.find((el) => el.closest(".ct-field").classList.contains("is-invalid")).focus(); return; }

      const lines = [`Olá! Vim pelo site da Sekron.`, `*Assunto:* ${SUBJECTS[subject].label}`, `*Nome:* ${f.nome.value.trim()}`, `*Celular:* ${f.celular.value.trim()}`];
      if (f.email.value.trim()) lines.push(`*E-mail:* ${f.email.value.trim()}`);
      if (subject === "orcamento" && f.empresa.value.trim()) lines.push(`*Empresa/condomínio:* ${f.empresa.value.trim()}`);
      if (subject === "orcamento" && f.cnpj.value.trim()) lines.push(`*CNPJ:* ${f.cnpj.value.trim()}`);
      if (subject === "vagas" && f.vaga.value.trim()) lines.push(`*Vaga de interesse:* ${f.vaga.value.trim()}`);
      lines.push("", f.mensagem.value.trim());
      window.open(`https://wa.me/${WA}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
      $("#ctNote").hidden = true;
      $("#ctDone").hidden = false;
    });
    ctForm.addEventListener("input", (e) => { const fld = e.target.closest(".ct-field"); if (fld) fld.classList.remove("is-invalid"); });
  }

  /* ---------- Counters ---------- */
  function runCounter(el, delay = 0) {
    if (el.dataset.done) return;
    el.dataset.done = "1";
    const end = +el.dataset.count;
    if (!hasGsap || reduceMotion) { el.textContent = fmt(end); return; }
    const o = { v: 0 };
    el.textContent = "0";
    gsap.to(o, { v: end, duration: 2, delay, ease: "expo.out", onUpdate: () => (el.textContent = fmt(o.v)) });
  }

  /* ---------- Sem GSAP ou movimento reduzido: mostra tudo direto ---------- */
  const preloader = $("#preloader");
  function revealAllStatic() {
    clearTimeout(window.__sekronFailsafe);
    document.documentElement.classList.remove("js");
    window.__sekronUnlock();
    if (preloader) preloader.remove();
    $$("[data-count]").forEach((el) => (el.textContent = fmt(+el.dataset.count)));
    $$(".steps li").forEach((li) => li.classList.add("is-in"));
  }
  if (!hasGsap || reduceMotion) {
    if (document.readyState === "complete") revealAllStatic();
    else addEventListener("load", revealAllStatic);
    return;
  }

  /* =========================================================
     PRELOADER — uma animação de carregamento + uma transição
     ========================================================= */
  clearTimeout(window.__sekronFailsafe);
  window.__sekronFailsafe = setTimeout(revealAllStatic, 10000);

  const loaded = new Promise((res) => {
    if (document.readyState === "complete") res();
    else addEventListener("load", res, { once: true });
    setTimeout(res, 4000); // nunca segura o visitante mais que isso
  });

  const finishPreloader = () => {
    clearTimeout(window.__sekronFailsafe);
    window.__sekronUnlock();
    if (preloader) preloader.remove();
    if (lenis) { lenis.start(); lenis.scrollTo(0, { immediate: true }); }
    ScrollTrigger.refresh();
  };

  const runPreloader = () => defaultPreloader();

  // Sem preloader: o site já está pronto, entra direto com a abertura do hero
  const skipPreloader = () => {
    finishPreloader();
    heroIntro();
  };

  const returning = document.documentElement.classList.contains("returning");
  try { localStorage.setItem("sekron_visitou", "1"); } catch (e) {}

  if (!preloader) {
    skipPreloader();                                 // páginas internas (Quem Somos etc.): sem preloader
  } else if (!returning || document.documentElement.hasAttribute("data-loader-forced")) {
    preloader.style.opacity = "1";                   // ?loader= força o preloader visível mesmo para quem já visitou
    runPreloader();                                  // 1ª visita (ou teste com ?loader=): preloader completo
  } else if (document.readyState === "complete") {
    skipPreloader();                                 // já visitou e o site já carregou
  } else {
    // Já visitou: espera um instante. Se carregar rápido, pula; se demorar, mostra o preloader.
    let shown = false;
    const slow = setTimeout(() => {
      shown = true;
      gsap.to(preloader, { opacity: 1, duration: 0.3 });
      runPreloader();
    }, 500);
    addEventListener("load", () => { if (!shown) { clearTimeout(slow); skipPreloader(); } }, { once: true });
  }

  /* ---------- Preloader: logo + barra, cortina preta e dourada ---------- */
  function defaultPreloader() {
    // 1) Carregamento: logo aparece e a barra enche
    const load = gsap.timeline();
    load
      .to("#plLogo", { opacity: 1, scale: 1, duration: 0.8, ease: "power3.out" }, 0)
      .to(".pl-bar", { opacity: 1, duration: 0.4 }, 0.2)
      .to("#plBar", { scaleX: 0.85, duration: 1.3, ease: "power2.inOut" }, 0.3);

    Promise.all([loaded, new Promise((r) => load.eventCallback("onComplete", r))]).then(() => {
      // 2) Transição: barra completa, conteúdo sai e a cortina sobe (preta, depois dourada)
      gsap.timeline({ onComplete: finishPreloader })
        .to("#plBar", { scaleX: 1, duration: 0.35, ease: "power2.out" })
        .to("#plInner", { opacity: 0, y: -24, duration: 0.5, ease: "power2.in" }, "+=0.1")
        .to(".pl-layer--dark", { yPercent: -100, duration: 1, ease: "expo.inOut" }, "-=0.1")
        .to(".pl-layer--gold", { yPercent: -100, duration: 1, ease: "expo.inOut" }, "<0.12")
        .add(heroIntro, "-=0.55");
    });
  }


  /* =========================================================
     HERO INTRO
     ========================================================= */
  function heroIntro() {
    const words = $$(".hero-title .w");
    const items = $$("[data-hero]");
    // listas (e não seletores): páginas sem foto no topo, como Contato, não geram avisos
    const media = $$("#heroMedia"), mediaImg = $$("#heroMedia > img"), card = $$("#heroCard");
    gsap.set(header, { visibility: "visible" });
    gsap.set(words, { visibility: "visible", yPercent: 110 });
    gsap.set(items, { visibility: "visible", y: 24, opacity: 0 });
    gsap.set(media, { visibility: "visible", clipPath: "inset(0 0 0 100%)" });
    gsap.set(mediaImg, { scale: 1.15 });
    gsap.set(card, { opacity: 0, y: 20 });

    gsap.timeline({ defaults: { ease: "expo.out" } })
      .from(header, { y: -20, opacity: 0, duration: 1 }, 0)
      .to(media, { clipPath: "inset(0 0 0 0%)", duration: 1.4, ease: "expo.inOut" }, 0)
      .to(mediaImg, { scale: 1, duration: 2 }, 0.2)
      .to(words, { yPercent: 0, duration: 1.2, stagger: 0.1 }, 0.25)
      .to(items, { y: 0, opacity: 1, duration: 1, stagger: 0.1 }, 0.5)
      .to(card, { opacity: 1, y: 0, duration: 1 }, 1.1)
      .add(() => $$(".hero [data-count]").forEach((el) => runCounter(el)), 1.1)
      .add(() => gsap.set(media, { clearProps: "clipPath" }));
  }

  /* =========================================================
     SCROLL — entradas discretas; zoom só nas fotos e nos cards de serviço
     ========================================================= */
  const CLEAR = "transform,translate,rotate,scale"; // devolve o hover para o CSS depois da entrada

  // Padrão: sobe e aparece, sem exagero
  const reveals = $$("[data-reveal]");
  gsap.set(reveals, { opacity: 0, y: 32 });
  ScrollTrigger.batch(reveals, {
    start: "top 88%",
    once: true,
    onEnter: (batch) => {
      gsap.to(batch, { opacity: 1, y: 0, duration: 1, stagger: 0.08, ease: "power3.out", clearProps: CLEAR });
      batch.forEach((el) => {
        if (el.matches(".steps li")) setTimeout(() => el.classList.add("is-in"), 250);
        $$("[data-count]", el).forEach((c) => runCounter(c, 0.2));
      });
    },
  });

  // Quem Somos: cartões de missão/visão/valores se empilham; a palavra grande sobe da máscara
  const stackCards = $$(".stack-card");
  stackCards.forEach((card, i) => {
    const word = $(".sc-word span", card);
    if (word) gsap.fromTo(word, { yPercent: 105 }, { yPercent: 0, duration: 1.2, ease: "expo.out",
      scrollTrigger: { trigger: card, start: "top 75%", once: true } });
    const next = stackCards[i + 1];
    if (!next) return;
    const nextTop = parseFloat(getComputedStyle(next).top) || 0;
    gsap.to(card, { scale: 0.92, "--dim": 1, ease: "none",
      scrollTrigger: { trigger: next, start: "top bottom", end: () => `top ${nextTop}px`, scrub: true, invalidateOnRefresh: true } });
  });

  // Serviços: cartões em 3D. Cada um vem até a tela, para, vira sozinho (frente → verso) e dá lugar ao próximo.
  // A rolagem "encaixa" em cada parada (frente e verso) e há setas para quem prefere clicar.
  const d3 = $("#d3");
  if (d3) {
    const cards = $$(".d3-card", d3);
    const inners = cards.map((c) => $(".d3-inner", c));
    const n = cards.length;
    const intro = $(".d3-intro", d3), countEl = $("#d3Count"), nameEl = $("#d3Name"), bar = $("#d3Bar");
    const D = 1400;                         // distância em profundidade entre cartões
    const P0 = -1, P1 = n - 1 + 0.3;         // p = -1: só o título; p = i: cartão i em foco
    const toProg = (p) => (p - P0) / (P1 - P0);
    const stops = [0];                       // paradas: título, e frente/verso de cada cartão
    for (let i = 0; i < n; i++) stops.push(toProg(i - 0.25), toProg(i + 0.25));
    const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const clamp01 = (x) => Math.max(0, Math.min(1, x));
    let active = -1;
    const prevBtn = $('.d3-btn[data-dir="-1"]', d3), nextBtn = $('.d3-btn[data-dir="1"]', d3);
    d3.classList.add("is-3d");
    // garante que o palco nunca fique "rolado por dentro" (navegadores sem overflow: clip)
    const stage = $(".d3-stage", d3);
    stage.addEventListener("scroll", () => { if (stage.scrollTop || stage.scrollLeft) { stage.scrollTop = 0; stage.scrollLeft = 0; } });

    const render = (prog) => {
      const p = P0 + prog * (P1 - P0);
      const spread = innerWidth < 760 ? innerWidth * 0.04 : Math.min(innerWidth * 0.19, 310);
      cards.forEach((card, i) => {
        const side = i % 2 ? 1 : -1;
        const t = p - i;
        let z, o;
        if (t < -0.35) { z = ((t + 0.35) / 0.65) * D; o = 1 + z / (D * 2.6); }       // chegando
        else if (t <= 0.35) { z = 0; o = 1; }                                        // parado em foco
        else { z = ((t - 0.35) / 0.65) * D * 0.7; o = 1 - (t - 0.35) / 0.35; }       // indo embora
        o = clamp01(o) * clamp01((p + 0.8) / 0.2);                                    // só depois do título
        o *= clamp01((t + 1.6) / 0.3);    // só o cartão em foco e o próximo aparecem (sem pedaços de cartões lá atrás)
        card.style.opacity = o;
        card.style.visibility = o < 0.01 ? "hidden" : "visible";
        card.style.transform = `translate(-50%, -50%) translate3d(${side * spread}px, ${side * -12}px, ${z}px) rotateY(${-side * 10}deg)`;
        inners[i].style.transform = `rotateY(${ease((t + 0.12) / 0.24) * 180}deg)`;  // vira no meio da parada
        card.style.pointerEvents = Math.abs(t) < 0.35 ? "auto" : "none";
      });
      const io = clamp01((-p - 0.75) / 0.25);
      intro.style.opacity = io;
      intro.style.visibility = io < 0.01 ? "hidden" : "visible";
      intro.style.transform = `translateZ(${Math.min(500, Math.max(0, p + 1) * 600)}px)`;
      const a = Math.max(0, Math.min(n - 1, Math.round(p)));
      if (a !== active) {
        active = a;
        countEl.textContent = `${String(a + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
        nameEl.textContent = cards[a].dataset.name;
      }
      bar.style.transform = `scaleX(${prog})`;
      prevBtn.disabled = prog < 0.01;
      nextBtn.disabled = prog > stops[stops.length - 1] - 0.005;
    };

    const st = ScrollTrigger.create({
      trigger: d3, start: "top top", end: "bottom bottom",
      onUpdate: (self) => render(self.progress), onRefresh: (self) => render(self.progress),
      // encaixa na parada seguinte no sentido da rolagem, sem "pular" paradas por embalo
      snap: {
        snapTo: (v, self) => {
          const cur = self.progress;
          const here = stops.find((s) => Math.abs(s - cur) < 0.012);
          if (here !== undefined) return here;                       // já está numa parada: fica
          return self.direction > 0
            ? (stops.find((s) => s > cur) ?? stops[stops.length - 1])  // rolou para baixo: próxima parada
            : ([...stops].reverse().find((s) => s < cur) ?? 0);       // rolou para cima: parada anterior
        },
        inertia: false, duration: { min: 0.3, max: 0.8 }, delay: 0.12, ease: "power2.inOut",
      },
    });

    const goTo = (prog) => {
      const y = st.start + prog * (st.end - st.start);
      if (lenis) lenis.scrollTo(y, { duration: 1.1 }); else window.scrollTo({ top: y, behavior: "smooth" });
    };
    $$(".d3-btn", d3).forEach((btn) => btn.addEventListener("click", () => {
      const cur = st.progress, dir = +btn.dataset.dir;
      const target = dir > 0 ? stops.find((s) => s > cur + 0.004) : [...stops].reverse().find((s) => s < cur - 0.004);
      if (target !== undefined) goTo(target);
    }));
    render(0);
  }

  // Zoom: fotos entram "de perto" e abrem (zoom-out) conforme a rolagem
  $$("[data-zoom] img").forEach((img) => {
    gsap.fromTo(img, { scale: 1.2 }, { scale: 1, ease: "none",
      scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom 50%", scrub: true } });
  });

  // Foto do hero com leve parallax ao rolar (como antes)
  gsap.to("#heroMedia > img", { yPercent: 8, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
})();
