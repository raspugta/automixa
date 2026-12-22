/* Automixa site: page logic. The 3D desk lives in stage.js; this file tells it where the reader is. */
import { createStage } from "./stage.js";
// ---- edit me ---------------------------------------------------------
const CONFIG = {
  whatsapp: "", // full number with country code, digits only, e.g. "919876543210"
  instagram: "automixa",
};
// ----------------------------------------------------------------------
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none), (pointer: coarse)").matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  document.documentElement.classList.add("js"); if (hasGsap) document.documentElement.classList.add("gs");
  $("#yr").textContent = new Date().getFullYear();
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  /* ---------------- smooth scroll ---------------- */
  let lenis = null, velocity = 0;
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);
  if (window.Lenis && !reduced) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", (e) => { velocity = e.velocity; if (hasGsap) ScrollTrigger.update(); });
    if (hasGsap) { gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
    else { const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
    lenis.stop();
  }
  // anchor links through lenis
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href"); const el = id === "#top" ? document.body : $(id);
    if (!el) return; e.preventDefault(); closeMenu();
    lenis ? lenis.scrollTo(el, { offset: 0, duration: 2 }) : el.scrollIntoView({ behavior: "smooth" });
  }));

  /* ---------------- menu ---------------- */
  const menuBtn = $(".menu-btn"), menu = $(".menu");
  function closeMenu() { menu.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); menu.setAttribute("aria-hidden", "true"); }
  menuBtn.addEventListener("click", () => {
    const open = !menu.classList.contains("open");
    menu.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open)); menu.setAttribute("aria-hidden", String(!open));
  });

  /* ---------------- 3D stage: section positions become camera keys ---------------- */
  let stage = null, keys = [], M = {};
  const work = $(".work"), track = $(".work-track"), proc = $(".process"), steps = $$(".steps li"), meterI = $(".meter i"), meterV = $(".meter-val"), plans = $$(".plan");
  let dist = 0, hoverPlan = null, shown = -1;
  function measure() {
    const vh = innerHeight, y = scrollY, box = (el) => { const r = el.getBoundingClientRect(); return { t: r.top + y, h: r.height }; };
    dist = Math.max(0, track.scrollWidth - innerWidth); work.style.height = dist + vh * 1.15 + "px";
    keys = $$("[data-shot]").map((el) => { const { t, h } = box(el); return { shot: el.dataset.shot, a: t - vh * 0.12, b: Math.max(t - vh * 0.12, t + h - vh * 0.88), t, h }; });
    keys[0].a = 0; keys[0].b = vh * 0.08; for (const k of keys) M[k.shot] = k;
    if (stage) stage.state.keys = keys;
  }
  function drive() {
    const vh = innerHeight, y = scrollY, into = (k, lead = 0.5, tail = 0.5) => clamp((y - (k.t - vh * lead)) / Math.max(1, k.h - vh * (1 - lead) * 0 - vh * tail));
    if (!M.hero) return;
    // process
    const p = clamp((y - M.process.t) / (M.process.h - vh)), i = Math.min(4, Math.floor(p * 5)), near = y > M.process.t - vh * 0.35 && y < M.process.t + M.process.h - vh * 0.5;
    const idx = near ? i : -1;
    if (idx !== shown) { shown = idx; steps.forEach((li, k) => { const on = k === idx; if (hasGsap && !reduced) gsap.to(li, { autoAlpha: on ? 1 : 0, y: on ? 0 : k < idx ? -70 : 70, duration: on ? 0.6 : 0.25, ease: on ? "expo.out" : "power2.in", overwrite: true }); else { li.style.visibility = on ? "visible" : "hidden"; li.style.opacity = +on; } }); }
    meterI.style.transform = `scaleX(${p})`; meterV.textContent = Math.round(p * 100) + "%";
    // work
    const w = clamp((y - M.work.t) / Math.max(1, dist)); track.style.transform = `translate3d(${-w * dist}px,0,0)`;
    // pricing: the volume knob follows the plan being read
    let live = hoverPlan; if (!live) { let best = 1e9; for (const el of plans) { const r = el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh * 0.6); if (innerWidth <= 860 ? d < best : el.classList.contains("pick")) { best = d; live = el; } } }
    plans.forEach((el) => el.classList.toggle("live", el === live));
    if (!stage) return; const s = stage.state; s.y = y;
    s.dock = clamp((y - vh * 0.12) / (vh * 0.95)) * (1 - clamp((y - (M.contact.t - vh * 0.95)) / (vh * 0.8))); s.final = clamp((y - (M.contact.t - vh * 1.1)) / (vh * 0.3));
    s.leads = into(M.ads, 0.55, 0.75); s.cables = into(M.whatsapp, 0.45, 0.8); s.site = into(M.web, 0.5, 0.9); s.process = p; s.work = clamp((y - (M.work.t - vh * 0.6)) / (vh * 0.3)) * (1 - clamp((y - M.work.t - vh * 0.15) / (vh * 0.45))); s.volume = y > M.pricing.t - vh * 0.7 ? +live.dataset.vol : 5; s.spots = into(M.spots, 0.35, 0.75);
  }
  plans.forEach((el) => { el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hoverPlan = el; drive(); } }); el.addEventListener("pointerleave", () => { hoverPlan = null; drive(); }); el.addEventListener("focusin", () => { hoverPlan = el; drive(); }); el.addEventListener("focusout", () => { hoverPlan = null; drive(); }); });
  measure(); drive();
  addEventListener("scroll", drive, { passive: true });
  let lastW = innerWidth; const remeasure = () => { measure(); drive(); if (hasGsap) ScrollTrigger.refresh(); };
  addEventListener("resize", () => { if (touch && innerWidth === lastW) return; lastW = innerWidth; remeasure(); });
  document.fonts?.ready.then(remeasure); addEventListener("load", remeasure);

  /* ---------------- preloader: the crossfader tracks the real download ---------------- */
  const count = { v: 0 }, knob = $("#loader .lk"); let target = 0, ready = false, introDone = false;
  const showCount = () => { $("#count") && ($("#count").textContent = Math.round(count.v)); knob.setAttribute("cx", 160 + count.v * 1.58); };
  function intro() {
    if (introDone) return; introDone = true; document.body.classList.remove("is-loading"); if (lenis) lenis.start(); $("#stage").classList.add("on");
    const kill = () => $("#loader")?.remove();
    if (!hasGsap || reduced) return kill();
    gsap.timeline().to("#loader", { yPercent: -100, duration: 0.9, ease: "expo.inOut", onComplete: kill })
      .from(".hero-title .line > span", { yPercent: 110, duration: 1.1, stagger: 0.09, ease: "expo.out" }, "-=0.35")
      .from(".hero-foot > *", { opacity: 0, y: 20, duration: 0.8, stagger: 0.08 }, "-=0.7").from(".nav", { y: -30, opacity: 0, duration: 0.8 }, "-=0.8");
    setTimeout(kill, 2500);
  }
  const tickLoad = () => { if (introDone) return; count.v += (target - count.v) * 0.14; if (ready && target - count.v < 0.6) { count.v = 100; showCount(); return intro(); } showCount(); requestAnimationFrame(tickLoad); }; tickLoad();
  const noGL = () => { document.documentElement.classList.add("no-gl"); target = 100; ready = true; };
  createStage($("#stage"), { onProgress: (p) => (target = Math.max(target, p * 92)), reduced, coarse: touch, haze: $$("#haze i") })
    .then((s) => { stage = s; window.__stage = s; s.state.keys = keys; drive(); target = 100; ready = true; })
    .catch((e) => { console.warn("3D stage unavailable, using the flat version.", e); noGL(); });
  // slow connection or background tab: never hold the page hostage, the desk fades in when it arrives
  setTimeout(intro, 9000);

  /* ---------------- contour lines (marching squares over animated noise) ---------------- */
  const perm = new Uint8Array(512); { const p = [...Array(256).keys()]; let s = 7; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
  const fade = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
  const h3 = (x, y, z) => perm[(perm[(perm[x & 255] + y) & 255] + z) & 255] / 255;
  function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
    const a = lerp(lerp(h3(X, Y, Z), h3(X + 1, Y, Z), u), lerp(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v);
    const b = lerp(lerp(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), lerp(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v);
    return lerp(a, b, w);
  }
  function contours(canvas) {
    const ctx = canvas.getContext("2d"), light = canvas.classList.contains("light");
    let W, H, cols, rows, cell = 18, field, visible = false, last = 0, t = Math.random() * 10;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const resize = () => {
      W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); cols = Math.ceil(W / cell) + 1; rows = Math.ceil(H / cell) + 1; field = new Float32Array(cols * rows);
    };
    const draw = () => {
      const s = 0.0042;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = i * cell * s, y = j * cell * s;
        field[j * cols + i] = noise(x, y, t) * 0.65 + noise(x * 2.1, y * 2.1, t * 1.3) * 0.35;
      }
      ctx.clearRect(0, 0, W, H); ctx.lineWidth = 1;
      for (let L = 1; L < 12; L++) {
        const lv = L / 12; ctx.beginPath();
        ctx.strokeStyle = L === 7 ? "rgba(255,74,28,.55)" : light ? "rgba(17,17,17,.16)" : "rgba(243,239,233,.13)";
        for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
          const a = field[j * cols + i], b = field[j * cols + i + 1], c = field[(j + 1) * cols + i + 1], d = field[(j + 1) * cols + i];
          const idx = (a > lv) | ((b > lv) << 1) | ((c > lv) << 2) | ((d > lv) << 3);
          if (idx === 0 || idx === 15) continue;
          const x = i * cell, y = j * cell;
          const T = [x + cell * (lv - a) / (b - a), y], R = [x + cell, y + cell * (lv - b) / (c - b)];
          const B = [x + cell * (lv - d) / (c - d), y + cell], Lp = [x, y + cell * (lv - a) / (d - a)];
          const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
          switch (idx) {
            case 1: case 14: seg(Lp, T); break; case 2: case 13: seg(T, R); break;
            case 3: case 12: seg(Lp, R); break; case 4: case 11: seg(R, B); break;
            case 5: seg(Lp, T); seg(R, B); break; case 6: case 9: seg(T, B); break;
            case 7: case 8: seg(Lp, B); break; case 10: seg(T, R); seg(Lp, B); break;
          }
        }
        ctx.stroke();
      }
    };
    const loop = (now) => {
      if (visible && now - last > 50) { t += reduced ? 0 : 0.004 + Math.min(Math.abs(velocity), 40) * 0.0006; draw(); last = now; }
      requestAnimationFrame(loop);
    };
    resize(); draw();
    new ResizeObserver(() => { resize(); draw(); }).observe(canvas);
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);
    requestAnimationFrame(loop);
  }
  $$("canvas.contours").forEach(contours);

  /* ---------------- marquees (scroll-velocity aware) ---------------- */
  const marquees = $$(".mq-track").map((tr, i) => {
    const span = tr.firstElementChild; for (let k = 0; k < 3; k++) tr.appendChild(span.cloneNode(true));
    return { tr, span, x: 0, dir: i % 2 ? 1 : -1, speed: 0.5 + (i % 3) * 0.15 };
  });
  const mqLoop = () => {
    const boost = Math.min(Math.abs(velocity), 60) * 0.25;
    for (const m of marquees) {
      const w = m.span.offsetWidth; if (!w) continue;
      m.x += (m.speed + boost) * m.dir * (reduced ? 0 : 1);
      if (m.x <= -w) m.x += w; if (m.x > 0) m.x -= w;
      m.tr.style.transform = `translate3d(${m.x}px,0,0)`;
    }
    requestAnimationFrame(mqLoop);
  };
  requestAnimationFrame(mqLoop);

  if (hasGsap) {
  /* ---------------- type ---------------- */
  gsap.to(".hero-copy", { opacity: 0, x: -80, ease: "none", scrollTrigger: { trigger: ".hero", start: "8% top", end: "50% top", scrub: true } });
  gsap.to(".hero-foot", { opacity: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "4% top", end: "28% top", scrub: true } });
  gsap.to(".behind", { opacity: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "20% top", end: "70% top", scrub: true } });
  $$(".split").forEach((el) => {
    const wrap = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return; if (/^\s+$/.test(part)) frag.append(part);
            else { const s = document.createElement("span"); s.className = "w"; s.textContent = part; frag.append(s); }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) wrap(n);
      });
    };
    wrap(el);
    gsap.to($$(".w", el), { opacity: 1, stagger: 0.08, ease: "none", scrollTrigger: { trigger: el, start: "top 62%", end: "bottom 52%", scrub: true } });
  });
  if (!reduced) $$(".svc-copy, .pricing .sec-head, .contact-grid, .spots .big").forEach((el) => gsap.from(el, { y: 90, opacity: 0, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 82%" } }));
  if (!reduced) gsap.from(".plan", { y: 120, opacity: 0, stagger: 0.1, duration: 1, ease: "expo.out", clearProps: "transform,opacity", scrollTrigger: { trigger: ".plans", start: "top 88%" } });

  /* ---------------- cursor + magnetic ---------------- */
  if (!touch) {
    const cur = $(".cursor"), dot = $(".cursor-dot"), ringEl = $(".cursor-ring"), label = $(".cursor-ring em");
    const dx = gsap.quickTo(dot, "x", { duration: 0.1 }), dy = gsap.quickTo(dot, "y", { duration: 0.1 });
    const rx2 = gsap.quickTo(ringEl, "x", { duration: 0.45, ease: "power3" }), ry2 = gsap.quickTo(ringEl, "y", { duration: 0.45, ease: "power3" });
    addEventListener("pointermove", (e) => { dx(e.clientX); dy(e.clientY); rx2(e.clientX); ry2(e.clientY); });
    $$(".card video").forEach((el) => {
      el.addEventListener("mouseenter", () => { label.textContent = "Reel"; cur.classList.add("big"); });
      el.addEventListener("mouseleave", () => cur.classList.remove("big"));
    });
    $$(".magnetic").forEach((m) => {
      const mx = gsap.quickTo(m, "x", { duration: 0.4, ease: "power3" }), my = gsap.quickTo(m, "y", { duration: 0.4, ease: "power3" });
      m.addEventListener("pointermove", (e) => { const r = m.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * 0.35); my((e.clientY - r.top - r.height / 2) * 0.35); });
      m.addEventListener("pointerleave", () => { mx(0); my(0); });
    });
  }

  }

  /* ---------------- background colour per section (live positions) ---------------- */
  const root = document.documentElement, bgSecs = $$("[data-bg]");
  let curSec = null, bgQueued = false;
  const pickBg = () => {
    bgQueued = false; const mid = innerHeight * 0.5;
    for (const sec of bgSecs) {
      const r = sec.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) {
        if (curSec !== sec) { curSec = sec; document.body.dataset.tone = sec.dataset.bg.toLowerCase() === "#ff4a1c" ? "red" : ""; document.body.style.backgroundColor = sec.dataset.bg; document.body.style.color = sec.dataset.ink; root.style.setProperty("--bg", sec.dataset.bg); root.style.setProperty("--fg", sec.dataset.ink); }
        break;
      }
    }
  };
  const queueBg = () => pickBg(); // 8 rect reads per scroll event: cheap, and never lags behind
  addEventListener("scroll", queueBg, { passive: true }); addEventListener("resize", queueBg); pickBg();

  /* ---------------- work videos: play only while visible ---------------- */
  const vio = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting }) => { if (isIntersecting && !reduced) v.play().catch(() => {}); else v.pause(); }), { threshold: 0.2 });
  $$(".card video").forEach((v) => { vio.observe(v); if (reduced) v.controls = true; });

  /* ---------------- contact ---------------- */
  if (!CONFIG.whatsapp) { $("#leadForm button").textContent = "Send on Instagram ↗"; $("#formNote").textContent = `Copies your message and opens a DM to @${CONFIG.instagram}.`; }
  $("#leadForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#f-name").value.trim(), biz = $("#f-biz").value.trim(), need = $("#f-need").value, note = $("#formNote");
    if (!name || !biz) { note.textContent = "Add your name and business so we know who's asking."; (name ? $("#f-biz") : $("#f-name")).focus(); return; }
    const msg = `GROW: Hi Automixa, I'm ${name} from ${biz}. I'm interested in: ${need}.`;
    if (CONFIG.whatsapp) { window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank", "noopener"); note.textContent = `Opening WhatsApp. If nothing happens, DM @${CONFIG.instagram} on Instagram.`; return; }
    let copied = false; try { await navigator.clipboard.writeText(msg); copied = true; } catch {}
    note.textContent = copied ? `Message copied. Paste it in a DM to @${CONFIG.instagram}.` : `DM this to @${CONFIG.instagram}: ${msg}`;
    window.open(`https://ig.me/m/${CONFIG.instagram}`, "_blank", "noopener");
  });
}
