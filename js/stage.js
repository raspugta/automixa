/* Automixa stage: one console, one continuous camera. Models and AO come from src3d/. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import L from "./layout.js";

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * t * (t * (6 * t - 15) + 10), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const RED = C("#ff4a1c"), BONE = C("#efe9df"), INK = C("#101112"), GREEN = C("#22d366"), AMBER = C("#ffb35c");
const deg = Math.PI / 180, tilt = L.bridge.tilt * deg;
const onBridge = (x, v, n = 0) => V3(x, .1 + v * Math.sin(tilt) + n * Math.cos(tilt), -(3.75 + v * Math.cos(tilt) - n * Math.sin(tilt)));

/* Camera shots. p position, t target, f lens, s screen shift of the subject (+x right, +y up), ap blur strength.
   p2/t2: where the shot drifts to while its section is held. m: portrait overrides (k = pull back). */
const vuC = onBridge(-4.65, 1.3), scC = onBridge(L.screen[0], 1.3);
export const SHOTS = {
  hero:     { h: [-1,.8,.55], mh: [.35,.3], p: [-3.4, 3.3, 12.6], t: [0, 2.35, .6], p2: [-2.2, 4.4, 11.6], f: 32, s: [.17, -.03], ap: .55, m: { k: 1.42, s: [0, -.15] } },
  intro:    { h: [-1,1,0], mh: [1,0], p: [9.5, 9.6, 11.5], t: [0, 0, .2], p2: [6.5, 10.6, 11.5], f: 32, s: [.27, -.04], ap: .3, m: { k: 1.7, s: [0, -.24] } },
  reels:    { h: [-1,1,0], mh: [0,1], p: [5.7, 4.5, 6.6], t: [3.0, .2, 1.95], p2: [4.6, 5.1, 6.2], f: 34, s: [.22, 0], ap: .55, m: { k: 1.15, s: [0, .23] } },
  ads:      { h: [1,1,0], mh: [0,1], p: [-6.6, 3.1, 1.2], t: vuC.toArray(), p2: [-3.6, 3.5, 1.6], f: 36, s: [-.23, -.02], ap: .9, m: { k: 1.45, s: [0, .23] } },
  whatsapp: { h: [-1,1,0], mh: [0,1], p: [8.4, 3.5, 2.7], t: [4.9, .25, -2.15], p2: [6.4, 4.6, 3.3], f: 36, s: [.2, 0], ap: 1, m: { k: 1.45, s: [0, .23] } },
  web:      { h: [1,1,0], mh: [0,1], p: [-2.6, 2.4, 1.4], t: scC.toArray(), p2: [-.4, 2.9, 1.7], f: 36, s: [-.2, 0], ap: .8, m: { k: 1.35, s: [0, .23] } },
  process:  { h: [1,1,.7], mh: [1,0], p: [-9.6, 2.7, 6.0], t: [-6.9, .1, 1.7], p2: [-4.6, 3.0, 6.3], t2: [-2.5, .1, 1.7], f: 36, s: [-.15, -.06], ap: 1.1, m: { k: 1.2, s: [0, -.1] } },
  work:     { h: [-1,0,0], mh: [0,0], p: [-6.5, 2.6, 9.2], t: [-3.5, .3, 0], p2: [7, 2.6, 9.2], t2: [4, .3, 0], f: 34, s: [0, -.36], ap: 1.2, m: { k: 1.1, s: [0, -.32] } },
  pricing:  { h: [-1,.95,0], mh: [1,0], p: [1.6, 5.0, 2.3], t: [0, .35, -1.75], p2: [-.8, 5.8, 1.5], f: 34, s: [.24, .1], ap: .7, m: { k: 1.4, s: [0, -.12] } },
  spots:    { h: [-1,0,0,.95], mh: [1,0], p: [5.2, 3.0, 7.6], t: [5.94, .1, 3.0], p2: [6.6, 3.5, 7.0], f: 34, s: [0, -.31], ap: .8, m: { k: 1.2, s: [0, -.2] } },
  contact:  { h: [1,1,0], mh: [0,0], p: [3.0, 3.4, 12.5], t: [0, 2.5, .8], p2: [1.4, 4.2, 12.2], f: 32, s: [-.22, -.04], ap: .5, m: { k: 1.5, s: [0, .24] } },
};

export async function createStage(canvas, { onProgress, reduced, coarse, haze = [] }) {
  const q = new URLSearchParams(location.search).get("q");
  let hi = q ? q === "hi" : !coarse && innerWidth > 900;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" });
  renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
  const maxDpr = Math.min(devicePixelRatio || 1, hi ? 1.75 : 1.5); let dpr = maxDpr;

  /* ---------- load ---------- */
  const man = new THREE.LoadingManager(); man.onProgress = (_, a, b) => onProgress?.(a / b);
  const gl = new GLTFLoader(man); gl.setMeshoptDecoder(MeshoptDecoder); const tl = new THREE.TextureLoader(man); const A = "assets/3d/";
  const tex = async (u, srgb) => { const t = await tl.loadAsync(A + u); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [G, cam3d, mega, hdr, tPlate, tBridge, aoP, aoB, tVu] = await Promise.all([
    gl.loadAsync(A + "console.glb"), gl.loadAsync(A + "vintage_video_camera.glb"), gl.loadAsync(A + "Megaphone_01.glb"), new HDRLoader(man).loadAsync(A + "studio.hdr"),
    tex(hi ? "plate.webp" : "plate_sm.webp", 1), tex("bridge.webp", 1), tex("ao_plate.webp"), tex("ao_bridge.webp"), tex("vu.webp", 1)]);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .5, 60);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = .62; scene.environmentRotation.y = 1.9; hdr.dispose(); pm.dispose();
  const key = new THREE.DirectionalLight("#fff1e2", 2.6); key.position.set(-7, 11, 5); key.target.position.set(0, 0, -.5); key.castShadow = true;
  key.shadow.mapSize.setScalar(hi ? 2048 : 1024); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 8, bottom: -8, near: 1, far: 28 }); key.shadow.normalBias = .03; key.shadow.bias = -.0004; key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight("#ff8155", 1.5); rim.position.set(8, 4, -9); scene.add(key, key.target, rim);

  /* powder-coat grain */
  const grain = (() => { const n = 128, h = new Float32Array(n * n).map(() => Math.random()), d = new Uint8Array(n * n * 4), at = (x, y) => h[((y + n) % n) * n + (x + n) % n], b = (x, y) => (at(x, y) * 2 + at(x + 1, y) + at(x - 1, y) + at(x, y + 1) + at(x, y - 1)) / 6;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = 128 + (b(x - 1, y) - b(x + 1, y)) * 110; d[i + 1] = 128 + (b(x, y - 1) - b(x, y + 1)) * 110; d[i + 2] = 255; d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 13); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; })();
  const S = (o) => new THREE.MeshStandardMaterial(o), Ph = (o) => new THREE.MeshPhysicalMaterial(o);
  const glow = S({ color: "#1b1a19", roughness: .38 });
  glow.onBeforeCompile = (s) => { s.vertexShader = "attribute vec3 aGlow; varying vec3 vGlow;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vGlow = aGlow;");
    s.fragmentShader = "varying vec3 vGlow;\n" + s.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vGlow; diffuseColor.rgb += vGlow * .08;"); };
  const screenMat = (map, k) => new THREE.MeshStandardMaterial({ color: 0, roughness: .35, envMapIntensity: .12, emissive: "#fff", emissiveMap: map, emissiveIntensity: k });
  const M = {
    rubber: S({ color: "#0b0c0d", roughness: .72 }), cap: S({ color: "#fff", roughness: .34 }), paint: S({ color: BONE, roughness: .5 }), alu: S({ color: "#cfcbc4", roughness: .27, metalness: 1 }),
    capbody: Ph({ color: "#fff", roughness: .36, clearcoat: .5, clearcoatRoughness: .3 }), metal: S({ color: "#9a9b9d", roughness: .3, metalness: 1 }), void: S({ color: "#020203", roughness: 1 }), glow,
    plugbody: S({ color: "#fff", roughness: .45 }), bezel: S({ color: "#0c0d0e", roughness: .42 }), needle: S({ color: "#1a0e0a", roughness: .6 }), chassis: S({ color: "#131415", roughness: .55 }), phonebody: Ph({ color: "#121315", roughness: .22, metalness: .7, clearcoat: 1 }),
    abody: Ph({ color: RED, roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }), ind: S({ color: RED, roughness: .4, emissive: RED, emissiveIntensity: .25 }), abar: Ph({ color: BONE, roughness: .35, clearcoat: .6 }), aknobbody: Ph({ color: "#121212", roughness: .28, clearcoat: 1 }),
    plate: S({ map: tPlate, aoMap: aoP, aoMapIntensity: 1.15, roughness: .52, normalMap: grain, normalScale: new THREE.Vector2(.5, .5) }), bridge: S({ map: tBridge, aoMap: aoB, roughness: .52 }),
    vuface: S({ map: tVu, emissive: "#ffc878", emissiveMap: tVu, emissiveIntensity: .5, roughness: .5 }),
  };
  /* screens */
  const poster = await new THREE.TextureLoader().loadAsync("assets/reels/circe.webp"); poster.colorSpace = THREE.SRGBColorSpace;
  const vid = document.createElement("video"); Object.assign(vid, { muted: true, loop: true, playsInline: true, preload: "auto", src: "assets/reels/circe.mp4" }); const vc = document.createElement("canvas"); vc.width = 404; vc.height = 718; const vx = vc.getContext("2d"), vt = new THREE.CanvasTexture(vc); /* via canvas: direct video uploads show wrong colours on some GPUs */ vt.colorSpace = THREE.SRGBColorSpace;
  for (const t of [poster, vt]) { t.repeat.set(.823, -1); t.offset.set(.088, 1); t.wrapT = THREE.RepeatWrapping; }
  poster.flipY = vt.flipY = true; poster.repeat.y = vt.repeat.y = -1;
  M.phonescreen = screenMat(poster, .6);
  let vidT = -1; const drawVideo = () => { if (vid.readyState < 2 || vid.currentTime === vidT) return; vidT = vid.currentTime; vx.drawImage(vid, 0, 0, 404, 718); vt.needsUpdate = true; M.phonescreen.emissiveMap = vt; };
  const sc = document.createElement("canvas"); sc.width = 768; sc.height = 392; const sx = sc.getContext("2d"), st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; st.flipY = false; M.screenface = screenMat(st, 1.3);

  /* ---------- assemble ---------- */
  const desk = new THREE.Group(); scene.add(desk); G.scene.updateMatrixWorld(true);
  const proto = {}; const STATIC = ["plate", "bridge", "body", "armrest", "cheekL", "cheekR", "grille", "screws"];
  G.scene.children.forEach((n) => { const parts = []; n.traverse((o) => o.isMesh && parts.push({ g: o.geometry, m: (n.name === "aknob" && o.material.name === "abody" ? M.ind : M[o.material.name]) || o.material, w: o.matrixWorld.clone(), n: o.material.name })); proto[n.name] = parts; });
  const mesh = (p, parent, cast = true) => { const o = new THREE.Mesh(p.g, p.m); o.applyMatrix4(p.w); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  const make = (n, parent, cast) => { const g = new THREE.Group(); proto[n].forEach((p) => mesh(p, g, cast)); parent.add(g); return g; };
  STATIC.forEach((n) => make(n, desk, n !== "plate" && n !== "bridge" && n !== "grille"));
  const tmp = new THREE.Matrix4(), tm2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V3(0, 1, 0), ONE = V3(1, 1, 1), tv = V3(0, 0, 0);
  function inst(n, N, { colors, cast = true, glowing } = {}) {
    const ms = proto[n].map((p) => { const g = p.g.clone(); let gl = null; if (p.n === "glow") g.setAttribute("aGlow", gl = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3)); const o = new THREE.InstancedMesh(g, p.m, N); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; if (colors && ["cap", "capbody", "plugbody"].includes(p.n)) for (let i = 0; i < N; i++) o.setColorAt(i, colors(i)); desk.add(o); return { o, w: p.w, gl }; });
    return { set(i, m) { for (const k of ms) k.o.setMatrixAt(i, tm2.multiplyMatrices(m, k.w)); }, flush() { for (const k of ms) k.o.instanceMatrix.needsUpdate = true; }, glow(i, c, k) { for (const e of ms) if (e.gl) { e.gl.setXYZ(i, c.r * k, c.g * k, c.b * k); e.gl.needsUpdate = true; } } };
  }
  const at = (x, y, z, r = 0) => tmp.compose(tv.set(x, y, z), Q.setFromAxisAngle(UP, r), ONE);
  const fill = (n, arr, o, y = 0) => { const s = inst(n, arr.length, o); arr.forEach(([x, b], i) => s.set(i, at(x, y, -b))); s.flush(); return s; };
  const ch = L.channels, span = ch.y1 - ch.y0;
  const knobs = inst("knob", L.knobs.length, { colors: (i) => i < 20 ? (i >= 16 ? INK : [RED, BONE, BONE, C("#6d6f72")][3 - i % 4]) : (i % 2 ? BONE : RED) });
  const kn = L.knobs.map(([x, b], i) => ({ x, z: -b, a: Math.sin(i * 12.9) * 1.9, v: 0 }));
  fill("slot", ch.x.map((x) => [x, (ch.y0 + ch.y1) / 2]), { cast: false });
  const faders = inst("fader", 5, { colors: (i) => i === 4 ? INK : BONE });
  const leds = ch.x.flatMap((x) => [...Array(ch.leds)].map((_, k) => [x + ch.ledDx, ch.y0 + span * k / (ch.leds - 1)])); const ledI = fill("led", leds, { cast: false });
  const btnI = fill("button", L.buttons), padI = inst("pad", 10); fill("jack", L.jacks, { cast: false }); const lampP = L.jacks.map(([x, b]) => [x + .2, b + .27]), lampI = fill("lamp", lampP, { cast: false });
  const pads = L.pads.map(([x, b]) => ({ x, z: -b, on: 0, tgl: 0, y: 0 }));
  const vol = make("volume", desk); vol.position.set(L.volume[0], 0, -L.volume[1]);
  const phone = make("phone", desk); make("phonescreen", phone, false); phone.position.set(L.phone[0], .02, -L.phone[1]);
  const bg = new THREE.Group(); bg.position.set(0, .1, -3.75); bg.rotation.x = tilt; desk.add(bg);
  const needles = L.vus.map(([x, v]) => { const g = new THREE.Group(); g.position.set(x, 0, -v); bg.add(g); make("vu", g); make("vuface", g, false); const n = make("needle", g, false); n.position.set(0, .035, .475); n.scale.setScalar(.92); return { n, v: .1, s: 0 }; });
  const scr = new THREE.Group(); scr.position.set(L.screen[0], 0, -L.screen[1]); bg.add(scr); make("screen", scr); make("screenface", scr, false);
  /* logo */
  const logo = new THREE.Group(); scene.add(logo); make("abody", logo); const bar = make("abar", logo); bar.position.set(0, .5, .69); const aknob = make("aknob", logo); aknob.position.set(.62, .58, .69);
  /* CC0 props (Poly Haven) */
  const prop = (g, k, x, y, z, r) => { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); g.scene.scale.setScalar(k); g.scene.position.set(x, y, z); g.scene.rotation.y = r; desk.add(g.scene); return g.scene; };
  prop(cam3d, 13, 4.7, 2.49, -5.35, .35); prop(mega, 5.6, -4.7, 3.5, -5.3, -1.1);
  /* cables: IN -> BOT -> OUT */
  const jp = (i) => V3(L.jacks[i][0], 0, -L.jacks[i][1]), pairs = [[1, 19, RED], [6, 20, BONE], [3, 9, INK], [0, 10, GREEN], [4, 22, RED], [7, 13, BONE], [12, 17, GREEN], [2, 15, RED]];
  const plugs = inst("plug", pairs.length * 2, { colors: (i) => pairs[i >> 1][2] });
  const cables = pairs.map(([a, b, c], i) => { const p0 = jp(a), p1 = jp(b), h = 1.5 + (i % 3) * .35, d = p1.clone().sub(p0); const cv = new THREE.CubicBezierCurve3(p0.clone().setY(.8), p0.clone().addScaledVector(d, .12).setY(h), p1.clone().addScaledVector(d, -.12).setY(h), p1.clone().setY(.8));
    const g = new THREE.TubeGeometry(cv, 44, .043, 10), m = new THREE.Mesh(g, S({ color: c, roughness: .5 })); m.castShadow = m.receiveShadow = true; desk.add(m); return { cv, g, p0, p1, n: g.index.count, t: -1 }; });
  /* soft shadow on the page itself */
  { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), g = x.createRadialGradient(128, 128, 30, 128, 128, 128); g.addColorStop(0, "rgba(0,0,0,.75)"); g.addColorStop(.45, "rgba(0,0,0,.32)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(0, -1.17, -.6); scene.add(m); }

  /* ---------- post: depth of field, bloom, tone map, grain. Output keeps alpha so the page shows through ---------- */
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const main = rt({ samples: hi ? 4 : 2, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4) }), dofT = rt(), b0 = rt(), b1 = rt(), b2 = rt(), b3 = rt();
  const VS = "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }", quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(quad); quad.frustumCulled = false;
  const sh = (u, f) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: VS, fragmentShader: "varying vec2 v;\n" + f, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const dofM = sh({ c: main.texture, d: main.depthTexture, px: new THREE.Vector2(), foc: 10, ap: 1, n: .5, fr: 60, maxR: 12 }, `uniform sampler2D c,d; uniform vec2 px; uniform float foc,ap,n,fr,maxR;
    float dep(vec2 u){ float z=texture2D(d,u).x; return n*fr/(fr-z*(fr-n)); }
    float coc(float z){ return clamp(abs(1./foc-1./min(z,30.))*foc*ap*26.-.6,0.,1.)*maxR; }
    void main(){ float z0=dep(v), c0=coc(z0); vec4 s=texture2D(c,v); float w=1.; float a=0.;
      for(int i=1;i<24;i++){ float r=sqrt(float(i)/23.)*maxR; a+=2.39996; vec2 o=vec2(cos(a),sin(a))*r; vec2 u=v+o*px; float z=dep(u); float k=coc(z); if(z>z0) k=min(k,c0*1.6); float m=smoothstep(r-1.5,r+.5,k); vec4 t=texture2D(c,u); t.rgb=min(t.rgb,vec3(6.)); s+=mix(s/w,t,m); w+=1.; }
      gl_FragColor=s/w; }`);
  const brightM = sh({ c: null }, "uniform sampler2D c; void main(){ vec3 a=texture2D(c,v).rgb; float l=max(a.r,max(a.g,a.b)); gl_FragColor=vec4(min(a,vec3(8.))*smoothstep(1.05,2.2,l),1.); }");
  const blurM = sh({ c: null, o: new THREE.Vector2() }, "uniform sampler2D c; uniform vec2 o; void main(){ vec3 s=texture2D(c,v).rgb*.227; s+=(texture2D(c,v+o*1.385).rgb+texture2D(c,v-o*1.385).rgb)*.316; s+=(texture2D(c,v+o*3.231).rgb+texture2D(c,v-o*3.231).rgb)*.0703; gl_FragColor=vec4(s,1.); }");
  const outM = sh({ c: null, b: b0.texture, e: b2.texture, t: 0, fade: 1 }, `uniform sampler2D c,b,e; uniform float t,fade;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec4 s=texture2D(c,v); vec3 x=s.a>.001?s.rgb/s.a:vec3(0.); x=aces(x*.78); x=pow(x,vec3(1./2.2)); x+=(h(gl_FragCoord.xy+t)-.5)*.028;
      vec3 g=texture2D(b,v).rgb*.32+texture2D(e,v).rgb*.42; g=pow(aces(g),vec3(1./2.2))*.62;
      vec3 o=x*s.a; o=o+g*(1.-o); gl_FragColor=vec4(o,max(s.a,max(g.r,max(g.g,g.b))*.6))*fade; }`);
  const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(qs, qc); };
  let W = 1, H = 1, portrait = false;
  function size() { W = innerWidth; H = canvas.clientHeight || innerHeight; portrait = W / H < .8; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); const w = Math.round(W * dpr), h = Math.round(H * dpr); main.setSize(w, h); dofT.setSize(w, h); for (const [t, k] of [[b0, 4], [b1, 4], [b2, 12], [b3, 12]]) t.setSize(Math.ceil(w / k), Math.ceil(h / k)); dofM.uniforms.px.value.set(1 / w, 1 / h); dofM.uniforms.maxR.value = 11 * dpr; camera.aspect = W / H; }

  /* ---------- state driven by the page ---------- */
  const state = { keys: [], y: 0, dock: 0, process: 0, levels: [.72, .58, .84, .76, 1], volume: 5, spots: 0, cables: 0, leads: .12, site: 0, final: 0, work: 0 };
  const cur = { p: V3(...SHOTS.hero.p), t: V3(...SHOTS.hero.t), f: 32, s: [.17, 0], ap: .5, h: [.8, 0, .55, 0] }; let first = true;
  const pos = (s, k, u) => { const a = s[k], b = s[k + "2"]; return b ? V3(...a).lerp(V3(...b), u) : V3(...a); };
  const solve = (n, u) => { const s = SHOTS[n], m = portrait && s.m, t = pos(s, "t", u), p = pos(s, "p", u); if (m) p.sub(t).multiplyScalar(m.k || 1).add(t); return { p, t, f: s.f, s: m ? m.s : s.s, ap: s.ap, h: portrait ? [0, 0, s.mh[1], s.mh[0]] : [Math.max(0, -s.h[0]) * s.h[1], Math.max(0, s.h[0]) * s.h[1], s.h[2], s.h[3] || 0] }; };
  function goal() { const K = state.keys, y = state.y; if (!K.length) return solve("hero", 0); let i = 0; while (i < K.length - 1 && y > K[i].b) i++; const k = K[i]; if (y >= k.a || i === 0) return solve(k.shot, clamp((y - k.a) / Math.max(1, k.b - k.a)));
    const j = K[i - 1], A = solve(j.shot, 1), B = solve(k.shot, 0); let u = clamp((y - j.b) / Math.max(1, k.a - j.b)); if (reduced) return u < .5 ? A : B; u = ease(u); const p = A.p.lerp(B.p, u); p.y += Math.sin(u * Math.PI) * 1.1; return { p, t: A.t.lerp(B.t, u), f: mix(A.f, B.f, u), s: [mix(A.s[0], B.s[0], u), mix(A.s[1], B.s[1], u)], ap: mix(A.ap, B.ap, u), h: A.h.map((v, i) => mix(v, B.h[i], u)) }; }

  const ptr = { x: 0, y: 0, sx: 0, sy: 0, hit: V3(99, 0, 99), last: V3(99, 0, 99), on: false }, ray = new THREE.Raycaster(), plane = new THREE.Plane(UP, -.2), nd = new THREE.Vector2();
  const aim = (e) => { ptr.x = e.clientX / W * 2 - 1; ptr.y = -(e.clientY / H * 2 - 1); ptr.on = true; };
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") aim(e); }, { passive: true });
  addEventListener("click", (e) => { if (e.target.closest("a,button,input,select,label,video,.card,.plan")) return; aim(e); cast(); for (const p of pads) if (Math.hypot(ptr.hit.x - p.x, ptr.hit.z - p.z) < .33) p.tgl = p.tgl ? 0 : 1; });
  function cast() { nd.set(ptr.x, ptr.y); ray.setFromCamera(nd, camera); if (!ray.ray.intersectPlane(plane, ptr.hit)) ptr.hit.set(99, 0, 99); }

  let boot = 0, bootT = -1, shake = 0, dockS = 0, volV = 5, fin = 0, lvl = [.3, .3, .3, .3, .3], screenAt = 0, fr = 0;
  const gA = C(0);
  function drawScreen(t) { const w = 768, h = 392; sx.fillStyle = "#0b0b0c"; sx.fillRect(0, 0, w, h);
    const k = smooth(.1, .6, state.site);
    if (k < 1) { sx.globalAlpha = 1 - k; sx.strokeStyle = "#ff4a1c"; sx.lineWidth = 5; sx.beginPath(); for (let x = 0; x <= w; x += 6) { const e = Math.sin(x / w * Math.PI), y = h / 2 + e * (Math.sin(x * .031 + t * 4) * 52 + Math.sin(x * .083 - t * 6.5) * 26 + Math.sin(x * .19 + t * 9) * 10) * (.35 + boot * .65); x ? sx.lineTo(x, y) : sx.moveTo(x, y); } sx.stroke(); sx.fillStyle = "#efe9df"; sx.font = "800 26px 'Sofia Sans Condensed',sans-serif"; sx.fillText("OUTPUT", 26, 44); sx.fillText(boot > .9 ? "LIVE" : "STANDBY", w - 26 - sx.measureText(boot > .9 ? "LIVE" : "STANDBY").width, 44); sx.globalAlpha = 1; }
    if (k > 0) { sx.save(); sx.globalAlpha = k; const o = (1 - k) * 90; sx.fillStyle = "#f3efe9"; sx.fillRect(0, 0, w, h); sx.fillStyle = "#111"; sx.font = "900 92px 'Sofia Sans Condensed',sans-serif"; sx.fillText("YOUR SHOP,", 34, 152 + o); sx.fillText("OPEN 24/7.", 34, 236 + o); sx.fillStyle = "#ff4a1c"; sx.font = "italic 38px 'Instrument Serif',serif"; sx.fillText("one page, one button, more calls", 36, 60);
      const c = (t * .45) % 1, press = c > .62 && c < .72; sx.fillStyle = press ? "#d43407" : "#ff4a1c"; sx.beginPath(); sx.roundRect(34, 276 + (press ? 3 : 0), 250, 70, 35); sx.fill(); sx.fillStyle = "#fff"; sx.font = "800 32px 'Sofia Sans Condensed',sans-serif"; sx.fillText("CALL NOW", 96, 322 + (press ? 3 : 0));
      sx.fillStyle = "#111"; sx.beginPath(); sx.roundRect(520, 40, 214, 312, 22); sx.fill(); for (let i = 0; i < 4; i++) { const a = smooth(i * .2, i * .2 + .12, c); sx.globalAlpha = k * a; sx.fillStyle = i % 2 ? "#ff4a1c" : "#efe9df"; sx.beginPath(); sx.roundRect(540, 62 + i * 70 + (1 - a) * 20, 174, 54, 14); sx.fill(); sx.fillStyle = i % 2 ? "#fff" : "#111"; sx.font = "800 25px 'Sofia Sans Condensed',sans-serif"; sx.fillText("New enquiry", 558, 97 + i * 70 + (1 - a) * 20); }
      sx.globalAlpha = k; const cx = mix(430, 236, smooth(.2, .58, c)), cy = mix(200, 322, smooth(.2, .58, c)); sx.fillStyle = "#111"; sx.strokeStyle = "#fff"; sx.lineWidth = 3; sx.beginPath(); sx.moveTo(cx, cy); sx.lineTo(cx, cy + 36); sx.lineTo(cx + 10, cy + 27); sx.lineTo(cx + 25, cy + 26); sx.closePath(); sx.fill(); sx.stroke(); sx.restore(); }
    st.needsUpdate = true; }

  function update(dt, t) {
    const g = goal(), a = first || reduced ? 1 : 1 - Math.exp(-dt * 6.5); first = false;
    cur.p.lerp(g.p, a); cur.t.lerp(g.t, a); cur.f = mix(cur.f, g.f, a); cur.s = [mix(cur.s[0], g.s[0], a), mix(cur.s[1], g.s[1], a)]; cur.ap = mix(cur.ap, g.ap, a); cur.h = cur.h.map((v, i) => mix(v, i === 0 && !portrait ? Math.max(g.h[0], state.work) : g.h[i], a)); haze.forEach((e, i) => { const o = cur.h[i].toFixed(3); if (e._o !== o) e.style.opacity = e._o = o; });
    ptr.sx += (ptr.x - ptr.sx) * (1 - Math.exp(-dt * 4)); ptr.sy += (ptr.y - ptr.sy) * (1 - Math.exp(-dt * 4));
    /* logo docks into the desk, then the desk boots */
    dockS = reduced ? Math.round(state.dock) : mix(dockS, state.dock, 1 - Math.exp(-dt * 8)); fin = mix(fin, state.final, 1 - Math.exp(-dt * 5));
    if (state.dock > .9 && dockS > .93 && bootT < 0) { bootT = t; shake = 1; } if (state.dock < .6) bootT = -1;
    boot = bootT < 0 ? Math.max(0, boot - dt * 2) : Math.min(1, boot + dt * .9); shake *= Math.exp(-dt * 7);
    const up = 1 - ease(clamp(dockS / .95)), idle = reduced ? 0 : up;
    logo.position.set(Math.sin(up * Math.PI) * .7, .012 + up * 3.15 + Math.sin(t * .9) * .07 * idle, 2.0 - up * .9 + Math.sin(up * Math.PI) * 1.1);
    logo.rotation.set(Math.PI / 2 * up - ptr.sy * .16 * up, 0, (ptr.sx * -.0) * up); logo.rotateOnWorldAxis(UP, (ptr.sx * .42 + Math.sin(t * .45) * .16 - .12 * (1 - fin)) * up); logo.scale.setScalar(1 + up * .22);
    M.abody.color.copy(RED).lerp(INK, fin); aknob.position.x = mix(mix(-.95, .95, clamp(ptr.on ? ptr.sx * .5 + .5 : .5 + Math.sin(t * .8) * .3)), .62, 1 - up);
    /* camera */
    const par = reduced ? 0 : 1; camera.position.copy(cur.p); camera.position.x += ptr.sx * .32 * par; camera.position.y += ptr.sy * .2 * par + Math.sin(t * 70) * shake * .045 * par; camera.lookAt(cur.t); camera.fov = cur.f; camera.setViewOffset(W, H, -cur.s[0] * W, cur.s[1] * H, W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    dofM.uniforms.foc.value = cur.p.distanceTo(cur.t) - mix(0, .6, up); dofM.uniforms.ap.value = cur.ap * .16;
    /* knobs follow the hand */
    if (ptr.on) { ptr.last.copy(ptr.hit); cast(); } const mv = ptr.last.x < 50 && ptr.hit.x < 50 ? clamp(ptr.hit.x - ptr.last.x - (ptr.hit.z - ptr.last.z) * .5, -.4, .4) : 0;
    kn.forEach((k, i) => { const d = Math.hypot(ptr.hit.x - k.x, ptr.hit.z - k.z), f = Math.max(0, 1 - d / 1.3); k.v += -mv * f * 14; k.v *= Math.exp(-dt * 5); k.a = clamp(k.a + k.v * dt, -2.35, 2.35); knobs.set(i, at(k.x, 0, k.z, k.a)); }); knobs.flush();
    volV = mix(volV, state.volume, 1 - Math.exp(-dt * 5)); vol.rotation.y = (135 - 270 * volV / 11) * deg;
    /* faders + meters */
    const pr = state.process * 5; const beat = reduced ? .5 : Math.pow(Math.max(0, Math.sin(t * 6.6)), 3);
    for (let i = 0; i < 5; i++) { const go = smooth(i + .05, i + .75, pr), base = [.42, .2, .55, .3, .12][i]; let v = mix(base, state.levels[i], go); const d = Math.abs(ptr.hit.x - ch.x[i]); if (ptr.hit.z > .4 && ptr.hit.z < 3.7 && d < .45) v += (.45 - d) * .12; lvl[i] = mix(lvl[i], v, 1 - Math.exp(-dt * 9)); faders.set(i, at(ch.x[i], .02, -(ch.y0 + span * lvl[i])));
      const amp = lvl[i] * (reduced ? .9 : .72 + .2 * Math.sin(t * (3.1 + i) + i * 2) + .12 * beat) * mix(.35, 1, go);
      for (let k = 0; k < ch.leds; k++) { const n = i * ch.leds + k, f = k / (ch.leds - 1), wave = smooth(0, .18, boot * 1.4 - Math.hypot(leds[n][0], leds[n][1] + 2) / 12), on = f < amp ? 1 : 0; const c = f > .82 ? RED : f > .6 ? AMBER : BONE, flash = Math.max(0, 1 - Math.abs(boot * 1.4 - Math.hypot(leds[n][0], leds[n][1] + 2) / 12 - .12) * 9) * (boot < 1 ? 1 : 0); ledI.glow(n, c, .02 + wave * (on * 1.7 + .03) + flash * 3); } }
    faders.flush();
    L.buttons.forEach(([x], i) => { const go = smooth((i >> 1) + .3, (i >> 1) + .7, pr); btnI.glow(i, i % 2 ? GREEN : RED, boot * (i % 2 ? go * 1.6 + .04 : (1 - go) * 1.5 + .04)); });
    pads.forEach((p, i) => { const want = clamp(state.spots * 10.5 - i), near = Math.max(0, 1 - Math.hypot(ptr.hit.x - p.x, ptr.hit.z - p.z) / .8); p.on = mix(p.on, Math.abs(want - p.tgl), 1 - Math.exp(-dt * 12)); p.y = mix(p.y, p.on * -.06, 1 - Math.exp(-dt * 16)); padI.set(i, at(p.x, p.y, p.z)); padI.glow(i, RED, boot * (.05 + near * .5) + p.on * .62); }); padI.flush();
    /* switchboard */
    let dirty = false; cables.forEach((c, i) => { const want = i < 3 ? 1 : clamp(state.cables * 5.5 - (i - 3)), n = reduced ? Math.round(want) : first ? want : mix(c.t < 0 ? 0 : c.t, want, 1 - Math.exp(-dt * 7)); if (Math.abs(n - c.t) > .0005) { c.t = n; dirty = true; c.g.setDrawRange(0, Math.floor(c.n / 60 * n) * 60); const e = c.cv.getPoint(n); plugs.set(i * 2, at(c.p0.x, 0, c.p0.z)); plugs.set(i * 2 + 1, n < .02 ? tmp.makeScale(0, 0, 0) : at(e.x, e.y - .8 * 1 + .02, e.z)); }
      const [a, b] = pairs[i], ok = c.t > .97 ? 1 : 0, bl = reduced ? 1 : .6 + .4 * Math.sin(t * 5 + i * 1.7); lampI.glow(a, ok ? GREEN : RED, boot * (ok ? 2.4 : 2.2 * bl)); lampI.glow(b, GREEN, boot * ok * 2.4); }); if (dirty) plugs.flush();
    /* VU needles: sprung, slightly overshooting */
    needles.forEach((n, i) => { const want = clamp((i === 2 ? mix(.72, .2, state.leads) : mix(.1, .82 - i * .1, state.leads)) + (reduced ? 0 : (Math.sin(t * (2.3 + i * .7) + i) * .035 + beat * .04) * boot)); const s = Math.min(dt, .033); n.s += ((want - n.v) * 90 - n.s * 11) * s; n.v = clamp(n.v + n.s * s, -.03, 1.04); n.n.rotation.y = (45 - 90 * n.v) * deg; });
    M.vuface.emissiveIntensity = .12 + boot * .45; M.phonescreen.emissiveIntensity = .16 + boot * .46;
    if (t - screenAt > .05) { screenAt = t; drawScreen(reduced ? 1 : t); drawVideo(); }
    if (++fr % 3 === 0 || Math.abs(dockS - state.dock) > .002) renderer.shadowMap.needsUpdate = true;
    outM.uniforms.t.value = reduced ? 0 : (t * 60) % 97;
  }
  function render() { renderer.info.reset(); renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera); let src = main.texture; if (hi) { pass(dofM, dofT); src = dofT.texture; }
    brightM.uniforms.c.value = src; pass(brightM, b1); const bl = (s, d, x, y) => { blurM.uniforms.c.value = s.texture; blurM.uniforms.o.value.set(x / s.width, y / s.height); pass(blurM, d); }; bl(b1, b0, 1, 0); bl(b0, b1, 0, 1); bl(b1, b0, 0, 0); bl(b0, b3, 1, 0); bl(b3, b2, 0, 1); bl(b2, b3, 1.5, 0); bl(b3, b2, 0, 1.5);
    outM.uniforms.c.value = src; pass(outM, null); }

  /* ---------- loop with automatic quality ---------- */
  size(); addEventListener("resize", size); let last = performance.now(), T = 0, win = [], strikes = 0, warm = 0;
  function frame(now) { const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05); T += dt; update(dt, T); render();
    if (!q && !document.hidden && raw < .5 && ++warm > 40) { win.push(raw); if (win.length === 60) { const ms = win.sort((a, b) => a - b)[30] * 1000; win = []; strikes = ms > 24 ? strikes + 1 : 0; /* two slow seconds in a row, by median, so single hitches never cost sharpness */ if (strikes === 2) { strikes = 0; if (dpr > 1) dpr = Math.max(1, dpr - .25); else if (hi) hi = false; else if (dpr > .7) dpr -= .15; else return; size(); } } } }
  const start = () => { last = performance.now(); renderer.setAnimationLoop(frame); }, stop = () => renderer.setAnimationLoop(null);
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
  update(.016, 0); render(); if (!reduced) vid.play().catch(() => {}); start();
  return { state, video: vid, step(t = 2) { for (let i = 0; i < t * 60; i++) { T += 1 / 60; update(1 / 60, T); } render(); }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, dpr, hi, gpu: renderer.getContext().getParameter(renderer.getContext().RENDERER) }) };
}
