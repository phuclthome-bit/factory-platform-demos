/* Design Hub — "Văn phòng 3D": PHÒNG THIẾT KẾ và XƯỞNG CNC tách riêng (vách kính ở giữa). Mỗi người một bàn làm việc,
 * nhân vật có tay khớp vai/khuỷu và CỬ ĐỘNG theo trạng thái: đang làm → gõ phím / di chuột / gật đầu nhìn màn hình;
 * chờ nhận việc → cầm điện thoại xem; rảnh → ngả lưng, xoay ghế, thỉnh thoảng vươn vai. Máy CNC chạy khi xưởng có người đang làm.
 * Màn hình hiện việc đang làm, ảnh HR Hub trên bảng tên, vòng màu dưới chân theo trạng thái. Bấm vào người → onPick(person).
 * three.js r128 tự host (vendor/), nạp khi mở lần đầu.
 * API: Office3D.mount(el, {people, onPick, dark, lang}) · Office3D.update(people) · Office3D.dispose() · Office3D.mounted()
 * person = {id, name, title, avatar, status: busy|offer|late|idle, zone: design|cnc, screen:{code,title,sub}, count, label} */
(function (root) {
  'use strict';
  const base = (() => { try { const s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^/]*$/, '') : ''; } catch (e) { return ''; } })();
  let loading = null;
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Không tải được ' + src)); document.head.appendChild(s); });
  function ensure() {
    if (root.THREE && root.THREE.OrbitControls) return Promise.resolve();
    if (!loading) loading = (root.THREE ? Promise.resolve() : loadScript(base + 'vendor/three.min.js')).then(() => root.THREE.OrbitControls ? 0 : loadScript(base + 'vendor/OrbitControls.js')).catch((e) => { loading = null; throw e; });
    return loading;
  }
  const STATUS = { busy: 0x22a06b, late: 0xd64545, offer: 0xe0a21b, idle: 0x9aa3b5, away: 0x5b6270 };
  const SHIRTS = [0x3b6fb6, 0x8a5cc2, 0x2f8f83, 0xb5651d, 0x4f6d7a, 0xa23b72, 0x5b7f2a, 0x2d5d9f, 0x9c4a33, 0x6d5acd, 0x37474f, 0x7b5e3b];
  const hash = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
  const hex = (c) => '#' + c.toString(16).padStart(6, '0');
  let S = null;

  /* ——— texture vẽ bằng canvas ——— */
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new root.THREE.CanvasTexture(c); t.anisotropy = 8; t.encoding = root.THREE.sRGBEncoding;
    if (rep) { t.wrapS = t.wrapT = root.THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  function wrapText(g, text, x, y, maxW, lh, maxLines) {
    const words = String(text || '').split(/\s+/); let line = '', n = 0;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (g.measureText(test).width > maxW && line) { if (n === maxLines - 1) { g.fillText(line + ' …', x, y + n * lh); return; } g.fillText(line, x, y + n * lh); n++; line = w; } else line = test;
    }
    if (line) g.fillText(line, x, y + n * lh);
  }
  const woodFloor = (dark) => canvasTex(1024, 1024, (g) => {
    const base = dark ? [74, 56, 40] : [176, 136, 92];
    for (let r = 0; r < 16; r++) for (let k = 0; k < 5; k++) {
      const off = (r % 2) * 128, x = k * 256 + off - 128, y = r * 64, v = ((r * 7 + k * 13) % 9) - 4;
      g.fillStyle = `rgb(${base[0] + v * 4},${base[1] + v * 3},${base[2] + v * 2})`; g.fillRect(x, y, 256, 64);
      g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2; g.strokeRect(x, y, 256, 64);
      g.strokeStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x, y + 8 + i * 11); g.bezierCurveTo(x + 80, y + 4 + i * 11, x + 170, y + 16 + i * 11, x + 256, y + 9 + i * 11); g.stroke(); }
    }
  }, [6, 6]);
  const epoxyFloor = (dark) => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = dark ? '#3a3f47' : '#a9afb6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, [5, 5]);
  const slatWall = (dark) => canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = dark ? '#2b1d14' : '#5b3a24'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { const v = (x / 32) % 3; g.fillStyle = v === 0 ? (dark ? '#3d2a1d' : '#7a5034') : v === 1 ? (dark ? '#36251a' : '#6e472e') : (dark ? '#412d1f' : '#82563a'); g.fillRect(x + 3, 0, 24, h); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + 3, 0, 3, h); }
  }, [4, 1]);
  const rugTex = (dark) => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = dark ? '#1f2633' : '#33405a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a25a'; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44); g.lineWidth = 3; g.strokeRect(44, 44, w - 88, h - 88);
    g.strokeStyle = 'rgba(201,162,90,.18)'; g.lineWidth = 2; for (let i = 80; i < w - 80; i += 32) { g.beginPath(); g.moveTo(i, 70); g.lineTo(i, h - 70); g.stroke(); }
  });
  function screenTex(p) {
    return canvasTex(512, 288, (g, w, h) => {
      if (p.status === 'away') { g.fillStyle = '#05070b'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.font = '22px sans-serif'; g.textAlign = 'center'; g.fillText('⏻', w / 2, h / 2 + 8); return; }
      const idle = p.status === 'idle';
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, idle ? '#1b2333' : '#0f2747'); bg.addColorStop(1, idle ? '#121826' : '#0b1b33'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      if (idle) { g.fillStyle = 'rgba(217,184,114,.55)'; g.font = '600 40px Georgia,serif'; g.textAlign = 'center'; g.fillText('Acme Marine', w / 2, h / 2 + 4); g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '20px sans-serif'; g.fillText(p.screen && p.screen.sub || '', w / 2, h / 2 + 40); return; }
      g.strokeStyle = 'rgba(120,170,255,.10)'; g.lineWidth = 1; for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = hex(STATUS[p.status]); g.fillRect(0, 0, w, 10);
      g.textAlign = 'left'; g.fillStyle = '#ffd38a'; g.font = '700 38px sans-serif'; g.fillText((p.screen && p.screen.code) || '', 22, 58);
      g.fillStyle = '#fff'; g.font = '600 28px sans-serif'; wrapText(g, p.screen && p.screen.title, 22, 104, w - 44, 34, 4);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '22px sans-serif'; g.fillText((p.screen && p.screen.sub) || '', 22, h - 20);
    });
  }
  function badgeTex(p, img) {
    return canvasTex(512, 160, (g, w, h) => {
      g.globalAlpha = p.status === 'away' ? 0.72 : 1; g.fillStyle = 'rgba(255,255,255,.95)'; const r = 30; g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
      g.strokeStyle = hex(STATUS[p.status]); g.lineWidth = 8; g.stroke();
      const cx = 80, cy = 80, rr = 60; g.save(); g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.closePath(); g.clip();
      if (img) { if (p.status === 'away') g.filter = 'grayscale(1)'; g.drawImage(img, cx - rr, cy - rr, rr * 2, rr * 2); g.filter = 'none'; } else { g.fillStyle = '#d9b872'; g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); g.fillStyle = '#1a1305'; g.font = '700 50px sans-serif'; g.textAlign = 'center'; g.fillText(initials(p.name), cx, cy + 18); }
      g.restore(); g.textAlign = 'left'; g.fillStyle = '#191d2b'; let fs = 40; g.font = '700 ' + fs + 'px sans-serif'; while (g.measureText(shortName(p.name)).width > 330 && fs > 24) { fs -= 2; g.font = '700 ' + fs + 'px sans-serif'; } g.fillText(shortName(p.name), 160, 70);
      const TONE = { trip: '#2c60bd', leave: '#b7791f', off: '#6b7280', warn: '#c2560c', resigned: '#9b2c2c' }[p.awayTone];
      if (TONE && p.label) { let f2 = 26; g.font = '700 ' + f2 + 'px sans-serif'; while (g.measureText(p.label).width > 316 && f2 > 17) { f2 -= 1; g.font = '700 ' + f2 + 'px sans-serif'; } const tw = Math.min(336, g.measureText(p.label).width + 28);
        g.globalAlpha = 1; g.fillStyle = TONE; g.beginPath(); g.moveTo(160 + 16, 84); g.arcTo(160 + tw, 84, 160 + tw, 136, 16); g.arcTo(160 + tw, 136, 160, 136, 16); g.arcTo(160, 136, 160, 84, 16); g.arcTo(160, 84, 160 + tw, 84, 16); g.fill(); g.fillStyle = '#fff'; g.fillText(p.label, 160 + 14, 118); }
      else { g.fillStyle = '#646e85'; g.font = '28px sans-serif'; g.fillText(p.label || '', 160, 118); }
      if (p.leaving) { const t = (root.__oLeaveTxt || 'Leaving') + ' ' + p.leaving.split('-').reverse().slice(0, 2).join('/'); g.font = '700 24px sans-serif'; const tw = g.measureText(t).width + 26; g.fillStyle = '#c53030'; g.beginPath(); g.moveTo(w - tw - 10 + 14, 6); g.arcTo(w - 10, 6, w - 10, 40, 14); g.arcTo(w - 10, 40, w - tw - 10, 40, 14); g.arcTo(w - tw - 10, 40, w - tw - 10, 6, 14); g.arcTo(w - tw - 10, 6, w - 10, 6, 14); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, w - 10 - tw / 2, 33); g.textAlign = 'left'; }
    });
  }
  const initials = (n) => { const a = String(n || '').trim().split(/\s+/); return ((a.length > 1 ? a[a.length - 2][0] : '') + (a[a.length - 1] || '?')[0]).toUpperCase(); };
  const shortName = (n) => { const a = String(n || '').trim().split(/\s+/); return a.length > 2 ? a.slice(-2).join(' ') : n; };
  const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

  /* ——— vật liệu & khối cơ bản ——— */
  const mat = (color, o) => new root.THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0.05 }, o || {}));
  function box(w, h, d, m, x, y, z, shadow = true) { const T = root.THREE; const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; return o; }
  function cyl(rt, rb, h, m, x, y, z, seg = 16) { const T = root.THREE; const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; return o; }

  function desk(dark) {
    const T = root.THREE, g = new T.Group(), top = mat(dark ? 0x4a3526 : 0xb48a5e, { roughness: 0.45 }), metal = mat(0x1f2227, { metalness: 0.7, roughness: 0.35 });
    g.add(box(2.2, 0.06, 1.1, top, 0, 0.76, 0));
    for (const x of [-1.0, 1.0]) g.add(box(0.06, 0.73, 0.9, metal, x, 0.365, 0));
    g.add(box(0.56, 0.02, 0.18, mat(0x16181c), 0.0, 0.8, 0.22)); g.add(box(0.11, 0.025, 0.16, mat(0x16181c), 0.52, 0.8, 0.24));
    g.add(box(0.1, 0.32, 0.1, metal, 0, 0.95, -0.3)); g.add(box(0.36, 0.02, 0.24, metal, 0, 0.8, -0.3));
    g.add(cyl(0.05, 0.045, 0.11, mat(0xf2efe8), -0.82, 0.85, 0.12));
    const lamp = new T.Group(); lamp.add(cyl(0.07, 0.09, 0.02, metal, 0, 0.8, 0)); lamp.add(cyl(0.012, 0.012, 0.42, metal, 0, 1.0, 0));
    lamp.add(cyl(0.04, 0.1, 0.1, mat(0xc9a25a, { metalness: 0.8, roughness: 0.25 }), 0.06, 1.2, 0)); lamp.position.set(0.88, 0, -0.35); g.add(lamp);
    return g;
  }
  function chair(color) {
    const T = root.THREE, g = new T.Group(), m = mat(color, { roughness: 0.55 }), metal = mat(0x2b2f36, { metalness: 0.6, roughness: 0.3 });
    g.add(box(0.56, 0.09, 0.56, m, 0, 0.5, 0)); g.add(box(0.56, 0.68, 0.08, m, 0, 0.88, 0.27));
    g.add(cyl(0.035, 0.035, 0.45, metal, 0, 0.24, 0, 10)); g.add(cyl(0.3, 0.3, 0.04, metal, 0, 0.03, 0, 5));
    return g;
  }
  /* nhân vật có khớp: vai → khuỷu → bàn tay (gõ phím / di chuột / cầm điện thoại / vươn vai) */
  function person(shirt, standing) {
    const T = root.THREE, g = new T.Group(), skin = mat(0xe7b996, { roughness: 0.6 }), cloth = mat(shirt, { roughness: 0.8 }), pants = mat(0x2e3440), hair = mat(0x1f1a17), shoes = mat(0x151515);
    const body = new T.Group(); body.position.y = standing ? 0.93 : 0.58; g.add(body);
    body.add(cyl(0.2, 0.24, 0.62, cloth, 0, 0.32, 0));
    const neck = new T.Group(); neck.position.set(0, 0.66, 0); body.add(neck);
    const head = new T.Mesh(new T.SphereGeometry(0.16, 22, 16), skin); head.position.y = 0.13; head.castShadow = true; neck.add(head);
    const hr = new T.Mesh(new T.SphereGeometry(0.168, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), hair); hr.position.y = 0.14; hr.rotation.x = 0.25; neck.add(hr);
    const arms = [];
    for (const s of [-1, 1]) {
      const sh = new T.Group(); sh.position.set(s * 0.27, 0.56, 0); body.add(sh);
      sh.add(cyl(0.055, 0.05, 0.32, cloth, 0, -0.16, 0, 10));
      const el = new T.Group(); el.position.set(0, -0.32, 0); sh.add(el);
      el.add(cyl(0.048, 0.042, 0.4, skin, 0, -0.2, 0, 10));
      const hand = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), skin); hand.position.set(0, -0.42, 0); el.add(hand);
      arms.push({ sh, el, s });
    }
    const legs = [];
    for (const s of [-1, 1]) {
      if (standing) { const hip = new T.Group(); hip.position.set(s * 0.1, 0.93, 0); hip.add(box(0.13, 0.9, 0.14, pants, 0, -0.45, 0)); hip.add(box(0.13, 0.07, 0.24, shoes, 0, -0.895, -0.05)); g.add(hip); legs.push(hip); }
      else { g.add(box(0.13, 0.13, 0.46, pants, s * 0.1, 0.6, -0.2)); g.add(box(0.12, 0.5, 0.12, pants, s * 0.1, 0.32, -0.42)); g.add(box(0.13, 0.07, 0.22, shoes, s * 0.1, 0.04, -0.48)); }
    }
    const block = box(0.16, 0.06, 0.1, mat(0x8a6a3a), 0, -0.47, -0.02); block.visible = false; arms[1].el.add(block);
    const phone = box(0.08, 0.14, 0.012, mat(0x111111, { metalness: 0.4 }), 0, -0.47, -0.03); phone.visible = false; arms[1].el.add(phone);
    const flash = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); flash.position.set(0, 0.05, -0.02); phone.add(flash);
    const parts = box(0.34, 0.05, 0.26, mat(0xd8c3a0, { roughness: 0.6 }), 0, 0.62, -0.32); parts.visible = false; body.add(parts);
    g.userData = { body, neck, arms, legs, phone, block, flash, parts, standing: !!standing };
    return g;
  }
  function plant(x, z, s = 1) {
    const T = root.THREE, g = new T.Group(); g.add(cyl(0.22 * s, 0.17 * s, 0.45 * s, mat(0xe8e2d6, { roughness: 0.4 }), 0, 0.225 * s, 0));
    const leaf = mat(0x2f6b3a, { roughness: 0.8 });
    for (let i = 0; i < 7; i++) { const m = new T.Mesh(new T.SphereGeometry((0.2 + (i % 3) * 0.05) * s, 10, 8), leaf); m.position.set(Math.cos(i) * 0.14 * s, (0.62 + (i % 4) * 0.17) * s, Math.sin(i * 1.7) * 0.14 * s); m.castShadow = true; g.add(m); }
    g.position.set(x, 0, z); return g;
  }
  function pendant(x, z, y) {
    const T = root.THREE, g = new T.Group(), brass = mat(0xc9a25a, { metalness: 0.85, roughness: 0.25, side: T.DoubleSide });
    g.add(cyl(0.006, 0.006, 0.5, mat(0x222222), 0, y - 0.25, 0, 6));
    const sh = new T.Mesh(new T.CylinderGeometry(0.12, 0.34, 0.22, 24, 1, true), brass); sh.position.y = y - 0.55; g.add(sh);
    const bulb = new T.Mesh(new T.CircleGeometry(0.3, 24), new T.MeshBasicMaterial({ color: 0xfff1cf })); bulb.rotation.x = Math.PI / 2; bulb.position.y = y - 0.65; g.add(bulb);
    g.position.set(x, 0, z); return g;
  }
  function sign(text, sub, color, w, h) {
    const T = root.THREE;
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ transparent: true, map: canvasTex(1024, 256, (g, cw) => {
      const gr = g.createLinearGradient(0, 0, cw, 0); gr.addColorStop(0, color[0]); gr.addColorStop(0.5, color[1]); gr.addColorStop(1, color[0]);
      g.fillStyle = gr; g.textAlign = 'center'; let fs = 96; do { g.font = `600 ${fs}px Georgia,"Times New Roman",serif`; fs -= 4; } while (g.measureText(text).width > cw - 60 && fs > 40); g.fillText(text, cw / 2, 120);
      if (sub) { g.font = '600 32px sans-serif'; g.fillStyle = color[1]; g.fillText(sub.split('').join(' '), cw / 2, 196); }
    }) }));
  }
  function cncMachine(dark) {
    const T = root.THREE, g = new T.Group(), body = mat(0xd9dde2, { metalness: 0.35, roughness: 0.4 }), orange = mat(0xf08a3c, { roughness: 0.45 }), black = mat(0x24272d);
    const stripe = canvasTex(256, 32, (c, w, h) => { for (let i = -2; i < 18; i++) { c.fillStyle = i % 2 ? '#111' : '#f2c400'; c.beginPath(); c.moveTo(i * 16, h); c.lineTo(i * 16 + 16, 0); c.lineTo(i * 16 + 32, 0); c.lineTo(i * 16 + 16, h); c.fill(); } }, [8, 1]);
    const ring = new T.Mesh(new T.PlaneGeometry(4.4, 3.2), new T.MeshBasicMaterial({ map: stripe })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.006; g.add(ring);
    const hole = new T.Mesh(new T.PlaneGeometry(4.0, 2.8), mat(dark ? 0x3a3f47 : 0xa9afb6)); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.008; hole.receiveShadow = true; g.add(hole);
    g.add(box(3.4, 0.9, 2.2, body, 0, 0.45, 0)); g.add(box(3.2, 0.05, 2.0, mat(0x9aa0a8, { metalness: 0.6 }), 0, 0.93, 0));
    g.add(box(2.4, 0.03, 1.4, mat(0xb8c2cc, { metalness: 0.5, roughness: 0.3 }), 0, 0.97, 0));
    const gantry = new T.Group(); g.add(gantry);
    gantry.add(box(0.15, 1.1, 0.25, orange, -1.5, 1.45, 0)); gantry.add(box(0.15, 1.1, 0.25, orange, 1.5, 1.45, 0)); gantry.add(box(3.15, 0.22, 0.3, orange, 0, 2.0, 0));
    const headG = new T.Group(); gantry.add(headG); headG.add(box(0.3, 0.55, 0.3, black, 0, 1.65, 0.05));
    const spindle = cyl(0.045, 0.02, 0.26, mat(0xc0c4ca, { metalness: 0.9, roughness: 0.2 }), 0, 1.25, 0.05, 10); headG.add(spindle);
    const spark = new T.PointLight(0x9fd0ff, 0, 1.8); spark.position.set(0, 1.05, 0.05); headG.add(spark);
    g.userData = { gantry, headG, spindle, spark };
    return g;
  }

  function workbench(dark) {
    const T = root.THREE, g = new T.Group(), wood = mat(dark ? 0x6b5236 : 0xa98457, { roughness: 0.75 }), metal = mat(0x2b2f36, { metalness: 0.6 });
    g.add(box(2.0, 0.08, 0.9, wood, 0, 0.9, 0)); for (const [x, z] of [[-0.92, -0.38], [0.92, -0.38], [-0.92, 0.38], [0.92, 0.38]]) g.add(box(0.07, 0.9, 0.07, metal, x, 0.45, z));
    g.add(box(1.1, 0.05, 0.55, mat(0xd8c3a0, { roughness: 0.6 }), 0, 0.965, 0)); // tấm chi tiết đang chà
    const dust = new T.Mesh(new T.CircleGeometry(0.5, 20), new T.MeshBasicMaterial({ color: 0xe9dcc2, transparent: true, opacity: 0.35 })); dust.rotation.x = -Math.PI / 2; dust.position.set(0.3, 0.011, 0.5); g.add(dust);
    g.add(box(0.5, 0.3, 0.35, mat(0x2f5d8a, { metalness: 0.3 }), -0.7, 1.09, -0.2)); // hộp giấy nhám
    return g;
  }
  function rack(flow, dark) { // kệ chờ lấy: mỗi phiếu đã cắt / chờ người lấy là một chồng tấm có thẻ mã
    const T = root.THREE, g = new T.Group(), metal = mat(dark ? 0x59606c : 0x7b828d, { metalness: 0.6, roughness: 0.4 }), shelf = mat(dark ? 0x6b5236 : 0xb08d5e, { roughness: 0.7 });
    for (const [x, z] of [[-1.05, -0.28], [1.05, -0.28], [-1.05, 0.28], [1.05, 0.28]]) g.add(box(0.06, 1.5, 0.06, metal, x, 0.75, z));
    for (const y of [0.35, 0.95]) g.add(box(2.2, 0.05, 0.62, shelf, 0, y, 0));
    const items = flow.rack.slice(0, 6), pal = [0xd8c3a0, 0xb9c6d3, 0xe0b48a, 0xc9d8b6, 0xd6b8d0, 0xe8d79a];
    items.forEach((it, i) => { const col = pal[hash(it.dept) % pal.length], sx = -0.7 + (i % 3) * 0.7, sy = i < 3 ? 0.38 : 0.98, n = Math.max(1, Math.min(5, it.qty || 1));
      const st = new T.Group(); st.position.set(sx, sy, 0); for (let k = 0; k < n; k++) st.add(box(0.5, 0.035, 0.42, mat(col, { roughness: 0.6 }), 0.01 * (k % 2), 0.02 + k * 0.04, 0));
      const tag = box(0.18, 0.1, 0.01, mat(0xc2560c), 0, 0.06, 0.215, false); st.add(tag); st.userData.tk = it.id; g.add(st); });
    const lines = items.length ? items.slice(0, 4).map((it) => `${it.id} · ${it.dept} ×${it.qty} — ${it.wait}`) : [];
    const h = 64 + Math.max(1, lines.length) * 44 + (flow.rack.length > 4 ? 40 : 0);
    const sign = new T.Sprite(new T.SpriteMaterial({ map: canvasTex(768, h, (c, w) => { c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.moveTo(24, 0); c.arcTo(w, 0, w, h, 24); c.arcTo(w, h, 0, h, 24); c.arcTo(0, h, 0, 0, 24); c.arcTo(0, 0, w, 0, 24); c.fill(); c.strokeStyle = '#c2560c'; c.lineWidth = 6; c.stroke();
      c.fillStyle = '#c2560c'; c.font = '700 34px sans-serif'; c.fillText('📦 ' + (items.length ? `${flow.title} (${flow.rack.length})` : flow.empty), 24, 46);
      c.fillStyle = '#191d2b'; c.font = '27px sans-serif'; lines.forEach((l, i) => { let t = l; while (c.measureText(t).width > w - 48 && t.length > 4) t = t.slice(0, -2); if (t !== l) t += '…'; c.fillText(t, 24, 92 + i * 44); });
      if (flow.rack.length > 4) { c.fillStyle = '#646e85'; c.fillText(`+${flow.rack.length - 4}`, 24, 92 + lines.length * 44); } }), depthTest: false, transparent: true }));
    sign.scale.set(3.3, 3.3 * h / 768, 1); sign.position.set(0, 1.85 + 1.65 * h / 768, 0); sign.renderOrder = 5; g.add(sign);
    return g;
  }
  function suitcase() { // vali công tác đặt trên bàn người đang đi công tác
    const T = root.THREE, g = new T.Group(); g.add(box(0.5, 0.34, 0.16, mat(0x6b3f23, { roughness: 0.5 }), 0, 0.2, 0)); g.add(box(0.2, 0.05, 0.05, mat(0x2b2f36, { metalness: 0.6 }), 0, 0.41, 0)); g.add(box(0.52, 0.03, 0.18, mat(0xc9a24a, { metalness: 0.5, roughness: 0.4 }), 0, 0.2, 0)); return g;
  }
  function packBox() { // thùng đồ của người đã nghỉ việc
    const T = root.THREE, g = new T.Group(); g.add(box(0.5, 0.3, 0.36, mat(0xc8a46a, { roughness: 0.85 }), 0, 0.15, 0)); g.add(box(0.52, 0.02, 0.06, mat(0xe6d3a4, { roughness: 0.7 }), 0, 0.31, 0)); return g;
  }
  function panel() { const T = root.THREE, g = new T.Group(); g.add(box(0.12, 1.2, 0.12, mat(0x2b2f36, { metalness: 0.6 }), 0, 0.6, 0)); const sc = box(0.6, 0.45, 0.08, mat(0x24272d), 0, 1.35, 0); sc.rotation.x = -0.3; g.add(sc);
    const disp = new T.Mesh(new T.PlaneGeometry(0.5, 0.33), new T.MeshBasicMaterial({ color: 0x3fb4ff })); disp.position.set(0, 1.36, 0.045); disp.rotation.x = -0.3; g.add(disp); return g; }

  /* ——— tường, sàn, vách kính: phòng thiết kế + xưởng CNC ——— */
  function buildRooms(R) {
    const T = root.THREE, dark = S.dark, grp = new T.Group(), H = 3.4;
    const plaster = mat(dark ? 0x262c38 : 0xf3efe7, { roughness: 0.95 }), brass = mat(0xc9a25a, { metalness: 0.85, roughness: 0.25 }), frame = mat(0x1b1d22, { metalness: 0.6, roughness: 0.35 });
    const D = R.z1 - R.z0, cz = (R.z0 + R.z1) / 2, W = R.c.x1 - R.d.x0, cx = (R.d.x0 + R.c.x1) / 2;
    const plane = (w, d, m, x, z, y = 0) => { const p = new T.Mesh(new T.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; return p; };
    const wf = woodFloor(dark); wf.repeat.set((R.d.x1 - R.d.x0) / 4, D / 4);
    grp.add(plane(R.d.x1 - R.d.x0, D, mat(0xffffff, { map: wf, roughness: 0.5, metalness: 0.05 }), (R.d.x0 + R.d.x1) / 2, cz));
    grp.add(plane(R.c.x1 - R.c.x0, D, mat(0xffffff, { map: epoxyFloor(dark), roughness: 0.35, metalness: 0.15 }), (R.c.x0 + R.c.x1) / 2, cz));
    grp.add(plane(200, 200, mat(dark ? 0x0c1018 : 0xd9d2c3, { roughness: 1 }), cx, cz, -0.01));
    grp.add(plane(R.d.x1 - R.d.x0 - 2.0, D - 3.0, mat(0xffffff, { map: rugTex(dark), roughness: 0.95 }), (R.d.x0 + R.d.x1) / 2, cz + 0.7, 0.004));
    // tường sau: ốp lam gỗ óc chó (2.3 m) + viền đồng + thạch cao phía trên
    const sw = slatWall(dark); sw.repeat.set(W / 2.4, 1);
    grp.add(box(W + 0.28, 2.3, 0.14, mat(0xffffff, { map: sw, roughness: 0.55 }), cx, 1.15, R.z0 - 0.07));
    grp.add(box(W + 0.28, H - 2.3, 0.12, plaster, cx, 2.3 + (H - 2.3) / 2, R.z0 - 0.08));
    grp.add(box(W + 0.28, 0.05, 0.18, brass, cx, 2.32, R.z0 - 0.02)); grp.add(box(W + 0.28, 0.06, 0.18, brass, cx, H, R.z0 - 0.02));
    // tường trái: cửa kính lớn nhìn ra ngoài (trời ban ngày / hoàng hôn)
    grp.add(box(0.14, H, D, plaster, R.d.x0 - 0.07, H / 2, cz));
    const sky = new T.MeshBasicMaterial({ map: canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, dark ? '#1c2a4a' : '#9cc6ee'); gr.addColorStop(0.7, dark ? '#33466f' : '#e7f1fb'); gr.addColorStop(1, dark ? '#6b5a6e' : '#fdf0dc'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) });
    const nWin = Math.max(2, Math.floor(D / 2.6)), ww = D / nWin;
    for (let i = 0; i < nWin; i++) { const z = R.z0 + (i + 0.5) * ww; const pane = new T.Mesh(new T.PlaneGeometry(ww - 0.4, 2.5), sky); pane.rotation.y = Math.PI / 2; pane.position.set(R.d.x0 + 0.006, 1.6, z); grp.add(pane);
      for (const dz of [-(ww - 0.4) / 2, (ww - 0.4) / 2]) grp.add(box(0.06, 2.6, 0.08, frame, R.d.x0 + 0.03, 1.6, z + dz));
      grp.add(box(0.06, 0.06, ww - 0.4, frame, R.d.x0 + 0.03, 2.88, z)); grp.add(box(0.06, 0.06, ww - 0.4, frame, R.d.x0 + 0.03, 0.33, z)); grp.add(box(0.04, 0.04, ww - 0.4, frame, R.d.x0 + 0.03, 1.9, z)); }
    // tường phải xưởng + chân tường
    grp.add(box(0.14, H, D, mat(dark ? 0x2a2f38 : 0xdfe3e8, { roughness: 0.9 }), R.c.x1 + 0.07, H / 2, cz));
    // vách kính ngăn 2 phòng (khung đen, chừa lối đi)
    const glass = new T.MeshStandardMaterial({ color: dark ? 0x7fa6d6 : 0xbcd6ee, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.3, depthWrite: false });
    const gx = R.split, door = 1.5, a0 = R.z0, b0 = R.z1 - door - 0.4, a1 = R.z1 - 0.4, b1 = R.z1;
    for (const [a, b] of [[a0, b0], [a1, b1]]) { if (b - a < 0.2) continue; const p = new T.Mesh(new T.BoxGeometry(0.03, H - 0.1, b - a), glass); p.position.set(gx, (H - 0.1) / 2, (a + b) / 2); p.renderOrder = 2; grp.add(p);
      grp.add(box(0.07, 0.07, b - a, frame, gx, H - 0.06, (a + b) / 2)); grp.add(box(0.07, 0.05, b - a, frame, gx, 0.025, (a + b) / 2));
      for (let z = a; z < b - 0.05; z += 1.5) grp.add(box(0.06, H - 0.1, 0.05, frame, gx, (H - 0.1) / 2, z)); grp.add(box(0.06, H - 0.1, 0.05, frame, gx, (H - 0.1) / 2, b)); }
    // biển tên mạ vàng / cam
    const s1 = sign('Acme Marine Design Studio', 'DESIGN & ENGINEERING', ['#a8792c', '#f6dc95'], Math.min(6, R.d.x1 - R.d.x0 - 1), 1.35); s1.position.set((R.d.x0 + R.d.x1) / 2, 2.88, R.z0 + 0.012); grp.add(s1);
    const s2 = sign('CNC Workshop', 'CUTTING · ROUTING', ['#c4621b', '#ffb36b'], Math.min(4, R.c.x1 - R.c.x0 - 1), 1.0); s2.position.set((R.c.x0 + R.c.x1) / 2, 2.88, R.z0 + 0.012); grp.add(s2);
    // đèn thả đồng phía trên khu bàn + cây xanh ở góc
    for (const p of R.lamps) grp.add(pendant(p[0], p[1], H + 0.2));
    grp.add(plant(R.d.x0 + 0.65, R.z0 + 0.6, 1.25)); grp.add(plant(R.d.x1 - 0.6, R.z0 + 0.6, 1.1)); grp.add(plant(R.d.x0 + 0.65, R.z1 - 0.7, 1));
    // xưởng: tủ đồ nghề đỏ, chồng tấm vật liệu
    const tool = mat(0xb23a2a, { metalness: 0.4, roughness: 0.4 }); grp.add(box(1.2, 1.1, 0.5, tool, R.c.x1 - 0.8, 0.55, R.z0 + 0.4)); for (let i = 0; i < 4; i++) grp.add(box(1.1, 0.02, 0.02, mat(0x222222), R.c.x1 - 0.8, 0.3 + i * 0.22, R.z0 + 0.66));
    for (let i = 0; i < 6; i++) grp.add(box(2.0, 0.04, 1.0, mat(i % 2 ? 0xc8ced4 : 0xb9a07a, { metalness: i % 2 ? 0.5 : 0, roughness: 0.5 }), R.c.x0 + 1.3, 0.04 + i * 0.045, R.z0 + 0.8));
    const l1 = new T.PointLight(0xffd9a0, dark ? 0.9 : 0.5, 20); l1.position.set((R.d.x0 + R.d.x1) / 2, 2.9, cz); grp.add(l1);
    const l2 = new T.PointLight(0xdfe9ff, dark ? 0.8 : 0.45, 14); l2.position.set((R.c.x0 + R.c.x1) / 2, 2.9, cz); grp.add(l2);
    return grp;
  }

  /* ——— dựng người + bàn ——— */
  async function build(people, flow) {
    const T = root.THREE, s = S; if (!s) return; flow = flow || s.flow || null; s.flow = flow;
    const old = s.world; if (old) { s.scene.remove(old); old.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); }); }
    const world = new T.Group(); s.world = world; s.pick = []; s.anim = []; s.machine = null;
    const top = people.filter((p) => p.top && p.zone !== 'cnc'), design = people.filter((p) => p.zone !== 'cnc' && !p.top), cnc = people.filter((p) => p.zone === 'cnc'), head = top.length ? 2.8 : 0;
    const dx = 3.3, dz = 3.6, cols = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(design.length * 1.3)))), rows = Math.max(1, Math.ceil(design.length / cols));
    const dW = cols * dx + 2.6, depth = Math.max(rows * dz + 3.4 + head, 9.6 + head), cW = Math.max(7.6, Math.max(1, cnc.length) * 3.0 + 1.6);
    const R = { z0: -depth / 2, z1: depth / 2, d: { x0: -(dW + cW) / 2 }, lamps: [] }; R.d.x1 = R.d.x0 + dW; R.split = R.d.x1; R.c = { x0: R.split, x1: R.split + cW };
    const spots = [];
    design.forEach((p, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, design.length - r * cols), c = i % cols; const x = R.d.x0 + 1.3 + dx / 2 + c * dx + (cols - inRow) * dx / 2, z = R.z0 + 2.4 + head + r * dz; spots.push([p, x, z]); R.lamps.push([x, z - 0.1]); });
    top.forEach((p, i) => spots.push([p, (R.d.x0 + R.d.x1) / 2 + i * 2.6, R.z0 + 1.75]));
    const ccx = (R.c.x0 + R.c.x1) / 2, cn = cnc.length;
    const cDesk = cnc.filter((p) => !p.role || p.role === 'desk'), mX = ccx + 0.6, mZ = R.z0 + 2.2;
    cDesk.forEach((p, i) => spots.push([p, R.c.x0 + 1.9 + i * 3.0, R.z1 - 2.5]));
    cnc.filter((p) => p.role === 'machine').forEach((p, i) => spots.push([p, mX - 1.2 - i * 1.0, mZ + 1.85]));
    cnc.filter((p) => p.role === 'sanding').forEach((p, i) => spots.push([p, R.c.x1 - 1.6, R.z1 - 2.3 - i * 2.2]));
    world.add(buildRooms(R));
    if (cn) { const m = cncMachine(s.dark); m.position.set(mX, 0, mZ); world.add(m); s.machine = m; const pn = panel(); pn.position.set(mX - 1.2, 0, mZ + 1.3); world.add(pn); }
    const rk = { x: ccx + 1.3, z: (R.z0 + R.z1) / 2 + 0.9 }; s.rackPos = rk;
    if (cn && flow) { const r = rack(flow, s.dark); r.position.set(rk.x, 0, rk.z); world.add(r); const first = flow.rack[0]; if (first) { r.traverse((o) => { o.userData.pid = 'tk:' + (o.userData.tk || o.parent && o.parent.userData.tk || first.id); }); s.pick.push(r); } }
    const imgs = await Promise.all(people.map((p) => loadImg(p.avatar)));
    for (const [p, x, z] of spots) {
      const idx = people.indexOf(p), st = new T.Group(), role = p.role || 'desk', away = p.status === 'away'; st.position.set(x, 0, z);
      let man = null, chairG = null, by = 0.95;
      if (role === 'desk') {
        if (p.top) { st.rotation.y = Math.PI; const dais = box(3.4, 0.1, 2.5, mat(s.dark ? 0x2b1f15 : 0x4a3322, { roughness: 0.45 }), 0, 0.05, 0.55); dais.receiveShadow = true; st.add(dais); const dk = desk(s.dark); dk.scale.x = 1.35; dk.position.y = 0.1; st.add(dk); const rim = box(3.5, 0.025, 2.6, mat(0xc9a24a, { metalness: 0.6, roughness: 0.35 }), 0, 0.1, 0.55); st.add(rim); }
        else st.add(desk(s.dark));
        if (p.awayKind === 'trip') { const sc = suitcase(); sc.position.set(-0.72, 0.8 + (p.top ? 0.1 : 0), 0.05); sc.rotation.y = 0.35; st.add(sc); }
        if (p.awayKind === 'resigned') { const bx = packBox(); bx.position.set(-0.55, 0.8, 0.05); bx.rotation.y = 0.3; st.add(bx); }
        const screen = new T.Mesh(new T.BoxGeometry(1.12, 0.66, 0.05), [mat(0x1d1f24), mat(0x1d1f24), mat(0x1d1f24), mat(0x1d1f24), new T.MeshBasicMaterial({ map: screenTex(p) }), mat(0x1d1f24)]);
        screen.position.set(0, 1.3 + (p.top ? 0.1 : 0), -0.32); screen.castShadow = true; st.add(screen);
        chairG = chair(s.dark ? 0x2f3644 : 0x3c4659); chairG.position.set(0, p.top ? 0.1 : 0, away ? 0.75 : 0.95); st.add(chairG);
        if (!away) { man = person(SHIRTS[hash(p.name) % SHIRTS.length], false); man.position.set(0, p.top ? 0.1 : 0, 0.98); st.add(man); }
      } else if (role === 'sanding') {
        st.add(workbench(s.dark)); by = 0.75;
        if (!away) { man = person(SHIRTS[hash(p.name) % SHIRTS.length], true); man.position.set(0, 0, 0.72); st.add(man); }
      } else { // đứng máy CNC: quay mặt về máy, cạnh bảng điều khiển
        by = 0.1; st.rotation.y = -0.35;
        if (!away) { man = person(SHIRTS[hash(p.name) % SHIRTS.length], true); man.position.set(0, 0, 0.1); st.add(man); }
      }
      const ring = new T.Mesh(new T.RingGeometry(0.62, 0.78, 48), new T.MeshBasicMaterial({ color: STATUS[p.status], transparent: true, opacity: 0.85, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.014, by); if (away) ring.material.opacity = 0.35; st.add(ring);
      const badge = new T.Sprite(new T.SpriteMaterial({ map: badgeTex(p, imgs[idx]), depthTest: false, transparent: true })); badge.scale.set(1.9, 0.6, 1); badge.position.set(0, 2.2, by); badge.renderOrder = 5; st.add(badge);
      if (p.count > 1) { const tag = new T.Sprite(new T.SpriteMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = '#c2560c'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 64px sans-serif'; g.textAlign = 'center'; g.fillText(String(p.count), 64, 86); }), depthTest: false, transparent: true })); tag.scale.set(0.38, 0.38, 1); tag.position.set(0.98, 2.45, by); tag.renderOrder = 6; st.add(tag); s.anim.tags = (s.anim.tags || []).concat(tag); }
      st.traverse((o) => { o.userData.pid = p.id; }); s.pick.push(st); world.add(st);
      s.anim.push({ man, chair: chairG, ring, badge, status: p.status, role, act: p.act || '', phase: (hash(p.name) % 1000) / 37, id: p.id, by });
    }
    if (cn && flow && flow.visitor) { // người được giao đi lấy: đi vào kệ, nhận hàng, mang đi
      const v = flow.visitor, st = new T.Group(), man = person(SHIRTS[hash(v.name) % SHIRTS.length], true); st.add(man);
      const vp = { name: v.name, label: v.label, status: 'busy' }, img = await loadImg(v.avatar);
      const badge = new T.Sprite(new T.SpriteMaterial({ map: badgeTex(vp, img), depthTest: false, transparent: true })); badge.scale.set(1.9, 0.6, 1); badge.position.set(0, 2.2, 0); badge.renderOrder = 5; st.add(badge);
      const ring = new T.Mesh(new T.RingGeometry(0.42, 0.52, 40), new T.MeshBasicMaterial({ color: STATUS.offer, transparent: true, opacity: 0.8, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.014; st.add(ring);
      st.traverse((o) => { o.userData.pid = 'tk:' + v.id; }); s.pick.push(st); world.add(st);
      s.anim.push({ man, ring, badge, status: 'busy', role: 'visitor', act: 'walk', phase: 0, id: 'tk:' + v.id, by: 0, st, path: { door: [rk.x - 1.6, R.z1 + 1.2], at: [rk.x - 0.25, rk.z + 0.75] } });
    }
    s.scene.add(world);
    const cncHere = cnc.some((p) => p.status !== 'away');
    s.cncBusy = flow ? cncHere && flow.cutting.length > 0 && !flow.photo : (cnc.some((p) => p.role === 'machine' && p.status !== 'away') || cnc.some((p) => (p.status === 'busy' || p.status === 'late') && p.role !== 'sanding'));
    if (!s.framed) {
      s.framed = true; const cam = s.camera, vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
      const sx = R.c.x1 - R.d.x0, sz = depth, dist = Math.max((sx / 2 + 0.9) / Math.tan(hf / 2), (sz / 2 + 1.0) / Math.tan(vf / 2)) * 1.12;
      const tg = new T.Vector3((R.d.x0 + R.c.x1) / 2, 0.5, 0.7), dir = new T.Vector3(0.03, 0.8, 0.62).normalize();
      s.controls.target.copy(tg); cam.position.copy(tg).add(dir.multiplyScalar(dist)); s.controls.update();
    }
  }

  /* ——— cử động ——— */
  const ease = (x) => x * x * (3 - 2 * x);
  function animate(a, t, hov) {
    a.ring.scale.setScalar(hov ? 1.18 : 1);
    a.badge.position.y = 2.2 + (hov ? 0.1 : 0) + 0.025 * Math.sin(t * 1.5 + a.phase);
    if (!a.man) return; // vắng: ghế trống
    const u = a.man.userData, L = u.arms[0], Rr = u.arms[1], ph = a.phase, st = a.status;
    if (a.role === 'visitor') return walkVisitor(a, t);
    if ((a.role === 'sanding' || a.role === 'machine') && a.act === 'idle') { // đứng chờ: tay buông, nhìn quanh
      u.block.visible = false; u.phone.visible = false; u.body.rotation.x = 0; u.neck.rotation.x = -0.05; u.neck.rotation.y = 0.5 * Math.sin(t * 0.35 + ph);
      for (const A of [L, Rr]) { A.sh.rotation.set(0.08 + 0.04 * Math.sin(t * 0.8 + ph), 0, A.s * 0.08); A.el.rotation.x = 0.15; A.el.rotation.z = 0; }
      a.ring.material.opacity = 0.7; return;
    }
    if (a.role === 'machine' && a.act === 'photo') { // giơ điện thoại chụp sản phẩm / chụp lúc giao, đèn flash mỗi vài giây
      u.block.visible = false; u.phone.visible = true; u.body.rotation.x = 0.02; u.neck.rotation.x = 0.05; u.neck.rotation.y = 0.15 * Math.sin(t * 0.5);
      Rr.sh.rotation.set(1.45 + 0.05 * Math.sin(t * 1.7), 0, 0.12); Rr.el.rotation.x = 0.35; Rr.el.rotation.z = 0;
      L.sh.rotation.set(1.35, 0, -0.35); L.el.rotation.x = 0.5; L.el.rotation.z = 0;
      const c = (t * 0.45 + ph) % 1; u.flash.material.opacity = c < 0.06 ? 1 - c / 0.06 : 0; u.flash.scale.setScalar(1 + 4 * (c < 0.06 ? c / 0.06 : 0));
      a.ring.material.opacity = 0.55 + 0.3 * Math.sin(t * 3 + ph); return;
    }
    if (a.role === 'sanding') { // chà nhám: hai tay đẩy khối nhám tới lui trên mặt bàn
      const k = Math.sin(t * 5.2 + ph); u.block.visible = true; u.phone.visible = false;
      u.body.rotation.x = -0.32 - 0.05 * k; u.neck.rotation.x = -0.35; u.neck.rotation.y = 0.05 * Math.sin(t * 0.7);
      Rr.sh.rotation.set(1.05 + 0.28 * k, 0, 0.1); Rr.el.rotation.x = 0.35 - 0.2 * k; Rr.el.rotation.z = 0;
      L.sh.rotation.set(1.0 + 0.24 * k, 0, -0.18); L.el.rotation.x = 0.45 - 0.18 * k; L.el.rotation.z = 0;
      a.man.position.x = 0.04 * Math.sin(t * 0.4 + ph); a.ring.material.opacity = 0.55 + 0.3 * Math.sin(t * 3 + ph); return;
    }
    if (a.role === 'machine') { // đứng máy: tay trái chống bảng điều khiển, tay phải bấm nút, mắt theo đầu cắt
      u.phone.visible = false; u.block.visible = false; u.body.rotation.x = -0.05;
      L.sh.rotation.set(0.85, 0, -0.25); L.el.rotation.x = 0.55; L.el.rotation.z = 0;
      const press = Math.max(0, Math.sin(t * 1.3 + ph)) ** 6; Rr.sh.rotation.set(0.95 + 0.15 * press, 0, 0.1); Rr.el.rotation.x = 0.7 - 0.3 * press; Rr.el.rotation.z = 0;
      u.neck.rotation.y = 0.45 + 0.35 * Math.sin(t * 0.9 + 1); u.neck.rotation.x = -0.1; a.ring.material.opacity = 0.55 + 0.3 * Math.sin(t * 3 + ph); return;
    }
    if (st === 'busy' || st === 'late') {
      const sp = st === 'late' ? 1.5 : 1, cyc = (t * 0.22 + ph) % 2, mouse = cyc > 1.3; // phần lớn thời gian gõ phím, thỉnh thoảng cầm chuột
      a.ring.material.opacity = 0.55 + 0.35 * Math.sin(t * 3 * sp + ph);
      u.body.rotation.x = -0.1; a.man.rotation.y = 0; a.chair.rotation.y = 0;
      u.neck.rotation.x = -0.15 + 0.05 * Math.sin(t * 1.1 + ph) + (mouse ? 0 : 0.03 * Math.sin(t * 6 + ph)); u.neck.rotation.y = mouse ? 0.16 : 0.1 * Math.sin(t * 0.37 + ph);
      L.sh.rotation.set(0.62, 0, -0.12); L.el.rotation.x = 1.02 + 0.15 * Math.max(0, Math.sin(t * 12.5 * sp + ph)); L.el.rotation.z = 0.05 * Math.sin(t * 3 + ph);
      if (!mouse) { Rr.sh.rotation.set(0.62, 0, 0.12); Rr.el.rotation.x = 1.02 + 0.15 * Math.max(0, Math.sin(t * 12.5 * sp + ph + 1.9)); Rr.el.rotation.z = 0; }
      else { Rr.sh.rotation.set(0.6 + 0.06 * Math.sin(t * 2.1 + ph), 0, 0.44 + 0.07 * Math.sin(t * 1.6 + ph)); Rr.el.rotation.x = 1.0 + 0.06 * Math.cos(t * 2.1 + ph); Rr.el.rotation.z = 0.04 * Math.sin(t * 3.3); L.el.rotation.x = 0.95; }
      u.phone.visible = false;
    } else if (st === 'offer') { // xem điện thoại: có việc mới được giao
      a.ring.material.opacity = 0.6 + 0.35 * Math.sin(t * 4 + ph);
      const turn = 0.25 + 0.05 * Math.sin(t * 0.7 + ph); u.body.rotation.x = 0.05; a.man.rotation.y = turn; a.chair.rotation.y = turn;
      Rr.sh.rotation.set(0.95, 0, 0.05); Rr.el.rotation.x = 1.85 + 0.05 * Math.sin(t * 2); Rr.el.rotation.z = 0; u.phone.visible = true;
      L.sh.rotation.set(0.35, 0, -0.1); L.el.rotation.x = 0.9 + 0.04 * Math.sin(t * 1.3);
      u.neck.rotation.x = 0.38 + 0.04 * Math.sin(t * 3 + ph); u.neck.rotation.y = 0;
    } else { // rảnh: ngả lưng, xoay ghế, thỉnh thoảng vươn vai
      a.ring.material.opacity = 0.75; u.phone.visible = false;
      const sway = 0.45 + 0.3 * Math.sin(t * 0.5 + ph); a.man.rotation.y = sway; a.chair.rotation.y = sway;
      u.body.rotation.x = 0.17; u.neck.rotation.x = -0.12; u.neck.rotation.y = 0.3 * Math.sin(t * 0.3 + ph);
      const cyc = (t * 0.11 + ph) % 1, k = cyc < 0.2 ? ease(Math.sin(cyc / 0.2 * Math.PI)) : 0;
      for (const A of [L, Rr]) { A.sh.rotation.set(0.25 - 2.9 * k, 0, A.s * (0.18 + 0.32 * k)); A.el.rotation.x = 0.9 * (1 - k) + 0.15 * k; A.el.rotation.z = 0; }
    }
  }

  function walkVisitor(a, t) { // chu kỳ 16 giây: đi vào (5s) → nhận hàng ở kệ (4s) → mang đi (5s) → khuất (2s)
    const u = a.man.userData, p = a.path, c = t % 16, [dx, dz] = p.door, [ax, az] = p.at, L = u.arms[0], Rr = u.arms[1];
    const walk = c < 5 || (c >= 9 && c < 14), k = c < 5 ? ease(c / 5) : c < 9 ? 1 : c < 14 ? 1 - ease((c - 9) / 5) : 0;
    a.st.visible = c < 14; a.st.position.set(dx + (ax - dx) * k, 0, dz + (az - dz) * k);
    const head = Math.atan2(ax - dx, az - dz); a.man.rotation.y = c < 5 ? head + Math.PI : c < 9 ? 0 : head; // mô hình nhìn về -z
    const sw = walk ? Math.sin(t * 7) : 0; u.legs.forEach((g, i) => { g.rotation.x = 0.45 * sw * (i ? -1 : 1); }); a.st.position.y = walk ? 0.03 * Math.abs(sw) : 0;
    const carry = c >= 7.5 && c < 14; u.parts.visible = carry; u.phone.visible = false; u.block.visible = false; u.body.rotation.x = c >= 5 && c < 7.5 ? -0.35 : 0;
    if (carry) for (const A of [L, Rr]) { A.sh.rotation.set(0.9, 0, A.s * 0.12); A.el.rotation.x = 0.9; A.el.rotation.z = 0; }
    else if (c >= 5 && c < 7.5) for (const A of [L, Rr]) { A.sh.rotation.set(1.2, 0, A.s * 0.1); A.el.rotation.x = 0.3; A.el.rotation.z = 0; }
    else { L.sh.rotation.set(-0.4 * sw, 0, -0.08); Rr.sh.rotation.set(0.4 * sw, 0, 0.08); L.el.rotation.x = Rr.el.rotation.x = 0.2; }
    u.neck.rotation.set(0, 0, 0); a.ring.material.opacity = 0.8;
  }

  async function mount(el, opts) {
    await ensure(); const T = root.THREE;
    if (S) dispose();
    const dark = !!opts.dark, lang = opts.lang || 'vi';
    const renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = dark ? 1.05 : 1.1;
    el.innerHTML = ''; el.appendChild(renderer.domElement);
    const scene = new T.Scene(); scene.background = new T.Color(dark ? 0x0d1119 : 0xe6e0d3); scene.fog = new T.Fog(scene.background, 36, 85);
    const camera = new T.PerspectiveCamera(40, 1, 0.1, 300);
    const controls = new T.OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI * 0.45; controls.minDistance = 3; controls.maxDistance = 55;
    scene.add(new T.HemisphereLight(0xfff8ec, dark ? 0x1d2230 : 0xcbbd9f, dark ? 0.5 : 0.65));
    const sun = new T.DirectionalLight(0xfff0d8, dark ? 0.5 : 0.85); sun.position.set(-12, 18, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004;
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 1, far: 70 }); scene.add(sun);
    S = { el, renderer, scene, camera, controls, dark, lang, onPick: opts.onPick, pick: [], anim: [], raf: 0, dead: false, hover: null };
    const size = () => { const r = el.getBoundingClientRect(); const w = Math.max(200, r.width), h = Math.max(200, r.height); renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix(); };
    S.ro = new ResizeObserver(size); S.ro.observe(el); size();
    const ray = new T.Raycaster(), mouse = new T.Vector2();
    const hit = (e) => { const r = renderer.domElement.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(S.pick, true)[0]; return h ? h.object.userData.pid : null; };
    let down = null;
    renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) { const id = hit(e); if (id != null && S.onPick) S.onPick(id); } down = null; });
    renderer.domElement.addEventListener('pointermove', (e) => { if (down) return; const id = hit(e); renderer.domElement.style.cursor = id != null ? 'pointer' : 'grab'; S.hover = id; });
    await build(opts.people || [], opts.flow || null);
    const clock = new T.Clock();
    const loop = () => {
      if (!S || S.dead) return; S.raf = requestAnimationFrame(loop);
      if (!el.offsetParent || document.hidden) return;
      const t = clock.getElapsedTime(); controls.update();
      for (const a of S.anim) animate(a, t, S.hover === a.id);
      const m = S.machine;
      if (m) { const u = m.userData; if (S.cncBusy) { u.gantry.position.z = 0.7 * Math.sin(t * 0.45); u.headG.position.x = 1.0 * Math.sin(t * 0.9 + 1); u.spindle.rotation.y += 0.9; u.spark.intensity = 0.7 + 0.6 * Math.random(); } else u.spark.intensity = 0; }
      renderer.render(scene, camera);
    };
    loop();
  }
  function update(people, flow) { if (S) build(people, flow); }
  function dispose() {
    if (!S) return; S.dead = true; cancelAnimationFrame(S.raf); try { S.ro.disconnect(); } catch (e) { /* */ }
    S.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
    S.renderer.dispose(); if (S.renderer.forceContextLoss) S.renderer.forceContextLoss(); S.el.innerHTML = ''; S = null;
  }
  root.Office3D = { mount, update, dispose, mounted: () => !!S, ensure, focus: (id, d) => { if (!S) return false; const o = S.pick.find((g) => g.children.some((c) => c.userData && c.userData.pid === id) || (g.userData && g.userData.pid === id)); if (!o) return false; const T = root.THREE, w = new T.Vector3(); o.getWorldPosition(w); S.controls.target.copy(w).setY(0.8); S.camera.position.copy(w).add(new T.Vector3(0, d || 4, (d || 4) * 1.1)); S.controls.update(); return true; } };
})(window);
