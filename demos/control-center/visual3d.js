/* Bản đồ 3D "công ty số": mỗi agent là một robot có tên, đứng trong phòng/khu của mình.
   Cần three.min.js (r128) + OrbitControls.js nạp trước. API: VZ3D.create(host, {agents, onSelect, onHover, onFail}) */
(function () {
  "use strict";
  const COL = { front: 0x22d3ee, hubs: 0x818cf8, ai: 0xf472b6, guard: 0x34d399 };
  const STATE = { healthy: 0x34d399, degraded: 0xfbbf24, down: 0xfb7185, unknown: 0x94a3b8, static: 0x818cf8 };
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");

  // Bố cục (đơn vị ~ mét). Camera nhìn từ phía Nam (+z) xuống.
  const ZONES = {
    front: { cx: -20, cz: 13, w: 22, d: 14 },
    guard: { cx: 16, cz: 13, w: 24, d: 14 },
    hubs: { cx: -8, cz: -9, w: 44, d: 22 },
    ai: { cx: 27, cz: -9, w: 16, d: 22 },
  };
  const HUB_X = [-24.5, -13.5, -2.5, 8.5], HUB_Z = [-14.5, -3.5];
  const POS = {
    zalo: [-26, 14.5], mobile: [-20, 14.5], portal: [-14, 14.5],
    hr: [HUB_X[0] + 1.5, HUB_Z[0] + 1.4], design: [HUB_X[1] + 1.5, HUB_Z[0] + 1.4], qc: [HUB_X[2] + 1.5, HUB_Z[0] + 1.4],
    cid: [HUB_X[0] + 1.5, HUB_Z[1] + 1.4], mes: [HUB_X[1] + 1.5, HUB_Z[1] + 1.4], know: [HUB_X[2] + 1.5, HUB_Z[1] + 1.4], hse: [HUB_X[3] + 1.5, HUB_Z[0] + 1.4],
    ocr: [24, -15], trans: [24, -9], gemini: [24, -3],
    nginx: [3.6, 22.4], aegis: [4.6, 16.8], veil: [27.4, 16.8], logs: [9, 11], heal: [16, 11], bell: [23, 11], vault: [12.5, 16.8], cc: [20, 16.8],
  };
  const ROOMS = [["hr", 0, 0], ["design", 1, 0], ["qc", 2, 0], ["hse", 3, 0], ["cid", 0, 1], ["mes", 1, 1], ["know", 2, 1]];
  const CAM_HOME = { p: [4, 38, 60], t: [4, 0, 8] };
  const FOCUS = {
    all: CAM_HOME,
    front: { p: [-20, 20, 36], t: [-20, 1, 11] },
    hubs: { p: [-8, 30, 22], t: [-8, 1, -8] },
    ai: { p: [36, 22, 14], t: [27, 1, -8] },
    guard: { p: [16, 22, 34], t: [16, 1, 13] },
  };

  function create(host, cfg) {
    if (!window.THREE || !THREE.OrbitControls) { cfg.onFail && cfg.onFail("three"); return null; }
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); }
    catch (e) { cfg.onFail && cfg.onFail("webgl"); return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);
    renderer.domElement.className = "vz3d-canvas";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 400);
    camera.position.set(...CAM_HOME.p);
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAM_HOME.t);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.minDistance = 16; controls.maxDistance = 190; controls.maxPolarAngle = Math.PI * 0.47;
    controls.autoRotate = true; controls.autoRotateSpeed = 0.35;
    controls.update();

    // ---------- ánh sáng ----------
    scene.add(new THREE.HemisphereLight(0xa8c4ff, 0x0b1426, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 0.85);
    sun.position.set(-26, 54, 34); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 50, bottom: -50, near: 10, far: 150 });
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const pl = (c, x, y, z, i, d) => { const l = new THREE.PointLight(c, i, d); l.position.set(x, y, z); scene.add(l); };
    pl(0x22d3ee, -2.5, 6, 22, 0.9, 34); pl(0xf472b6, 27, 8, -9, 0.9, 30); pl(0x34d399, 16, 7, 14, 0.7, 30); pl(0x818cf8, -8, 9, -9, 0.7, 40);

    // ---------- tiện ích ----------
    const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.2 }, o || {}));
    const mesh = (g, m, x, y, z, cast) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = cast !== false; o.receiveShadow = true; return o; };
    function glowTex() {
      const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
    }
    const GLOW = glowTex();
    function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
    function labelTex(line1, line2, color, stateCol) {
      const c = document.createElement("canvas"); c.width = 560; c.height = 176; const x = c.getContext("2d");
      rr(x, 6, 6, 548, 164, 34); x.fillStyle = "rgba(5,14,30,.88)"; x.fill(); x.lineWidth = 4; x.strokeStyle = hex(color); x.stroke();
      x.fillStyle = hex(stateCol); x.beginPath(); x.arc(52, 88, 15, 0, 7); x.fill();
      x.fillStyle = "rgba(255,255,255,.25)"; x.beginPath(); x.arc(52, 88, 24, 0, 7); x.lineWidth = 3; x.strokeStyle = hex(stateCol); x.stroke();
      x.fillStyle = "#fff"; x.textBaseline = "alphabetic";
      let f = 58; x.font = `800 ${f}px system-ui, sans-serif`; while (x.measureText(line1).width > 440 && f > 30) { f -= 3; x.font = `800 ${f}px system-ui, sans-serif`; }
      x.fillText(line1, 92, 92);
      f = 33; x.fillStyle = "#b6c6e2"; x.font = `600 ${f}px system-ui, sans-serif`; while (x.measureText(line2).width > 440 && f > 20) { f -= 2; x.font = `600 ${f}px system-ui, sans-serif`; }
      x.fillText(line2, 92, 136);
      const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
    }
    function titleTex(text, color) {
      const m = document.createElement("canvas").getContext("2d"); m.font = "800 54px system-ui, sans-serif";
      const tw = Math.ceil(m.measureText(text).width) + 36;
      const c = document.createElement("canvas"); c.width = tw; c.height = 112; const x = c.getContext("2d");
      x.font = "800 54px system-ui, sans-serif"; x.fillStyle = hex(color); x.shadowColor = hex(color); x.shadowBlur = 14; x.textAlign = "center"; x.fillText(text, tw / 2, 66);
      x.shadowBlur = 0; x.globalAlpha = 0.55; x.fillRect(18, 84, tw - 36, 5);
      const t = new THREE.CanvasTexture(c); t.aspectRatio = tw / 112; return t;
    }
    function setTitle(spr, text, color, h) { if (spr.material.map) spr.material.map.dispose(); const t = titleTex(text, color); spr.material.map = t; spr.material.needsUpdate = true; spr.scale.set(h * t.aspectRatio, h, 1); }
    function titleSprite(text, color, h, order) { const t = titleTex(text, color); const s = sprite(t, h * t.aspectRatio, h, order || 6); return s; }
    function sprite(tex, sx, sy, order) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
      s.scale.set(sx, sy, 1); s.renderOrder = order || 10; return s;
    }

    // ---------- nền + khu vực ----------
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), new THREE.MeshStandardMaterial({ color: 0x06101f, roughness: 0.9, metalness: 0 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const grid = new THREE.GridHelper(220, 88, 0x1a3a66, 0x0f2444); grid.position.y = 0.02; grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);

    const zoneTitles = { front: null, hubs: null, ai: null, guard: null };
    function plate(key) {
      const z = ZONES[key], c = COL[key];
      const p = mesh(new THREE.BoxGeometry(z.w, 0.6, z.d), M(0x0c1d38, { roughness: 0.7, metalness: 0.1, emissive: c, emissiveIntensity: 0.05 }), z.cx, 0.3, z.cz, false);
      scene.add(p);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(z.w, 0.6, z.d)), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.85 }));
      e.position.set(z.cx, 0.3, z.cz); scene.add(e);
      const inner = new THREE.Mesh(new THREE.PlaneGeometry(z.w - 1.2, z.d - 1.2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.045 }));
      inner.rotation.x = -Math.PI / 2; inner.position.set(z.cx, 0.62, z.cz); scene.add(inner);
    }
    Object.keys(ZONES).forEach(plate);
    function zoneTitle(key, text) {
      const z = ZONES[key]; let s = zoneTitles[key];
      if (!s) {
        s = titleSprite(text, COL[key], 2.0, 6);
        scene.add(s); zoneTitles[key] = s;
      } else setTitle(s, text, COL[key], 2.0);
      // tiếp nhận + canh gác: chữ nổi ở mép trước khu; phòng ban + AI: biển treo phía sau/trên (không bị nhãn robot che)
      if (key === "ai") { s.center.set(0.5, 0.5); s.position.set(z.cx, 11.8, z.cz); }
      else if (key === "hubs") { s.center.set(0.5, 0.5); s.position.set(z.cx, 10.4, z.cz - z.d / 2 - 0.5); }
      else { const right = key === "guard"; s.center.set(right ? 1 : 0, 0.5); s.position.set(right ? z.cx + z.w / 2 - 0.4 : z.cx - z.w / 2 + 0.6, 1.6, z.cz + z.d / 2 + 1.5); }
    }

    // ---------- phòng ban ----------
    const roomScreens = {};
    function screenTex(text, color) {
      const c = document.createElement("canvas"); c.width = 320; c.height = 200; const x = c.getContext("2d");
      x.fillStyle = "#04101f"; x.fillRect(0, 0, 320, 200); x.fillStyle = hex(color); x.globalAlpha = 0.9; x.fillRect(0, 0, 320, 8); x.globalAlpha = 1;
      x.font = "800 44px system-ui, sans-serif"; x.fillStyle = "#fff"; x.fillText(text, 18, 70);
      for (let i = 0; i < 6; i++) { x.fillStyle = hex(color); x.globalAlpha = 0.35 + (i % 3) * 0.2; x.fillRect(18 + i * 46, 180 - (20 + ((i * 37) % 70)), 32, 20 + ((i * 37) % 70)); }
      x.globalAlpha = 1; return new THREE.CanvasTexture(c);
    }
    function room(id, ci, ri, title) {
      const cx = HUB_X[ci], cz = HUB_Z[ri], w = 10.4, d = 9.5, c = COL.hubs;
      const g = new THREE.Group(); g.position.set(cx, 0.62, cz);
      g.add(mesh(new THREE.BoxGeometry(w, 0.1, d), M(0x13294d, { roughness: 0.6, emissive: c, emissiveIntensity: 0.06 }), 0, 0.05, 0, false));
      const wallM = new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: 0.13, roughness: 0.2, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false });
      [[0, -d / 2, w, 0.12], [-w / 2, 0, 0.12, d], [w / 2, 0, 0.12, d]].forEach((q) => {
        const wg = new THREE.BoxGeometry(q[2], 2.6, q[3]);
        const wm = mesh(wg, wallM, q[0], 1.3, q[1], false); g.add(wm);
        const el = new THREE.LineSegments(new THREE.EdgesGeometry(wg), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.55 })); el.position.copy(wm.position); g.add(el);
      });
      // bàn + màn hình
      g.add(mesh(new THREE.BoxGeometry(4.4, 0.9, 1.5), M(0x0b1426, { metalness: 0.5, roughness: 0.3 }), -0.8, 0.45, -d / 2 + 1.5));
      g.add(mesh(new THREE.BoxGeometry(4.4, 0.06, 0.12), M(c, { emissive: c, emissiveIntensity: 0.9 }), -0.8, 0.92, -d / 2 + 2.2, false));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshBasicMaterial({ map: screenTex(title, c) }));
      scr.position.set(-0.8, 2.0, -d / 2 + 1.0); g.add(scr); roomScreens[id] = scr;
      g.add(mesh(new THREE.BoxGeometry(2.8, 1.8, 0.14), M(0x050b16, { metalness: 0.6 }), -0.8, 2.0, -d / 2 + 0.92));
      // kho dữ liệu riêng (3 đĩa xếp chồng)
      for (let i = 0; i < 3; i++) {
        g.add(mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.42, 24), M(0x1a2f55, { metalness: 0.6, roughness: 0.3 }), 4, 0.35 + i * 0.5, -d / 2 + 1.6));
        g.add(mesh(new THREE.TorusGeometry(0.86, 0.045, 8, 28), M(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 1 }), 4, 0.35 + i * 0.5 + 0.2, -d / 2 + 1.6, false)).rotation.x = Math.PI / 2;
      }
      scene.add(g);
    }
    ROOMS.forEach((r) => room(r[0], r[1], r[2], ""));

    // ---------- khu tiếp nhận: quầy lễ tân ----------
    (function () {
      const g = new THREE.Group(); g.position.set(-20, 0.62, 9.2);
      g.add(mesh(new THREE.BoxGeometry(17, 1.1, 1.8), M(0x0b1426, { metalness: 0.5, roughness: 0.3 }), 0, 0.55, 0));
      g.add(mesh(new THREE.BoxGeometry(17, 0.08, 0.2), M(COL.front, { emissive: COL.front, emissiveIntensity: 1 }), 0, 1.12, 0.8, false));
      scene.add(g);
    })();

    // ---------- khu AI: tinh thể mô hình ----------
    const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xf472b6, emissiveIntensity: 0.6, wireframe: true }));
    crystal.position.set(31.5, 5, -9); scene.add(crystal);
    const crystalCore = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: 0xffd1ea, emissive: 0xf472b6, emissiveIntensity: 1.2 }));
    crystalCore.position.copy(crystal.position); scene.add(crystalCore);
    scene.add(mesh(new THREE.CylinderGeometry(1.4, 1.8, 0.8, 6), M(0x1a2f55, { metalness: 0.5 }), 31.5, 1.0, -9));

    // ---------- khu canh gác: tường giám sát + két sao lưu + mây ----------
    (function () {
      const c = document.createElement("canvas"); c.width = 640; c.height = 240; const x = c.getContext("2d");
      x.fillStyle = "#04101f"; x.fillRect(0, 0, 640, 240);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
        const ox = 16 + k * 156, oy = 14 + r * 76; x.strokeStyle = "rgba(52,211,153,.5)"; x.lineWidth = 2; x.strokeRect(ox, oy, 140, 62);
        x.strokeStyle = "#34d399"; x.beginPath(); for (let i = 0; i <= 14; i++) { const yy = oy + 32 + Math.sin(i * 0.9 + r * 2 + k) * 14 + (i % 3) * 2; i ? x.lineTo(ox + 8 + i * 9, yy) : x.moveTo(ox + 8, yy); } x.stroke();
      }
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(13, 4.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
      wall.position.set(16, 3.6, 6.4); scene.add(wall);
      scene.add(mesh(new THREE.BoxGeometry(13.4, 5.2, 0.2), M(0x050b16, { metalness: 0.6 }), 16, 3.6, 6.28));
      // két
      const v = new THREE.Group(); v.position.set(26.2, 0.62, 9.4);
      v.add(mesh(new THREE.BoxGeometry(3.4, 3.4, 3), M(0x23395f, { metalness: 0.8, roughness: 0.3 }), 0, 1.7, 0));
      const dr = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 28), M(0x34d399, { emissive: 0x34d399, emissiveIntensity: 0.7 }), 0, 1.8, 1.52, false); dr.rotation.x = Math.PI / 2; v.add(dr);
      scene.add(v);
      // đám mây Google Drive
      const cl = new THREE.Group(); cl.position.set(33, 7.5, 14);
      const cm = new THREE.MeshStandardMaterial({ color: 0xcfe4ff, emissive: 0x6aa8ff, emissiveIntensity: 0.45, roughness: 0.5 });
      [[0, 0, 0, 1.7], [-1.6, -0.3, 0.2, 1.3], [1.6, -0.3, 0, 1.4], [0.5, 0.8, 0, 1.2]].forEach((s) => { const o = new THREE.Mesh(new THREE.SphereGeometry(s[3], 18, 14), cm); o.position.set(s[0], s[1], s[2]); cl.add(o); });
      cl.userData.float = true; scene.add(cl); scene._cloud = cl;
      const cs = titleSprite("GOOGLE DRIVE", 0x9ccaff, 1.5, 6); cs.position.set(33, 11, 14); scene.add(cs); scene._cloudLabel = cs;
    })();

    // ---------- tháp "chiều sâu bảo vệ": 6 lớp xếp chồng quanh dữ liệu + ổ khoá trên két sao lưu mã hoá ----------
    (function () {
      const tx = 13.5, tz = 31.5, g = new THREE.Group(); g.position.set(tx, 0.62, tz);
      const cols = [0x22d3ee, 0x38bdf8, 0x818cf8, 0xc084fc, 0xf0abfc, 0x34d399];
      g.add(mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.9, 20), M(0x0b1426, { metalness: 0.6 }), 0, 0.45, 0));
      const discs = [];
      for (let i = 0; i < 6; i++) {
        const r = 2.7 - i * 0.2, y = 1.3 + i * 1.3, c = cols[i];
        const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 44), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.45, transparent: true, opacity: 0.4, roughness: 0.3, depthWrite: false }));
        d.position.y = y; g.add(d); discs.push(d);
        const e = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 8, 48), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.1 })); e.rotation.x = Math.PI / 2; e.position.y = y; g.add(e);
      }
      const core = mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), M(0xffd166, { emissive: 0xffb703, emissiveIntensity: 1.2 }), 0, 9.1, 0, false); g.add(core);
      g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 8.2, 8), M(0xffd166, { emissive: 0xffb703, emissiveIntensity: 1 }), 0, 5.4, 0, false));
      scene.add(g); scene._depthCore = core;
      const dt = titleSprite("CHIỀU SÂU BẢO VỆ · 6 LỚP", 0xffd166, 1.35, 7); dt.position.set(tx, 12.2, tz); scene.add(dt); scene._depthTitle = dt;
      scene._depthLabels = ["1 · HTTPS", "2 · Cổng chung", "3 · Đăng nhập M365", "4 · Phân quyền + lọc AI", "5 · Nhật ký + che ảnh", "6 · Sao lưu mã hoá"].map((t, i) => {
        const l = titleSprite(t, cols[i], 1.05, 7); l.center.set(0, 0.5); l.position.set(tx + 3.1 - i * 0.2, 0.62 + 1.3 + i * 1.3, tz); scene.add(l); return l;
      });
      // ổ khoá trên két sao lưu (mọi bản sao được mã hoá, trừ RestoreKit)
      const lk = new THREE.Group(); lk.position.set(26.2, 0.62 + 3.4, 9.4);
      lk.add(mesh(new THREE.BoxGeometry(1.5, 1.1, 0.7), M(0xffd166, { emissive: 0xffb703, emissiveIntensity: 0.7, metalness: 0.6 }), 0, 0.55, 0.9, false));
      const sh = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 10, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffb703, emissiveIntensity: 0.9, metalness: 0.6 })); sh.position.set(0, 1.1, 0.9); lk.add(sh);
      scene.add(lk);
    })();

    // ---------- cổng bảo vệ + nhân viên ----------
    (function () {
      const gx = -2.5, gz = 21.8;
      const pm = M(0x0b1426, { metalness: 0.6, roughness: 0.3 });
      [-4.2, 4.2].forEach((dx) => { scene.add(mesh(new THREE.BoxGeometry(0.9, 6.4, 0.9), pm, gx + dx, 3.2, gz)); scene.add(mesh(new THREE.BoxGeometry(0.95, 0.3, 0.95), M(COL.front, { emissive: COL.front, emissiveIntensity: 1 }), gx + dx, 6.5, gz, false)); });
      scene.add(mesh(new THREE.BoxGeometry(9.8, 0.8, 1), pm, gx, 6.6, gz));
      scene.add(mesh(new THREE.BoxGeometry(9.8, 0.1, 0.1), M(COL.front, { emissive: COL.front, emissiveIntensity: 1.2 }), gx, 6.1, gz + 0.45, false));
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 5.4), new THREE.MeshBasicMaterial({ color: COL.front, transparent: true, opacity: 0.1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      bar.position.set(gx, 3.3, gz); scene.add(bar); scene._gateBar = bar;
      const gs = titleSprite("CỔNG BẢO VỆ · HTTPS", COL.front, 1.9, 6); gs.position.set(gx, 10.2, gz); scene.add(gs); scene._gateLabel = gs;
      // nhân viên
      const emp = new THREE.Group(); emp.position.set(gx, 0, 29.5);
      [[-2.4, 0], [0, 0.8], [2.4, 0]].forEach((p, i) => {
        const col = [0xffc86b, 0x9ad0ff, 0xffa3c8][i];
        const body = mesh(new THREE.CylinderGeometry(0.55, 0.75, 1.9, 16), M(col, { roughness: 0.6 }), p[0], 1.0, p[1]);
        const head = mesh(new THREE.SphereGeometry(0.58, 18, 14), M(0xf1d3b8, { roughness: 0.7 }), p[0], 2.5, p[1]);
        emp.add(body, head);
        const ph = mesh(new THREE.BoxGeometry(0.4, 0.7, 0.06), M(0x050b16, { emissive: 0x22d3ee, emissiveIntensity: 0.9 }), p[0] + 0.7, 1.7, p[1] + 0.5, false); ph.rotation.z = -0.3; emp.add(ph);
      });
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.12, 40), new THREE.MeshStandardMaterial({ color: 0x0c1d38, emissive: 0x22d3ee, emissiveIntensity: 0.12 })); pad.position.set(0, 0.06, 0.4); emp.add(pad);
      scene.add(emp); scene._emp = emp;
      scene._empLabel = titleSprite("NHÂN VIÊN", COL.front, 1.5, 6); scene._empLabel.position.set(gx, 4.8, 29.5); scene.add(scene._empLabel);
    })();

    // ---------- robot ----------
    const G = {
      torso: new THREE.SphereGeometry(1, 28, 20), head: new THREE.SphereGeometry(1, 28, 20), skirt: new THREE.CylinderGeometry(0.55, 0.95, 1.1, 24),
      base: new THREE.CylinderGeometry(1.15, 1.35, 0.22, 28), ring: new THREE.TorusGeometry(1.5, 0.07, 10, 44), eye: new THREE.SphereGeometry(1, 14, 10),
      arm: new THREE.CylinderGeometry(0.17, 0.14, 0.95, 12), hand: new THREE.SphereGeometry(0.22, 12, 10), ant: new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8),
      ball: new THREE.SphereGeometry(0.15, 12, 10), ear: new THREE.CylinderGeometry(0.24, 0.24, 0.2, 18), hit: new THREE.CylinderGeometry(1.9, 1.9, 6.4, 12),
    };
    const robots = {};
    function makeRobot(id, lane) {
      const c = COL[lane];
      const g = new THREE.Group();
      const body = M(0xe9f1ff, { roughness: 0.3, metalness: 0.25 }), dark = M(0x081224, { roughness: 0.18, metalness: 0.7 });
      const accent = M(c, { emissive: c, emissiveIntensity: 0.55, roughness: 0.4 });
      const stM = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x34d399, emissiveIntensity: 1.1, roughness: 0.4 });
      g.add(mesh(G.base, dark, 0, 0.11, 0));
      const ring = new THREE.Mesh(G.ring, stM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.28; g.add(ring);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0x34d399, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.set(5.2, 5.2, 1); glow.position.y = 0.4; g.add(glow);
      const bob = new THREE.Group(); g.add(bob);
      bob.add(mesh(G.skirt, body, 0, 0.95, 0));
      const torso = mesh(G.torso, body, 0, 2.35, 0); torso.scale.set(1.05, 1.15, 0.9); bob.add(torso);
      const chest = mesh(G.eye, accent, 0, 2.3, 0.82, false); chest.scale.set(0.36, 0.3, 0.16); bob.add(chest);
      const band = mesh(G.skirt, accent, 0, 1.45, 0, false); band.scale.set(1.04, 0.1, 1.04); bob.add(band);
      const headG = new THREE.Group(); headG.position.y = 4.05; bob.add(headG);
      const head = mesh(G.head, body, 0, 0, 0); head.scale.set(1.12, 0.84, 0.92); headG.add(head);
      const visor = mesh(G.head, dark, 0, 0.02, 0.5, false); visor.scale.set(0.9, 0.56, 0.6); headG.add(visor);
      const eyeM = new THREE.MeshBasicMaterial({ color: 0x7ff6ff });
      const eyes = [-0.3, 0.3].map((x) => { const e = new THREE.Mesh(G.eye, eyeM); e.scale.set(0.15, 0.17, 0.05); e.position.set(x, 0.06, 1.0); headG.add(e); return e; });
      [-1.12, 1.12].forEach((x) => { const e = mesh(G.ear, accent, x, 0, 0, false); e.rotation.z = Math.PI / 2; headG.add(e); });
      const ant = mesh(G.ant, dark, 0, 0.98, 0, false); headG.add(ant);
      const antB = new THREE.Mesh(G.ball, stM); antB.position.set(0, 1.34, 0); headG.add(antB);
      const arms = [-1, 1].map((s) => {
        const sh = new THREE.Group(); sh.position.set(s * 1.18, 2.85, 0); bob.add(sh);
        const a = mesh(G.arm, body, 0, -0.45, 0); sh.add(a); sh.add(mesh(G.hand, accent, 0, -1.0, 0, false)); return sh;
      });
      const hit = new THREE.Mesh(G.hit, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = 3.2; hit.userData.robotId = id; g.add(hit);
      const lab = sprite(labelTex("…", "", c, 0x34d399), 7.6, 2.38, 12); lab.position.y = 7.0; g.add(lab);
      const bang = titleSprite("!", 0xfb7185, 1.8, 13); bang.position.y = 8.8; bang.visible = false; g.add(bang);
      g.scale.setScalar(1.05);
      const p = POS[id]; g.position.set(p[0], 0.62, p[1]);
      scene.add(g);
      return (robots[id] = { id, lane, g, bob, headG, arms, eyes, ring, glow, stM, lab, bang, hit, phase: Math.random() * 6.28, state: "unknown", labKey: "", base: p.slice(), sel: false, hov: false, sc: 1 });
    }
    (cfg.agents || []).forEach((a) => POS[a.id] && makeRobot(a.id, a.lane));

    // ---------- luồng dữ liệu (cung + gói tin) ----------
    const arcs = [];
    const P = (id) => { const p = POS[id]; return new THREE.Vector3(p[0], 4.6, p[1]); };
    function arc(a, b, color, n, lift, speed) {
      const mid = a.clone().lerp(b, 0.5); mid.y += lift == null ? 3 + a.distanceTo(b) * 0.16 : lift;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(44)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.28 }));
      scene.add(line);
      const pk = [];
      for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(1.5, 1.5, 1); scene.add(s); pk.push({ s, o: i / n }); }
      arcs.push({ curve, pk, speed: speed || 0.07 });
    }
    const gate = new THREE.Vector3(-2.5, 3.2, 21.8), emp = new THREE.Vector3(-2.5, 2.4, 28.5);
    arc(emp, gate, 0x22d3ee, 3, 0.6, 0.12);
    arc(gate, P("mobile"), 0x22d3ee, 3, 7, 0.09);
    ["hr", "design", "qc", "hse", "cid", "mes", "know"].forEach((h) => arc(P("mobile"), P(h), 0x818cf8, 2, null, 0.06));
    arc(P("zalo"), P("gemini"), 0xf472b6, 2, 22, 0.035);
    arc(P("design"), P("ocr"), 0xf472b6, 2, null, 0.05);
    arc(P("cid"), P("trans"), 0xf472b6, 2, null, 0.045);
    arc(gate, P("logs"), 0x34d399, 2, 5, 0.08);
    ["hr", "design", "qc", "hse", "cid", "mes", "know"].forEach((h) => arc(P(h), P("vault"), 0x34d399, 1, null, 0.04));
    arc(P("vault"), new THREE.Vector3(33, 7.5, 14), 0x9ccaff, 3, 4, 0.1);

    // ---------- tương tác ----------
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    let hovId = null, selId = null, moved = 0, downX = 0, downY = 0, lastInteract = 0;
    const hitList = () => Object.values(robots).map((r) => r.hit);
    function pick(ev) {
      const r = renderer.domElement.getBoundingClientRect();
      mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const h = ray.intersectObjects(hitList(), false)[0];
      return h ? h.object.userData.robotId : null;
    }
    const el = renderer.domElement;
    el.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const id = pick(e); if (id !== hovId) { hovId = id; el.style.cursor = id ? "pointer" : "grab"; cfg.onHover && cfg.onHover(id, e); }
      else if (id && cfg.onHover) cfg.onHover(id, e);
    });
    el.addEventListener("pointerleave", () => { if (hovId) { hovId = null; cfg.onHover && cfg.onHover(null); } });
    el.addEventListener("pointerdown", (e) => { userMoved = true; downX = e.clientX; downY = e.clientY; lastInteract = performance.now(); controls.autoRotate = false; });
    el.addEventListener("pointerup", (e) => {
      lastInteract = performance.now();
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const id = pick(e); api.select(id, true);
    });
    el.addEventListener("wheel", () => { userMoved = true; lastInteract = performance.now(); controls.autoRotate = false; }, { passive: true });

    // ---------- camera tween ----------
    let tw = null, homeScale = 1, userMoved = false;
    const scaled = (f, k) => { const t = new THREE.Vector3(...f.t), p = new THREE.Vector3(...f.p); p.sub(t).multiplyScalar(k).add(t); return { p: [p.x, p.y, p.z], t: f.t }; };
    const focusScale = (key) => (key === "all" ? homeScale : 1 + (homeScale - 1) * 0.55);
    function flyTo(f, ms) {
      tw = { t0: performance.now(), d: ms || 1000, p0: camera.position.clone(), q0: controls.target.clone(), p1: new THREE.Vector3(...f.p), q1: new THREE.Vector3(...f.t) };
      controls.autoRotate = false; lastInteract = performance.now();
    }

    // ---------- vòng lặp ----------
    const clock = new THREE.Clock(); let running = false, raf = 0, visible = true, paused = false, autoWanted = true;
    function size() {
      const w = host.clientWidth || 800, h = host.clientHeight || 520;
      renderer.setSize(w, h, false); camera.aspect = w / h;
      camera.fov = 36; camera.updateProjectionMatrix();
      homeScale = Math.min(2.4, Math.max(1, 1.8 / (w / h)));   // màn hình hẹp (điện thoại): lùi camera để vẫn thấy cả bản đồ
      if (!userMoved && !tw) { const f = scaled(CAM_HOME, homeScale); camera.position.set(...f.p); controls.target.set(...f.t); controls.update(); }
    }
    function frame() {
      raf = 0; if (!running) return;
      const t = clock.getElapsedTime(), dt = Math.min(clock.getDelta(), 0.05);
      if (tw) { const k = Math.min(1, (performance.now() - tw.t0) / tw.d), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; camera.position.lerpVectors(tw.p0, tw.p1, e); controls.target.lerpVectors(tw.q0, tw.q1, e); if (k >= 1) tw = null; }
      if (!controls.autoRotate && autoWanted && !tw && performance.now() - lastInteract > 14000 && !selId) controls.autoRotate = true;
      controls.update();
      Object.values(robots).forEach((r) => {
        const ph = t * 1.5 + r.phase, down = r.state === "down", deg = r.state === "degraded";
        r.bob.position.y = Math.sin(ph) * 0.14; r.headG.rotation.y = Math.sin(t * 0.6 + r.phase) * 0.32; r.headG.rotation.z = down ? Math.sin(t * 5) * 0.08 : 0;
        r.arms[0].rotation.z = 0.12 + Math.sin(ph) * 0.12 + (down ? 0.9 + Math.sin(t * 8) * 0.3 : 0); r.arms[1].rotation.z = -0.12 - Math.sin(ph + 1) * 0.12;
        const pulse = 0.5 + 0.5 * Math.sin(t * (down ? 7 : deg ? 3.4 : 1.8) + r.phase);
        r.stM.emissiveIntensity = 0.7 + pulse * 0.9; r.glow.material.opacity = 0.3 + pulse * 0.35;
        const blink = (Math.sin(t * 0.9 + r.phase * 3) > 0.985) ? 0.1 : 1; r.eyes.forEach((e) => (e.scale.y = 0.17 * blink));
        const target = r.sel || r.hov ? 1.1 : 1; r.sc += (target - r.sc) * 0.18; r.g.scale.setScalar(1.05 * r.sc);
        r.bang.visible = down; if (down) r.bang.position.y = 8.8 + Math.sin(t * 6) * 0.25;
      });
      arcs.forEach((a) => a.pk.forEach((p) => { const u = (p.o + t * a.speed) % 1; a.curve.getPoint(u, p.s.position); p.s.material.opacity = Math.sin(u * Math.PI) * 0.95; }));
      crystal.rotation.y = t * 0.5; crystal.rotation.x = t * 0.25; crystalCore.scale.setScalar(1 + Math.sin(t * 2) * 0.12);
      if (scene._cloud) { scene._cloud.position.y = 7.5 + Math.sin(t * 0.9) * 0.4; }
      if (scene._depthCore) { scene._depthCore.rotation.y = t * 0.8; scene._depthCore.position.y = 9.1 + Math.sin(t * 1.6) * 0.2; }
      if (scene._gateBar) scene._gateBar.material.opacity = 0.07 + 0.05 * Math.sin(t * 2);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    }
    function loop() { const want = visible && !paused && !document.hidden; if (want && !running) { running = true; clock.getDelta(); if (!raf) raf = requestAnimationFrame(frame); } else if (!want && running) { running = false; } }
    const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => { visible = es[0].isIntersecting; loop(); }, { threshold: 0.02 }) : null;
    if (io) io.observe(host);
    const ro = "ResizeObserver" in window ? new ResizeObserver(size) : null; if (ro) ro.observe(host);
    document.addEventListener("visibilitychange", loop);
    size(); loop();

    // ---------- API ----------
    const api = {
      update(list, titles) {
        (list || []).forEach((a) => {
          const r = robots[a.id]; if (!r) return;
          const st = a.state || "unknown", col = STATE[st] || STATE.unknown;
          const key = [a.call, a.name, st].join("|");
          if (r.labKey !== key) {
            r.labKey = key; if (r.lab.material.map) r.lab.material.map.dispose();
            r.lab.material.map = labelTex(a.call, a.name, COL[r.lane], col); r.lab.material.needsUpdate = true;
          }
          r.state = st; r.stM.color.setHex(col); r.stM.emissive.setHex(col); r.glow.material.color.setHex(col);
        });
        if (titles) {
          Object.keys(ZONES).forEach((k) => titles[k] && zoneTitle(k, titles[k]));
          if (titles.rooms) ROOMS.forEach((r) => { const s = roomScreens[r[0]]; if (s && titles.rooms[r[0]]) { s.material.map.dispose(); s.material.map = screenTex(titles.rooms[r[0]], COL.hubs); s.material.needsUpdate = true; } });
          if (titles.gate) setTitle(scene._gateLabel, titles.gate, COL.front, 1.9);
          if (titles.emp) setTitle(scene._empLabel, titles.emp, COL.front, 1.5);
          if (titles.cloud) setTitle(scene._cloudLabel, titles.cloud, 0x9ccaff, 1.5);
          if (titles.depth && scene._depthTitle) setTitle(scene._depthTitle, titles.depth, 0xffd166, 1.35);
          if (titles.depthLayers && scene._depthLabels) { const cs = [0x22d3ee, 0x38bdf8, 0x818cf8, 0xc084fc, 0xf0abfc, 0x34d399]; scene._depthLabels.forEach((l, i) => titles.depthLayers[i] && setTitle(l, titles.depthLayers[i], cs[i], 1.05)); }
        }
      },
      select(id, fly) {
        if (selId && robots[selId]) robots[selId].sel = false;
        selId = id || null;
        if (selId && robots[selId]) {
          robots[selId].sel = true;
          if (fly) { const p = POS[selId]; flyTo({ p: [p[0] + 8, 30, p[1] + 42], t: [p[0], 3, p[1]] }, 900); }
        }
        cfg.onSelect && cfg.onSelect(selId);
      },
      focus(key) { selId && this.select(null); userMoved = true; flyTo(scaled(FOCUS[key] || FOCUS.all, focusScale(FOCUS[key] ? key : "all")), 1100); },
      reset() { this.focus("all"); },
      setAuto(v) { autoWanted = v; controls.autoRotate = v && !selId; },
      isAuto() { return autoWanted; },
      pause(v) { paused = !!v; loop(); },
      screen(id) { const r = robots[id]; if (!r) return null; const v = new THREE.Vector3(r.g.position.x, 5, r.g.position.z).project(camera); const b = el.getBoundingClientRect(); return { x: (v.x * 0.5 + 0.5) * b.width, y: (-v.y * 0.5 + 0.5) * b.height }; },
      dispose() { running = false; cancelAnimationFrame(raf); io && io.disconnect(); ro && ro.disconnect(); document.removeEventListener("visibilitychange", loop); controls.dispose(); renderer.dispose(); if (el.parentNode) el.parentNode.removeChild(el); },
    };
    return api;
  }
  window.VZ3D = { create };
})();
