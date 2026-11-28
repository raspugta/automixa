/* Automixa site — motion & interaction */
(() => {
  // ---- edit me ---------------------------------------------------------
  const CONFIG = {
    whatsapp: "", // full number with country code, digits only, e.g. "919876543210"
  };
  // ----------------------------------------------------------------------

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none), (pointer: coarse)").matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  document.documentElement.classList.add("js");
  $("#yr").textContent = new Date().getFullYear();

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
    lenis ? lenis.scrollTo(el, { offset: 0, duration: 1.4 }) : el.scrollIntoView({ behavior: "smooth" });
  }));

  /* ---------------- menu ---------------- */
  const menuBtn = $(".menu-btn"), menu = $(".menu");
  function closeMenu() { menu.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); menu.setAttribute("aria-hidden", "true"); }
  menuBtn.addEventListener("click", () => {
    const open = !menu.classList.contains("open");
    menu.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open)); menu.setAttribute("aria-hidden", String(!open));
  });

  /* ---------------- preloader ---------------- */
  let introDone = false;
  function intro() {
    if (introDone) return; introDone = true;
    document.body.classList.remove("is-loading");
    if (lenis) lenis.start();
    if (!hasGsap) { $("#loader").remove(); return; }
    gsap.timeline()
      .to("#loader", { yPercent: -100, duration: 0.9, ease: "expo.inOut", onComplete: () => $("#loader") && $("#loader").remove() })
      .from(".hero-title .line > span", { yPercent: 110, duration: 1, stagger: 0.08, ease: "expo.out" }, "-=0.35")
      .from(".hero-foot > *", { opacity: 0, y: 20, duration: 0.8, stagger: 0.08 }, "-=0.7")
      .from(".nav", { y: -30, opacity: 0, duration: 0.8 }, "-=0.8");
  }
  if (hasGsap && !reduced) {
    const c = { v: 0 }, knob = $("#loader .lk");
    gsap.to(c, { v: 100, duration: 1.8, ease: "power2.inOut",
      onUpdate: () => { $("#count").textContent = Math.round(c.v); knob.setAttribute("cx", 160 + c.v * 1.58); },
      onComplete: intro });
  } else intro();
  // safety net: never leave the loader up (e.g. a background tab pauses animation frames)
  setTimeout(() => { const l = $("#loader"); if (l && document.body.classList.contains("is-loading")) { intro(); } else if (l) { setTimeout(() => $("#loader") && $("#loader").remove(), 1500); } }, 4000);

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

  /* ---------------- 3D fader-A ---------------- */
  const holder = $(".hero-3d");
  let heroProgress = 0;
  (function three() {
    if (!window.THREE) { holder.classList.add("no-gl"); return; }
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { holder.classList.add("no-gl"); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    holder.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 11);

    const pts = [[214, 96], [298, 96], [416, 416], [336, 416], [256, 190], [176, 416], [96, 416]];
    const shape = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? shape.lineTo : shape.moveTo).call(shape, (x - 256) / 100, -(y - 256) / 100));
    const depth = 0.55;
    const aGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 4 });
    aGeo.translate(0, 0, -depth / 2);
    const red = new THREE.MeshPhysicalMaterial({ color: 0xff4a1c, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.2 });
    const bone = new THREE.MeshPhysicalMaterial({ color: 0xf3efe9, roughness: 0.4, clearcoat: 0.6 });
    const ink = new THREE.MeshPhysicalMaterial({ color: 0x151515, roughness: 0.25, metalness: 0.4, clearcoat: 1 });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(aGeo, red));
    const barY = -(325 - 256) / 100;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 0.3), bone); bar.position.set(0, barY, 0); group.add(bar);
    const knob = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.5, 48), ink); cap.rotation.x = Math.PI / 2; knob.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.07, 16, 64), bone); ring.position.z = 0.25; knob.add(ring);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.06), red); line.position.z = 0.27; knob.add(line);
    knob.position.set(0.62, barY, 0.2); group.add(knob);
    scene.add(group);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x221111, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(4, 5, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(0xff8a5c, 2.2); rim.position.set(-6, 2, -4); scene.add(rim);
    const fill = new THREE.PointLight(0xffffff, 18, 20); fill.position.set(-3, -3, 5); scene.add(fill);

    let visible = true, mx = 0, my = 0, rx = 0, ry = 0;
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(holder);
    addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
    const size = () => {
      const w = holder.clientWidth, h = holder.clientHeight; renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const s = w < 760 ? 0.62 : 1; group.userData.base = s;
      group.position.x = w < 760 ? 0 : 1.6;
    };
    size(); new ResizeObserver(size).observe(holder);
    const clock = new THREE.Clock();
    const tick = () => {
      requestAnimationFrame(tick);
      if (!visible) return;
      const t = clock.getElapsedTime(), p = heroProgress;
      rx += ((my * 0.5) - rx) * 0.06; ry += ((mx * 0.9) - ry) * 0.06;
      group.rotation.x = rx + Math.sin(t * 0.6) * 0.05 + p * 0.6;
      group.rotation.y = ry + Math.sin(t * 0.4) * 0.15 + p * Math.PI * 1.2;
      group.position.y = Math.sin(t * 0.9) * 0.08 + p * 1.2;
      const s = (group.userData.base || 1) * (1 - p * 0.25); group.scale.setScalar(s);
      knob.position.x = Math.min(1.08, -0.9 + Math.sin(t * 0.8) * 0.2 + p * 1.9);
      renderer.render(scene, camera);
    };
    tick();
  })();

  if (!hasGsap) { $$(".split").forEach((el) => (el.style.opacity = 1)); return; }

  /* ---------------- hero scroll progress ---------------- */
  ScrollTrigger.create({ trigger: ".hero", start: "top top", end: "bottom top", scrub: true, onUpdate: (s) => (heroProgress = s.progress) });
  gsap.to(".hero-copy", { yPercent: -40, opacity: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "60% top", scrub: true } });

  /* ---------------- statement: words light up ---------------- */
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
    gsap.to($$(".w", el), { opacity: 1, stagger: 0.08, ease: "none", scrollTrigger: { trigger: el, start: "top 78%", end: "bottom 45%", scrub: true } });
  });
  const path = $(".scrawl path"); if (path) {
    const L = path.getTotalLength(); path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
    gsap.to(path, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: ".scrawl", start: "top 85%", end: "top 40%", scrub: true } });
  }
  $$("[data-count]").forEach((b) => {
    const o = { v: 0 }, to = +b.dataset.count;
    gsap.to(o, { v: to, duration: 1.4, ease: "power3.out", scrollTrigger: { trigger: b, start: "top 85%" }, onUpdate: () => (b.textContent = Math.round(o.v)) });
  });

  /* ---------------- section headings rise ---------------- */
  $$(".big").forEach((h) => gsap.from(h, { y: 80, opacity: 0, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 88%" } }));

  /* ---------------- services ---------------- */
  const float = $(".svc-float"), floatTxt = $(".svc-float span");
  $$(".svc").forEach((li) => {
    li.style.setProperty("--c", li.dataset.color);
    li.addEventListener("mouseenter", () => { floatTxt.textContent = li.dataset.word; float.style.background = li.dataset.color === "#FF4A1C" ? "#111" : "#FF4A1C"; gsap.to(float, { scale: 1, duration: 0.4, ease: "back.out(2)" }); });
    li.addEventListener("mouseleave", () => gsap.to(float, { scale: 0, duration: 0.3 }));
  });
  const fx = gsap.quickTo(float, "x", { duration: 0.5, ease: "power3" }), fy = gsap.quickTo(float, "y", { duration: 0.5, ease: "power3" });
  addEventListener("pointermove", (e) => { fx(e.clientX + 90); fy(e.clientY - 40); });
  gsap.from(".svc", { y: 60, opacity: 0, stagger: 0.1, duration: 0.9, ease: "expo.out", scrollTrigger: { trigger: ".svc-list", start: "top 80%" } });

  /* ---------------- mixing desk ---------------- */
  const levels = [72, 58, 84, 76, 100];
  const deskTl = gsap.timeline({ scrollTrigger: { trigger: ".process", start: "top top", end: "+=160%", pin: ".process-pin", scrub: 0.6 } });
  $$(".ch").forEach((ch, i) => {
    deskTl.to($(".ch-knob", ch), { bottom: levels[i] + "%", ease: "power2.inOut", duration: 1 }, i * 0.6)
          .to($(".ch-fill", ch), { height: levels[i] + "%", ease: "power2.inOut", duration: 1 }, i * 0.6);
  });
  const mv = { v: 0 };
  deskTl.to(mv, { v: 100, ease: "none", duration: 3.4, onUpdate: () => { $(".meter-val").textContent = Math.round(mv.v) + "%"; $(".meter i").style.width = mv.v + "%"; } }, 0);

  /* ---------------- work: horizontal scroll ---------------- */
  const track = $(".work-track");
  const dist = () => Math.max(0, track.scrollWidth - innerWidth);
  gsap.to(track, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: ".work", start: "top top", end: () => "+=" + dist(), pin: ".work-pin", scrub: 0.8, invalidateOnRefresh: true } });
  $$(".card").forEach((c, i) => gsap.set(c, { rotate: i % 2 ? 1.5 : -1.5 }));

  /* ---------------- pricing & spots ---------------- */
  gsap.from(".plan", { y: 100, opacity: 0, rotate: (i) => (i - 1) * 4, stagger: 0.12, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".plans", start: "top 80%" } });
  gsap.from(".dots span", { scale: 0, stagger: 0.07, duration: 0.6, ease: "back.out(2.5)", scrollTrigger: { trigger: ".dots", start: "top 85%" } });
  gsap.from(".foot-word", { yPercent: 60, opacity: 0, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".footer", start: "top 90%" } });

  /* ---------------- contact ---------------- */
  const big = $(".contact-big .mq-track"); { const sp = big.firstElementChild; for (let k = 0; k < 3; k++) big.appendChild(sp.cloneNode(true)); }
  gsap.to(big, { xPercent: -25, ease: "none", scrollTrigger: { trigger: ".contact", start: "top bottom", end: "bottom top", scrub: true } });
  $("#leadForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#f-name").value.trim(), biz = $("#f-biz").value.trim(), need = $("#f-need").value, note = $("#formNote");
    if (!name || !biz) { note.textContent = "Add your name and business so we know who's asking."; return; }
    const msg = `GROW — Hi Automixa, I'm ${name} from ${biz}. I'm interested in: ${need}.`;
    const url = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener");
    note.textContent = "Opening WhatsApp… if nothing happens, DM @automixa on Instagram.";
  });

  /* ---------------- cursor + magnetic ---------------- */
  if (!touch) {
    const cur = $(".cursor"), dot = $(".cursor-dot"), ringEl = $(".cursor-ring"), label = $(".cursor-ring em");
    const dx = gsap.quickTo(dot, "x", { duration: 0.1 }), dy = gsap.quickTo(dot, "y", { duration: 0.1 });
    const rx2 = gsap.quickTo(ringEl, "x", { duration: 0.45, ease: "power3" }), ry2 = gsap.quickTo(ringEl, "y", { duration: 0.45, ease: "power3" });
    addEventListener("pointermove", (e) => { dx(e.clientX); dy(e.clientY); rx2(e.clientX); ry2(e.clientY); });
    $$(".card img, .card-txt").forEach((el) => {
      el.addEventListener("mouseenter", () => { label.textContent = "View"; cur.classList.add("big"); });
      el.addEventListener("mouseleave", () => cur.classList.remove("big"));
    });
    $$(".magnetic").forEach((m) => {
      const mx = gsap.quickTo(m, "x", { duration: 0.4, ease: "power3" }), my = gsap.quickTo(m, "y", { duration: 0.4, ease: "power3" });
      m.addEventListener("pointermove", (e) => { const r = m.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * 0.35); my((e.clientY - r.top - r.height / 2) * 0.35); });
      m.addEventListener("pointerleave", () => { mx(0); my(0); });
    });
  }

  /* ---------------- background colour per section (live positions) ---------------- */
  const root = document.documentElement, bgSecs = $$("[data-bg]");
  let curSec = null, bgQueued = false;
  const pickBg = () => {
    bgQueued = false; const mid = innerHeight * 0.5;
    for (const sec of bgSecs) {
      const r = sec.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) {
        if (curSec !== sec) { curSec = sec; document.body.style.backgroundColor = sec.dataset.bg; document.body.style.color = sec.dataset.ink; root.style.setProperty("--bg", sec.dataset.bg); root.style.setProperty("--fg", sec.dataset.ink); }
        break;
      }
    }
  };
  const queueBg = () => { if (bgQueued) return; bgQueued = true; requestAnimationFrame(pickBg); };
  addEventListener("scroll", queueBg, { passive: true }); addEventListener("resize", queueBg); pickBg();

  addEventListener("load", () => ScrollTrigger.refresh());
})();
