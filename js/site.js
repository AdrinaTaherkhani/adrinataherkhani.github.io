{
  const tr = document.documentElement.lang === 'tr';
  // ---- sound: the same old-mouse click as the home page, with a switch that is remembered ----
  let muted = false; try { muted = localStorage.getItem('adrina-muted') === '1'; } catch (e) {}
  let ac = null, nb = null, out = null, pt = '';
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = () => { if (!AC) return null; if (!ac) ac = new AC(); return ac; };
  const play = () => {
    const t = ac.currentTime;
    if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (!out) { const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 6; c.connect(ac.destination); out = c; }
    const bp = (at, fr, pk, du) => { const n = ac.createBufferSource(); n.buffer = nb;
      const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = 3;
      n.connect(f); f.connect(g); g.connect(out); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(pk, at + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, at + du); n.start(at); n.stop(at + du + 0.05); };
    bp(t, 2200, 0.45, 0.014); bp(t + 0.07, 1800, 0.25, 0.012);
  };
  let waking = false;
  const click = () => {
    if (muted) return;
    try { const a = ctx(); if (!a) return;
      // iPhone: wake the sound first, then play once it is running
      if (a.state !== 'running') { if (!waking) { waking = true; a.resume().then(() => { waking = false; if (a.state === 'running') play(); }).catch(() => { waking = false; }); } return; }
      play(); } catch (e) {}
  };
  // iPhone only allows sound to start inside a finished tap: unlock with one silent sample there
  const unlock = () => { try { if (muted) return; const a = ctx(); if (!a || a.state === 'running') return;
    const b = a.createBuffer(1, 1, 22050), s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.start(0); a.resume().catch(() => {}); } catch (e) {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && ac.state !== 'running') ac.resume().catch(() => {}); });
  if (!window.__LINKS) { // the home page plays its own sounds
    ['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, true));
    // a mouse clicks on press; a finger only on a real tap, so scrolling stays silent
    document.addEventListener('pointerdown', e => { pt = e.pointerType; if (pt === 'mouse') click(); }, true);
    document.addEventListener('click', () => { if (pt && pt !== 'mouse') click(); }, true);
  }
  for (const b of document.querySelectorAll('.snd')) {
    const paint = () => { b.textContent = muted ? b.dataset.off : b.dataset.on; b.setAttribute('aria-pressed', String(!muted)); };
    paint();
    b.addEventListener('click', () => { muted = !muted; try { localStorage.setItem('adrina-muted', muted ? '1' : '0'); } catch (e) {} paint(); });
  }

  // ---- skill bars fill when they come into view ----
  const bars = document.querySelectorAll('.bar');
  if (bars.length) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.4 });
      bars.forEach(b => io.observe(b));
    } else bars.forEach(b => b.classList.add('in'));
  }

  // ---- gallery lightbox ----
  const lb = document.querySelector('.lb');
  if (lb) {
    const items = [...document.querySelectorAll('.gph')];
    let cur = 0;
    const show = (i) => { cur = (i + items.length) % items.length; const f = items[cur];
      const img = lb.querySelector('img'); img.src = f.querySelector('img').src; img.alt = f.querySelector('img').alt;
      img.style.animation = 'none'; void img.offsetWidth; img.style.animation = '';
      lb.querySelector('.lb-c').textContent = f.querySelector('blockquote p').textContent + ' — ' + f.querySelector('blockquote footer').textContent; };
    // every photo whirls once, the tapped one last, then the photo opens
    const all = document.querySelectorAll('.enl'); let busy = false;
    all.forEach(b => b.addEventListener('click', () => { if (busy) return;
      const go = () => { busy = false; all.forEach(x => x.classList.remove('whirl')); show(+b.dataset.i); if (lb.showModal) lb.showModal(); else lb.setAttribute('open', ''); };
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
      busy = true; const others = [...all].filter(x => x !== b);
      others.concat(b).forEach((x, i) => { x.classList.remove('whirl'); void x.offsetWidth; x.style.animationDelay = (i * 30) + 'ms'; x.classList.add('whirl'); });
      setTimeout(go, 30 * others.length + 400); }));
    lb.querySelector('.lb-x').addEventListener('click', () => lb.close());
    lb.querySelector('.lb-p').addEventListener('click', () => show(cur - 1));
    lb.querySelector('.lb-n').addEventListener('click', () => show(cur + 1));
    lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });
  }

  // ---- contact form: checks the fields, then opens the visitor's e-mail app with the message ready ----
  const form = document.querySelector('.cform');
  if (form) {
    const msg = { name: tr ? 'Adınızı yazın.' : 'Enter your name.', mail: tr ? 'Geçerli bir e-posta adresi yazın.' : 'Enter a valid e-mail address.', msg: tr ? 'Mesajınızı yazın.' : 'Write your message.' };
    const set = (id, t) => { form.querySelector('#e-' + id).textContent = t; };
    form.querySelectorAll('input,textarea').forEach(el => el.addEventListener('input', () => { const k = { 'f-name': 'name', 'f-mail': 'mail', 'f-msg': 'msg' }[el.id]; if (k) set(k, ''); }));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const n = form.name.value.trim(), m = form.email.value.trim(), s = form.subject.value.trim(), x = form.message.value.trim();
      let ok = true;
      if (!n) { set('name', msg.name); ok = false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) { set('mail', msg.mail); ok = false; }
      if (!x) { set('msg', msg.msg); ok = false; }
      const st = form.querySelector('.fstatus');
      if (!ok) { st.textContent = ''; form.querySelector('.err:not(:empty)').previousElementSibling.focus(); return; }
      const body = x + '\n\n— ' + n + ' (' + m + ')';
      location.href = 'mailto:' + form.dataset.to + '?subject=' + encodeURIComponent(s || (tr ? 'Web sitesinden mesaj' : 'Message from the website')) + '&body=' + encodeURIComponent(body);
      st.textContent = tr ? 'E-posta uygulamanız mesaj hazır şekilde açılmalı. Açılmazsa doğrudan ' + form.dataset.to + ' adresine yazabilirsiniz.'
                          : 'Your e-mail app should open with the message ready. If it does not, write directly to ' + form.dataset.to + '.';
    });
  }

  // ---- home on a phone: a button to see the full newspaper spread instead ----
  const ts = document.querySelector('.tospread');
  if (ts) ts.addEventListener('click', () => { try { sessionStorage.setItem('adrina-spread', '1'); } catch (e) {} location.reload(); });

  // ---- the high-heel story: words grow under the cursor, like a magnifying glass ----
  const SC = [1.75, 1.38, 1.14];
  document.querySelectorAll('.mag').forEach(box => {
    const words = [];
    box.querySelectorAll('p').forEach(p => {
      const parts = p.textContent.split(/(\s+)/); p.textContent = ''; let first = p.classList.contains('dropcap');
      parts.forEach(t => { if (!t) return; if (first) { first = false; p.appendChild(document.createTextNode(t)); return; } if (/^\s+$/.test(t)) { p.appendChild(document.createTextNode(t)); return; }
        const s = document.createElement('span'); s.className = 'w'; s.textContent = t; p.appendChild(s); words.push(s); });
    });
    if (!matchMedia('(hover:hover)').matches) return;
    let cur = -1;
    const set = (i) => { if (i === cur) return; cur = i;
      words.forEach((w, k) => { const d = i < 0 ? 9 : Math.abs(k - i); w.style.transform = d < 3 ? 'scale(' + SC[d] + ')' : ''; w.style.zIndex = d < 3 ? 3 - d : ''; }); };
    words.forEach((w, k) => w.addEventListener('mouseenter', () => set(k)));
    box.addEventListener('mouseleave', () => set(-1));
  });

  // ---- blog: each post opens as one big circle; its four paragraphs sit in four quarters and the text turns ----
  const jr = document.querySelector('.jr'), jdata = document.getElementById('jdata');
  if (jr && jdata) {
    document.body.appendChild(jr); // out of the animated page so it covers the whole screen
    const POSTS = JSON.parse(jdata.textContent);
    const FAM = "'Bodoni Moda',serif", RR = 516, C = 520, G = 30;
    const meas = document.createElement('span');
    meas.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;line-height:1;font-family:' + FAM;
    document.body.appendChild(meas);
    const mw = {};
    const tw = (s, fs) => { const k = fs + '|' + s; if (mw[k] === undefined) { meas.style.fontSize = fs + 'px'; meas.textContent = s; mw[k] = meas.getBoundingClientRect().width * 1.004; } return mw[k]; };
    const fill = (toks, specs, fs, minFill) => { const sp = fs * 0.26, out = []; let n = 0;
      for (let li = 0; li < specs.length && n < toks.length; li++) { const L = specs[li], width = L.x1 - L.x0; const line = []; let sum = 0, nat = 0;
        while (n + line.length < toks.length) { const t = toks[n + line.length]; const nw = nat + (line.length ? sp : 0) + t.w; if (nw > width) break; line.push(t); sum += t.w; nat = nw; }
        if (!line.length) continue;
        const end = n + line.length >= toks.length; let gap = sp, x = L.x0;
        if (!end && line.length > 1 && nat >= width * minFill) gap = (width - sum) / (line.length - 1);
        line.forEach(t => { out.push({ s: t.s, x, y: L.y }); x += t.w + gap; }); n += line.length; }
      return { placed: out, left: toks.length - n }; };
    const mk = (p, fs, cap) => p.split(' ').map((w, wi) => { const s = (cap && wi === 0) ? w.slice(1) : w; return { s, w: tw(s, fs) }; }).filter(t => t.s);
    const quad = (fs, cap, mul) => { const lh = fs * (mul || 1.3), n = Math.floor((RR - G) / lh), specs = [];
      for (let k = 0; k < n; k++) { const yt = -G - (n - k) * lh, d = -yt, xm = Math.sqrt(Math.max(0, RR * RR - d * d)); if (xm - G < fs * 4) continue; specs.push({ x0: G, x1: xm - 2, y: yt }); }
      const capS = 3 * lh - 4; if (cap) for (let k = 0; k < 3 && k < specs.length; k++) specs[k].x0 += capS + 8; return { specs, lh, capS }; };
    const cache = {};
    const layout = (i) => { if (cache[i]) return cache[i]; const paras = POSTS[i].p.slice(0, 4); let fit = 12;
      for (let fs = 36; fs >= 12; fs -= 0.5) { let ok = true; paras.forEach((p, pi) => { if (ok && fill(mk(p, fs, pi === 0), quad(fs, pi === 0).specs, fs, 0.6).left > 0) ok = false; }); if (ok) { fit = fs; break; } }
      const words = []; let cap = null;
      paras.forEach((p, pi) => { let mul = 1.3; for (let m = 2.1; m >= 1.3; m -= 0.05) { if (fill(mk(p, fit, pi === 0), quad(fit, pi === 0, m).specs, fit, 0.6).left === 0) { mul = m; break; } }
        const Q = quad(fit, pi === 0, mul), r = fill(mk(p, fit, pi === 0), Q.specs, fit, 0.6), a = 90 * pi;
        if (pi === 0 && Q.specs[0]) cap = { l: p.charAt(0), x: C + G, y: C + Q.specs[0].y + 2, s: Math.round(Q.capS) };
        r.placed.forEach(w => { const yy = w.y + (Q.lh - fit) / 2; words.push({ s: w.s, x: C + w.x, y: C + yy, ox: -w.x, oy: -yy, a }); }); });
      return (cache[i] = { fit, words, cap }); };
    const layer = jr.querySelector('.jr-layer'), circ = jr.querySelector('.jr-circle');
    let big = 0, opener = null;
    const size = () => { const wide = innerWidth / innerHeight >= 1.25; const S = Math.floor(Math.min(innerWidth * (wide ? 0.6 : 0.92), innerHeight * (wide ? 0.88 : 0.66)));
      jr.style.setProperty('--S', S + 'px'); jr.style.setProperty('--k', S / 1040); };
    const open = async (i, btn) => {
      opener = btn; try { await document.fonts.load("400 20px 'Bodoni Moda'"); } catch (e) {}
      const L = layout(i); big = 0; size(); layer.style.transform = 'rotate(0deg)';
      layer.innerHTML = ''; layer.style.fontSize = L.fit + 'px';
      if (L.cap) { const c = document.createElement('span'); c.className = 'cap'; c.textContent = L.cap.l;
        Object.assign(c.style, { left: L.cap.x + 'px', top: L.cap.y + 'px', width: L.cap.s + 'px', height: L.cap.s + 'px', lineHeight: L.cap.s + 'px', fontSize: Math.round(L.cap.s * 0.8) + 'px' }); layer.appendChild(c); }
      const frag = document.createDocumentFragment();
      L.words.forEach(w => { const s = document.createElement('span'); s.textContent = w.s;
        s.style.cssText = 'left:' + w.x.toFixed(1) + 'px;top:' + w.y.toFixed(1) + 'px;transform-origin:' + w.ox.toFixed(1) + 'px ' + w.oy.toFixed(1) + 'px;transform:rotate(' + w.a + 'deg)'; frag.appendChild(s); });
      layer.appendChild(frag);
      jr.querySelector('.jr-title').textContent = POSTS[i].t;
      jr.querySelector('.jr-read').setAttribute('href', '#post-' + (i + 1));
      circ.style.animation = 'none'; void circ.offsetWidth; circ.style.animation = '';
      jr.hidden = false; document.documentElement.style.overflow = 'hidden'; jr.querySelector('.jr-turn').focus();
    };
    const close = () => { jr.hidden = true; document.documentElement.style.overflow = ''; if (opener) opener.focus(); };
    const turn = (d) => { big += d; layer.style.transform = 'rotate(' + (-90 * big) + 'deg)'; };
    document.querySelectorAll('.jc').forEach(b => b.addEventListener('click', () => open(+b.dataset.i, b)));
    jr.querySelector('.jr-turn').addEventListener('click', () => turn(1));
    jr.querySelector('.jr-x').addEventListener('click', close);
    jr.querySelector('.jr-back').addEventListener('click', close);
    jr.querySelector('.jr-read').addEventListener('click', () => close());
    addEventListener('keydown', e => { if (jr.hidden) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); });
    addEventListener('resize', () => { if (!jr.hidden) size(); });
  }

  // ---- letter: on the home page, tapping the contact column (not the address links) opens a letter to write ----
  if (window.__LINKS && document.getElementById('tpl')) {
    const TO = 'adrinataherkhani2008@gmail.com';
    const T = tr ? { k:'Yazışma', h:'Adrina’ya bir mektup', d:'Antalya', n:'Ad soyad', m:'E-posta', s:'Konu', dear:'Sevgili Adrina,', send:'Mektubu gönder →', close:'Kapat ✕', e1:'Adınızı yazın.', e2:'Geçerli bir e-posta adresi yazın.', e3:'Mesajınızı yazın.', ok:'E-posta uygulamanız mektup hazır şekilde açılmalı. Açılmazsa doğrudan ' + TO + ' adresine yazabilirsiniz.', subj:'Web sitesinden bir mektup' }
                 : { k:'Correspondence', h:'A letter to Adrina', d:'Antalya', n:'Full name', m:'E-mail', s:'Subject', dear:'Dear Adrina,', send:'Send the letter →', close:'Close ✕', e1:'Enter your name.', e2:'Enter a valid e-mail address.', e3:'Write your message.', ok:'Your e-mail app should open with the letter ready. If it does not, write directly to ' + TO + '.', subj:'A letter from the website' };
    const date = new Date().toLocaleDateString(tr ? 'tr-TR' : 'en-GB', { day:'numeric', month:'long', year:'numeric' });
    const box = document.createElement('div'); box.className = 'letter'; box.hidden = true;
    box.innerHTML = '<div class="lt-back"></div><form class="lt-card" role="dialog" aria-modal="true" aria-labelledby="lt-h" novalidate>'
      + '<button type="button" class="lt-x">' + T.close + '</button><div class="lt-k"><span>' + T.k + '</span><i></i></div>'
      + '<h2 class="lt-h" id="lt-h">' + T.h + '</h2><p class="lt-d">' + T.d + ' · ' + date + '</p>'
      + '<label for="lt-n">' + T.n + '</label><input id="lt-n" name="name" autocomplete="name" required><span class="lt-err" id="lt-en"></span>'
      + '<label for="lt-m">' + T.m + '</label><input id="lt-m" name="email" type="email" autocomplete="email" required><span class="lt-err" id="lt-em"></span>'
      + '<label for="lt-s">' + T.s + '</label><input id="lt-s" name="subject">'
      + '<label for="lt-x" class="lt-dear">' + T.dear + '</label><textarea id="lt-x" name="message" rows="5" required></textarea><span class="lt-err" id="lt-ex"></span>'
      + '<div class="lt-row"><button type="submit" class="lt-send">' + T.send + '</button></div><p class="lt-st" role="status"></p></form>';
    document.body.appendChild(box);
    const form = box.querySelector('form'), st = box.querySelector('.lt-st'); let back = null;
    const open = () => { back = document.activeElement; st.textContent = ''; box.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('on'))); setTimeout(() => form.name.focus({ preventScroll:true }), 300); };
    const close = () => { box.classList.remove('on'); setTimeout(() => { box.hidden = true; }, 380); if (back && back.focus) back.focus({ preventScroll:true }); };
    box.querySelector('.lt-back').addEventListener('click', close);
    box.querySelector('.lt-x').addEventListener('click', close);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { e.stopImmediatePropagation(); close(); } }, true);
    form.querySelectorAll('input,textarea').forEach(el => el.addEventListener('input', () => { const s = box.querySelector('#lt-e' + el.id.slice(3)); if (s) s.textContent = ''; }));
    form.addEventListener('submit', e => { e.preventDefault();
      const n = form.name.value.trim(), m = form.email.value.trim(), s = form.subject.value.trim(), x = form.message.value.trim(); let first = null;
      const err = (id, msg, el) => { box.querySelector('#lt-e' + id).textContent = msg; first = first || el; };
      if (!n) err('n', T.e1, form.name); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) err('m', T.e2, form.email); if (!x) err('x', T.e3, form.message);
      if (first) { first.focus(); return; }
      location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(s || T.subj) + '&body=' + encodeURIComponent(T.dear + '\n\n' + x + '\n\n— ' + n + ' (' + m + ')');
      st.textContent = T.ok; });
    // the whole contact column (and the contact part on a phone) is the way in; only the e-mail, GitHub and Instagram links keep their own job
    document.addEventListener('click', e => { const z = e.target.closest && e.target.closest('.zc, .ed-contact'); if (!z) return;
      const a = e.target.closest('a'); if (a && !a.classList.contains('zc-cta') && !a.matches('.ed-contact .btn')) return;
      e.preventDefault(); e.stopPropagation(); open(); }, true);
  }

  // ---- blog records: with the mouse on one, the motor winds it up to 33 1/3; grab it to turn it faster, slower or backwards.
  //      let go and the motor brings it back to speed; move away and it winds down ----
  {
    const discs = [...document.querySelectorAll('.jc:not(.mini)')].map(b => ({ b, disc: b.querySelector('.jc-disc'), a: 0, v: 0 })).filter(x => x.disc);
    if (discs.length) {
      const RPM = 360 * (100 / 3) / 60 / 60, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let over = null, d = null, block = false;
      const ang = (e, r) => Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
      const find = el => discs.find(x => el && x.b.contains(el)) || null;
      window.addEventListener('mousemove', e => { over = find(e.target); }, { passive: true });
      document.addEventListener('mouseleave', () => { over = null; });
      document.addEventListener('focusin', e => { over = find(e.target); });
      document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && !matchMedia('(hover:hover)').matches) return; const x = find(e.target); if (!x) return;
        const r = x.disc.getBoundingClientRect(); d = { x, r, a: ang(e, r), moved: 0, t: performance.now() }; });
      const move = e => { if (!d) return; const a = ang(e, d.r); let da = a - d.a; if (da > 180) da -= 360; if (da < -180) da += 360;
        const now = performance.now(), dt = Math.max(8, now - d.t); d.a = a; d.t = now; d.x.a += da; d.moved += Math.abs(da);
        d.x.v = d.x.v * 0.4 + (da * 16 / dt) * 0.6; if (d.moved > 6) d.x.b.classList.add('grab'); };
      window.addEventListener('pointermove', move, { passive: true });
      const end = () => { if (!d) return; const { x } = d; block = d.moved > 6; x.b.classList.remove('grab'); if (performance.now() - d.t > 90) x.v *= 0.2; d = null; };
      window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
      // phones: a record plays while it is on screen, and a finger can spin it (a plain tap still opens it)
      if (!matchMedia('(hover:hover)').matches) {
        const io = new IntersectionObserver(es => es.forEach(en => { const x = discs.find(x => x.b === en.target); if (x) x.vis = en.intersectionRatio > 0.6; }), { threshold: [0, 0.6, 1] });
        discs.forEach(x => io.observe(x.b));
        document.addEventListener('touchstart', e => { const x = discs.find(x => x.b.contains(e.target)); if (!x || e.touches.length !== 1) return; e.preventDefault();
          const r = x.disc.getBoundingClientRect(); d = { x, r, a: ang(e.touches[0], r), moved: 0, t: performance.now() }; }, { passive: false, capture: true });
        document.addEventListener('touchmove', e => { if (!d || !e.touches.length) return; e.preventDefault(); move(e.touches[0]); }, { passive: false });
        document.addEventListener('touchend', () => { if (!d) return; const x = d.x, tap = d.moved <= 6; end(); block = false; if (tap) x.b.click(); });
      }
      (function tick(){
        for (const x of discs) {
          if (!(d && d.x === x)) { if ((over === x || x.vis) && !calm) x.v += (RPM - x.v) * 0.035; else { x.v *= 0.965; if (Math.abs(x.v) < 0.01) x.v = 0; } x.a += x.v; }
          const s = (x.a % 360).toFixed(2) + 'deg'; if (x.disc.style.getPropertyValue('--spin') !== s) x.disc.style.setProperty('--spin', s);
        }
        requestAnimationFrame(tick);
      })();
      // a turn is not a tap: after turning a record, do not open it
      document.addEventListener('click', e => { if (block && e.target.closest && e.target.closest('.jc')) { e.preventDefault(); e.stopImmediatePropagation(); } block = false; }, true);
    }
  }

  // ---- blog on the phone page: small gramophones. A record plays while it is on screen (or under the mouse);
  //      a finger can spin it any way, and a plain tap still opens the post ----
  {
    const recs = [...document.querySelectorAll('.gmini')].map(g => ({ g, r: g.querySelector('.rec'), a: 0, v: 0, vis: false, hov: false })).filter(x => x.r);
    if (recs.length) {
      const RPM = 360 * (100 / 3) / 60 / 60, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let d = null;
      const io = new IntersectionObserver(es => es.forEach(en => { const x = recs.find(x => x.g === en.target); if (x) x.vis = en.intersectionRatio > 0.6; }), { threshold: [0, 0.6, 1] });
      recs.forEach(x => { io.observe(x.g); x.g.addEventListener('mouseenter', () => { x.hov = true; }); x.g.addEventListener('mouseleave', () => { x.hov = false; }); });
      const ang = (p, r) => Math.atan2(p.clientY - (r.top + r.height / 2), p.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
      const begin = (x, p) => { const r = x.r.getBoundingClientRect(); d = { x, r, a: ang(p, r), moved: 0, t: performance.now() }; };
      const move = p => { const a = ang(p, d.r); let da = a - d.a; if (da > 180) da -= 360; if (da < -180) da += 360; const now = performance.now(), dt = Math.max(8, now - d.t);
        d.a = a; d.t = now; d.x.a += da; d.moved += Math.abs(da); d.x.v = d.x.v * 0.4 + (da * 16 / dt) * 0.6; };
      const end = () => { const x = d.x, tap = d.moved <= 6; if (performance.now() - d.t > 90) x.v *= 0.2; d = null; return { x, tap }; };
      document.addEventListener('touchstart', e => { const x = recs.find(x => x.r.contains(e.target)); if (!x || e.touches.length !== 1) return; e.preventDefault(); begin(x, e.touches[0]); }, { passive: false, capture: true });
      document.addEventListener('touchmove', e => { if (!d || !e.touches.length) return; e.preventDefault(); move(e.touches[0]); }, { passive: false });
      document.addEventListener('touchend', () => { if (!d) return; const { x, tap } = end(); if (tap) { const a = x.g.closest('a'); if (a) a.click(); } });
      document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; const x = recs.find(x => x.r.contains(e.target)); if (x) { e.preventDefault(); begin(x, e); } });
      window.addEventListener('pointermove', e => { if (d && e.pointerType === 'mouse') move(e); });
      let block = false; window.addEventListener('pointerup', e => { if (d && e.pointerType === 'mouse') block = !end().tap; });
      document.addEventListener('click', e => { if (block && e.target.closest && e.target.closest('.gmini')) { e.preventDefault(); e.stopPropagation(); } block = false; }, true);
      (function tick(){
        for (const x of recs) {
          const play = (x.vis || x.hov) && !calm; x.g.classList.toggle('on', play);
          if (!(d && d.x === x)) { if (play) x.v += (RPM - x.v) * 0.035; else { x.v *= 0.965; if (Math.abs(x.v) < 0.01) x.v = 0; } x.a += x.v; }
          const s = (x.a % 360).toFixed(2) + 'deg'; if (x.r.style.getPropertyValue('--spin') !== s) x.r.style.setProperty('--spin', s);
        }
        requestAnimationFrame(tick);
      })();
    }
  }

  // ---- gallery on the phone page: tap a photo and it opens in the middle of the screen over the blurred page;
  //      the photos whirl past, then land on the one tapped. Tap the left or right half to turn, or swipe ----
  {
    const links = [...document.querySelectorAll('.ed-gal a')];
    if (links.length) {
      const items = links.map(a => { const im = a.querySelector('img'), s = a.querySelector('span'); return { src: im.src, q: s ? s.textContent : '' }; }), N = items.length;
      const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
      const box = document.createElement('div'); box.className = 'pv'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
      box.innerHTML = '<div class="pv-back"></div><div class="pv-stage">' + items.map(it => '<figure class="pv-card"><img src="' + it.src + '" alt=""></figure>').join('') + '</div>'
        + '<p class="pv-q" aria-live="polite"></p><p class="pv-n"></p>'
        + '<button type="button" class="pv-h pv-l" aria-label="' + (tr ? 'Önceki fotoğraf' : 'Previous photograph') + '"></button>'
        + '<button type="button" class="pv-h pv-r" aria-label="' + (tr ? 'Sonraki fotoğraf' : 'Next photograph') + '"></button>'
        + '<button type="button" class="pv-x">' + (tr ? 'Kapat ✕' : 'Close ✕') + '</button>';
      document.body.appendChild(box);
      const cards = [...box.querySelectorAll('.pv-card')]; let cur = 0, busy = false, back = null;
      const place = () => { cards.forEach((c, i) => { let k = i - cur; if (k > N / 2) k -= N; if (k < -N / 2) k += N; const a = Math.abs(k);
          c.style.transform = 'translate(-50%,-50%) translateX(' + (k * 62) + '%) translateZ(' + (-a * 220) + 'px) rotateY(' + (-k * 48) + 'deg)';
          c.style.opacity = a > 1 ? 0 : (a === 1 ? 0.6 : 1); c.style.zIndex = 10 - a; });
        box.querySelector('.pv-q').textContent = items[cur].q; box.querySelector('.pv-n').textContent = ROM[cur] + ' / ' + ROM[N - 1]; };
      const step = s => { if (busy) return; cur = (cur + s + N) % N; place(); };
      const open = i => { back = document.activeElement; box.hidden = false; document.documentElement.style.overflow = 'hidden';
        requestAnimationFrame(() => box.classList.add('on'));
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cur = i; place(); return; }
        busy = true; box.classList.add('whirl'); let k = 1; cur = (i + k) % N; place();
        const iv = setInterval(() => { k++; if (k < N) { cur = (i + k) % N; place(); } else { clearInterval(iv); box.classList.remove('whirl'); cur = i; place(); setTimeout(() => { busy = false; }, 450); } }, 80); };
      const close = () => { box.classList.remove('on'); document.documentElement.style.overflow = ''; setTimeout(() => { box.hidden = true; }, 350); if (back && back.focus) back.focus({ preventScroll: true }); };
      links.forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); open(i); }));
      box.querySelector('.pv-l').addEventListener('click', () => step(-1));
      box.querySelector('.pv-r').addEventListener('click', () => step(1));
      box.querySelector('.pv-x').addEventListener('click', close);
      let sx = null; box.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
      box.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) { e.preventDefault(); step(dx < 0 ? 1 : -1); } });
      document.addEventListener('keydown', e => { if (box.hidden) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); });
    }
  }

  // ---- the big C gives one shake when it comes into view, and again when tapped ----
  {
    const cs = document.querySelectorAll('.bigc');
    if (cs.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const shake = c => { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); };
      cs.forEach(c => c.addEventListener('animationend', () => c.classList.remove('shake')));
      const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) shake(en.target); }), { threshold: 0.6 });
      cs.forEach(c => io.observe(c));
      document.addEventListener('touchstart', e => { const c = e.target.closest && e.target.closest('.bigc'); if (c) shake(c); }, { passive: true });
    }
  }
}
