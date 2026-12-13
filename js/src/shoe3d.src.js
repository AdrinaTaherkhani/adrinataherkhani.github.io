// The 3D shoe on the home page: the real Louboutin photograph, wrapped onto a 3D form built from its own outline.
// At rest it is exactly the photograph. Grab it and it turns within a graceful range - to show its side, or tip up
// to show the red lacquered sole - and the moment you let go it glides back to its pose.
// Source file: bundled into js/shoe3d.js with esbuild (only the parts of three.js it uses).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BufferGeometry, BufferAttribute, CylinderGeometry, BoxGeometry,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, PlaneGeometry, CanvasTexture, PMREMGenerator,
  DirectionalLight, AmbientLight, Raycaster, Vector2, Vector3, Quaternion, Euler, Color, SRGBColorSpace,
  ACESFilmicToneMapping, DoubleSide, BackSide, FrontSide, TextureLoader
} from 'three';

// ---- the outline, in the photo's own pixels (598 x 460; floor at y = 453) ----
// bottom line of the shoe: back of the heel cup, heel seat, arch, then the flat forefoot to the toe
const BOT = [[10,132],[12,143],[16,163],[20,173],[24,184],[28,199],[32,212],[44,215],[58,211],[70,198],[82,197],[94,198],[106,202],[118,209],[130,218],
  [142,229],[154,241],[166,256],[178,274],[190,299],[202,329],[214,375],[226,432],[238,451],[260,453],[330,453],[400,452],[460,451],[520,450],[556,449],[576,447],[590,444],[596,441]];
// top line: the opening edge from the heel counter, down through the low sides, then the vamp over the toes
const TOP = [[10,124],[12,116],[16,102],[20,92],[24,83],[28,75],[36,62],[44,49],[52,37],[60,25],[72,11],[84,19],[96,29],[108,40],[120,52],[132,63],[144,76],
  [156,91],[168,109],[180,136],[192,152],[204,171],[216,192],[228,215],[240,241],[252,269],[264,299],[276,323],[288,343],[300,356],[312,362],[324,365],
  [336,368],[348,369],[360,369],[372,367],[384,365],[396,362],[408,359],[420,359],[432,364],[456,374],[480,384],[504,394],[528,405],[552,416],[576,429],[590,439],[596,441]];
// half the width of the shoe seen from above (a narrow heel cup, the widest point at the ball, a sharp point at the toe)
const WID = [[10,0],[12,18],[16,30],[22,42],[32,52],[48,60],[80,64],[130,62],[190,60],[250,66],[320,82],[380,94],[420,96],[460,90],[500,76],[540,52],[570,28],[590,8],[596,0]];

const at = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * (x - a) / (b - a); } return T[T.length - 1][1]; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const U = 100, X0 = 300, FLOOR = 453;              // 100 photo pixels = 1 unit; x = 300 is the middle
const px = x => (x - X0) / U, py = y => (FLOOR - y) / U;

// ---- the upper: one surface, ring by ring from the back of the heel to the toe ----
// each ring is a rounded "U": open (the foot goes in) from the heel to the throat, closed over the toes
// a gentle blur along the length, so the outline has no kinks and the reflections run in long clean lines
const blur = (a, s) => a.map((_, i) => { let w = 0, v = 0; for (let k = -3 * s; k <= 3 * s; k++) { const j = Math.min(a.length - 1, Math.max(0, i + k)), g = Math.exp(-(k * k) / (2 * s * s)); w += g; v += a[j] * g; } return v / w; });
function upper(){
  const N = 260, M = 72, n = 2.8, pos = [], uv = [], up = [];
  const XS = [...Array(N + 1)].map((_, i) => 10 + (586 * i) / N);
  const SS = blur(XS.map(x => py(at(BOT, x))), 2), TT = blur(XS.map(x => py(at(TOP, x))), 3), WW = blur(XS.map(x => at(WID, x) / U), 4);
  for (let i = 0; i <= N; i++) {
    const x = XS[i], S = SS[i], T = TT[i], W = WW[i];
    // 1 = closed: over the toes (the vamp) and at the very back, where the heel cup arches over into one rounded seam; 0 = open for the foot
    const c = Math.max(smooth(370, 448, x), 1 - smooth(62, 108, x));
    // the edge of the opening always lands exactly on the top line, so the throat curves smoothly into the toe cap
    const H = T - S, fmax = Math.PI / 2 + (Math.PI / 2) * c, cm = Math.cos(fmax), h = H / (1 - Math.sign(cm) * Math.pow(Math.abs(cm), 2 / n)), yc = S + h;
    for (let j = 0; j <= M; j++) {
      const f = -fmax + (2 * fmax * j) / M, sf = Math.sin(f), cf = Math.cos(f);
      const z = W * Math.sign(sf) * Math.pow(Math.abs(sf), 2 / n);
      const y = yc - h * Math.sign(cf) * Math.pow(Math.abs(cf), 2 / n);
      // the sides hug in toward the opening; at the back they meet, so the heel cup has one rounded top, not two points
      const up = Math.max(0, Math.min(1, (y - S) / Math.max(H, 0.01)));
      const lean = 1 - 0.12 * Math.pow(up, 1.6) * (1 - c);
      pos.push(px(x), y, z * lean);
      // the photograph is projected straight through from the side, so at rest it lines up with itself exactly
      uv.push(x / 598, 1 - (FLOOR - y * U) / 460);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; up.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(up); g.computeVertexNormals();
  // the red sole: its own smooth piece just under the shoe, from the heel seat to the toe, with a clean curved edge
  const sp = [], si = [], K = 16; let rows = 0;
  for (let i = 0; i <= N; i++) { const x = XS[i]; if (x < 30) continue;
    const S = SS[i], W = WW[i] * 0.8, taper = smooth(30, 46, x);
    for (let k = 0; k <= K; k++) { const z = (k / K * 2 - 1) * W * taper; sp.push(px(x), S - 0.003, z); }
    rows++; }
  for (let r = 0; r < rows - 1; r++) for (let k = 0; k < K; k++) { const a = r * (K + 1) + k, b = a + K + 1; si.push(a, a + 1, b, b, a + 1, b + 1); }
  const s = new BufferGeometry(); s.setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)); s.setIndex(si); s.computeVertexNormals();
  return [g, s];
}

// soft round shadow on the floor
function shadowTex(){ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(.55, 'rgba(0,0,0,.14)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; }

// a dark studio with long white soft-boxes: black patent shows them as crisp white streaks
function studio(){
  const s = new Scene(); s.add(new Mesh(new BoxGeometry(30, 30, 30), new MeshBasicMaterial({ color: 0x080808, side: BackSide })));
  const panel = (w, h, x, y, z, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(k, k, k), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 1.5, 0); s.add(m); };
  panel(16, 1.6, 0, 9, 6, 7);      // a long strip above and in front
  panel(1.8, 9, -9, 3, 5, 4);      // a tall one on the left
  panel(1.4, 8, 9, 2, 3, 3);       // a narrower one on the right
  panel(12, 3, 0, 7, -9, 2.5);     // a soft one behind
  panel(30, 6, 0, -6, 0, 0.35);    // a faint floor bounce
  return s;
}

export function mount(canvas, texUrl, solo){
  // solo: a shoe in the ordinary page (the About page, the home page on a phone); otherwise the one inside the newspaper
  const active = () => solo ? canvas.offsetParent !== null : document.body.classList.contains('spread');
  const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) return null;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new Scene(), pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(studio(), 0.02).texture; scene.environmentIntensity = 0.7;
  const key = new DirectionalLight(0xffffff, 0.6); key.position.set(-3, 6, 5); scene.add(key, new AmbientLight(0xffffff, 1.6));

  // the photograph, with a thin clear coat on top so the patent catches the light as it turns; the sole is red lacquer
  const tex = new TextureLoader().load(texUrl, () => { ready = true; }); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
  const patent = new MeshPhysicalMaterial({ map: tex, roughness: 0.35, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.08, side: FrontSide });
  const lacquer = new MeshPhysicalMaterial({ color: 0xB0101F, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04, side: DoubleSide });
  const lining = new MeshStandardMaterial({ color: 0x2c2c2c, roughness: 0.85, side: BackSide });
  

  const shoe = new Group(), [geo, soleGeo] = upper();
  shoe.add(new Mesh(geo, patent), new Mesh(geo, lining), new Mesh(soleGeo, lacquer));
  // the stiletto: thick where it meets the heel seat, a needle at the floor, with a small black tip
  const hTop = py(216) + 0.18, hg = new CylinderGeometry(0.15, 0.04, hTop - 0.05, 40, 1, true), hp = hg.attributes.position, huv = hg.attributes.uv;
  for (let i = 0; i < hp.count; i++) { const X = hp.getX(i) + px(44), Y = hp.getY(i) + (hTop + 0.05) / 2; huv.setXY(i, (X * U + X0) / 598, 1 - (FLOOR - Y * U) / 460); }   // the heel wears the photo too
  const heel = new Mesh(hg, patent); heel.position.set(px(44), (hTop + 0.05) / 2, 0); heel.scale.z = 0.85; shoe.add(heel);
  const tip = new Mesh(new CylinderGeometry(0.045, 0.045, 0.05, 24), new MeshStandardMaterial({ color: 0x111111, roughness: 0.8 })); tip.position.set(px(44), 0.025, 0); shoe.add(tip);
  // turn around the middle of the shoe
  const pivot = new Vector3(0, 2.0, 0); shoe.children.forEach(m => m.position.sub(pivot));
  const rig = new Group(); rig.position.copy(pivot); rig.add(shoe); scene.add(rig);
  const shadow = new Mesh(new PlaneGeometry(7.2, 2.4), new MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; scene.add(shadow);

  // the camera sees it exactly as the photo did: 1 unit = 72 page pixels in a 600 x 500 window
  const camera = new PerspectiveCamera(25, 600 / 500, 0.1, 100), D = (500 / 72) / (2 * Math.tan((25 / 2) * Math.PI / 180));
  camera.position.set(0, 2.23, D); camera.lookAt(0, 2.23, 0);

  // ---- turning it by hand: within a graceful range, and always back to its pose ----
  // yaw: turn to the side (up to about 55 degrees); pitch: tip it up to show the red sole (up to about 80 degrees), or back a little
  const MAXY = 0.95, MAXP = 1.4, MINP = -0.45, ray = new Raycaster(), ndc = new Vector2(), e3 = new Euler(0, 0, 0, 'YXZ');
  const ang = { y: 0, p: 0 }, vel = { y: 0, p: 0 }, aim = { y: 0, p: 0 }; let drag = null, hover = false, moved = false, ready = false, letGo = 0;
  const rect = () => canvas.getBoundingClientRect();
  const hit1 = (cx, cy) => { const r = rect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObject(shoe, true).length > 0; };
  const hit = e => hit1(e.clientX, e.clientY);
  // grabbing forgives a near miss, so the thin heel and the toe are easy to catch
  const near = e => hit(e) || [[-14,0],[14,0],[0,-14],[0,14],[-10,-10],[10,10],[-10,10],[10,-10],[-7,0],[7,0],[0,-7],[0,7],[-22,0],[22,0],[0,-22],[0,22]].some(([a, b]) => hit1(e.clientX + a, e.clientY + b));
  // past the end of the range it gives a little, like a hand meeting resistance, and never further
  const soft = (v, lo, hi) => v > hi ? hi + (1 - Math.exp(-(v - hi) * 0.9)) * 0.35 : v < lo ? lo - (1 - Math.exp(-(lo - v) * 0.9)) * 0.35 : v;
  const begin = p => { drag = { x: p.clientX, y: p.clientY, y0: aim.y, p0: aim.p }; moved = false; if (window.getSelection) window.getSelection().removeAllRanges(); document.body.classList.add('shoe-grab'); };
  const follow = p => { const r = rect(), k = 7.5 / r.width;   // light to the touch: a small movement of the hand turns it
    aim.y = soft(drag.y0 + (p.clientX - drag.x) * k, -MAXY, MAXY); aim.p = soft(drag.p0 + (p.clientY - drag.y) * k, MINP, MAXP);
    if (Math.abs(p.clientX - drag.x) + Math.abs(p.clientY - drag.y) > 4) moved = true; };
  const onDown = e => { if (e.pointerType === 'touch' || !ready || !active() || !near(e)) return; begin(e); e.preventDefault(); };
  const onMove = e => {
    if (e.pointerType === 'touch') return;
    if (drag) { follow(e); return; }
    const r = rect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    hover = ready && u > 0.05 && u < 0.95 && v > 0.08 && v < 0.92 && active();
    document.body.classList.toggle('shoe-hover', hover && hit(e));
    // resting under the pointer it only leans a touch toward it
    aim.y = hover ? (u - 0.5) * 0.36 : 0; aim.p = hover ? (v - 0.5) * 0.2 : 0; };
  const onUp = () => { if (!drag) return; drag = null; letGo = performance.now(); document.body.classList.remove('shoe-grab');   // let go: it keeps its swing for a moment, then goes home
    if (moved) { const stop = e => { e.preventDefault(); e.stopPropagation(); }; document.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', stop, true), 400); } };
  document.addEventListener('selectstart', e => { if (drag) e.preventDefault(); }, true);
  document.addEventListener('pointerdown', onDown, true); window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') onUp(); }); window.addEventListener('pointercancel', e => { if (e.pointerType !== 'touch') onUp(); });
  // fingers: a touch that lands on the shoe turns it (and does not scroll the page); a touch anywhere else scrolls as usual
  document.addEventListener('touchstart', e => { if (e.touches.length !== 1 || !ready || !active()) return; const p = e.touches[0];
    if (!near({ clientX: p.clientX, clientY: p.clientY })) return; e.preventDefault(); begin(p); }, { passive: false, capture: true });
  document.addEventListener('touchmove', e => { if (!drag || !e.touches.length) return; e.preventDefault(); follow(e.touches[0]); }, { passive: false });
  document.addEventListener('touchend', e => { if (drag && !e.touches.length) onUp(); }); document.addEventListener('touchcancel', () => { if (drag) onUp(); });

  // ---- drawing ----
  let w = 0, h = 0;
  const frame = () => {
    requestAnimationFrame(frame);
    if (!ready || document.hidden || !active()) return;
    const r = rect(), dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return;   // off screen (zoomed elsewhere): draw nothing
    if (W > 0 && (Math.abs(W - w) > 2 || Math.abs(H - h) > 2)) { w = W; h = H; renderer.setSize(w, h, false); }
    // under the hand it follows smoothly; let go and it carries on a touch, then glides softly home with no wobble
    for (const a of ['y', 'p']) {
      if (drag) { const step = (aim[a] - ang[a]) * 0.55; vel[a] = step; ang[a] += step; }
      else if (letGo && performance.now() - letGo < 700) { vel[a] *= 0.9; ang[a] = soft(ang[a] + vel[a], a === 'y' ? -MAXY : MINP, a === 'y' ? MAXY : MAXP); }   // carries on with the hand's momentum
      else { if (letGo) { letGo = 0; aim.y = 0; aim.p = 0; } vel[a] = vel[a] * 0.72 + (aim[a] - ang[a]) * 0.022; ang[a] += vel[a]; } }
    rig.quaternion.setFromEuler(e3.set(-ang.p, ang.y, 0));
    shadow.material.opacity = 1 - 0.55 * Math.min(1, Math.abs(ang.p) / 1.2);
    renderer.render(scene, camera);
    if (!canvas.__shown) { canvas.__shown = true; requestAnimationFrame(() => solo ? canvas.parentNode.classList.add('on') : document.body.classList.add('sh3d')); }
  };
  requestAnimationFrame(frame);
  return canvas;
}

// start every shoe on the page: the one in the newspaper (once the newspaper is drawn) and any in the ordinary page
function start(){
  let waiting = false;
  for (const c of document.querySelectorAll('canvas.shoe-gl')) {
    if (c.__gl) continue;
    const solo = !c.closest('#stage'), im = solo ? c.parentNode.querySelector('img') : document.querySelector('#stage .shoe3d img');
    if (!im) { waiting = true; continue; }
    c.__gl = true;
    try { mount(c, im.src.replace(/shoe-(cut\.png|tex\.jpg)$/, 'shoe-tex.jpg'), solo); } catch (e) { console.warn('3D shoe unavailable', e); }   // if 3D cannot run, the photograph simply stays
  }
  return !waiting && !!document.querySelector('#stage canvas.shoe-gl, canvas.shoe-gl');
}
start(); let tries = 0; const iv = setInterval(() => { start(); if (++tries > 40 || (document.querySelector('#stage') ? document.querySelector('#stage canvas.shoe-gl') && document.querySelector('#stage canvas.shoe-gl').__gl : true)) clearInterval(iv); }, 300);
