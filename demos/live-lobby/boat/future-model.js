/* Minimal glTF 2.0 (GLB) loader for the generated demo boats. Returns a THREE.Group; parts are available in group.userData.parts[name]. */
window.FUTURE = (function () {
  function parse(buf) {
    var dv = new DataView(buf), jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
    var bo = 20 + jl + 8, bin = buf.slice(bo, bo + dv.getUint32(20 + jl, true));
    return { json: json, bin: bin };
  }
  function acc(g, i) {
    var a = g.json.accessors[i], v = g.json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], len = a.count * n, off = (v.byteOffset || 0) + (a.byteOffset || 0);
    var T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
    return new T(g.bin.slice(off, off + len * T.BYTES_PER_ELEMENT));
  }
  function load(url, T, opts) {
    opts = opts || {};
    return fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
      var g = parse(buf), J = g.json, root = new T.Group(), parts = {}, mats = [], texs = [];
      (J.images || []).forEach(function (im, i) {
        var v = J.bufferViews[im.bufferView], blob = new Blob([g.bin.slice(v.byteOffset, v.byteOffset + v.byteLength)], { type: im.mimeType }), el = new Image(), t = new T.Texture(el);
        t.encoding = T.sRGBEncoding; t.flipY = false; t.anisotropy = 8; el.onload = function () { t.needsUpdate = true; }; el.src = URL.createObjectURL(blob); texs[i] = t;
      });
      J.materials.forEach(function (m) {
        var p = m.pbrMetallicRoughness || {}, c = p.baseColorFactor || [1, 1, 1, 1], o = { color: new T.Color(c[0], c[1], c[2]), metalness: p.metallicFactor == null ? 0 : p.metallicFactor, roughness: p.roughnessFactor == null ? .5 : p.roughnessFactor };
        if (p.baseColorTexture) o.map = texs[J.textures[p.baseColorTexture.index].source];
        if (m.alphaMode === 'BLEND') { o.transparent = true; o.opacity = c[3]; o.depthWrite = false; }
        if (m.doubleSided) o.side = T.DoubleSide;
        var mm = new T.MeshStandardMaterial(o);
        if (m.emissiveFactor) { mm.emissive = new T.Color(m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2]); mm.emissiveIntensity = opts.glow == null ? .9 : opts.glow; }
        if (/^decal/.test(m.name)) { mm.polygonOffset = true; mm.polygonOffsetFactor = -1; mm.polygonOffsetUnits = -2; }
        mm.name = m.name; mats.push(mm);
      });
      J.nodes.forEach(function (n) {
        var me = J.meshes[n.mesh], p = me.primitives[0], geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(acc(g, p.attributes.POSITION), 3));
        geo.setAttribute('normal', new T.BufferAttribute(acc(g, p.attributes.NORMAL), 3));
        if (p.attributes.TEXCOORD_0 !== undefined) geo.setAttribute('uv', new T.BufferAttribute(acc(g, p.attributes.TEXCOORD_0), 2));
        geo.setIndex(new T.BufferAttribute(acc(g, p.indices), 1)); geo.computeBoundingSphere();
        var mesh = new T.Mesh(geo, mats[p.material]); mesh.name = n.name; var t = n.translation || [0, 0, 0]; mesh.position.set(t[0], t[1], t[2]);
        mesh.userData.home = mesh.position.clone(); mesh.renderOrder = mats[p.material].transparent ? 5 : 0; root.add(mesh); parts[n.name] = mesh;
      });
      root.userData.parts = parts; root.userData.mats = mats; return root;
    });
  }
  /* group helpers: foil retract (0..1), wing trim (radians), night lights, exploded view (0..1) */
  function setFoils(root, up) { var k = 0; Object.keys(root.userData.parts).forEach(function (n) { if (/^Foil_/.test(n)) { var m = root.userData.parts[n]; m.rotation.x = 0; m.position.y = m.userData.home.y + up * 1.15; m.visible = up < .98; } }); }
  function setWing(root, ang) { Object.keys(root.userData.parts).forEach(function (n) { if (/^(Wing_|Name_Wing)/.test(n)) { var m = root.userData.parts[n]; m.rotation.y = ang * (/Flap/.test(n) ? 1.9 : 1); } }); }
  function setNight(root, on) { root.userData.mats.forEach(function (m) { if (m.emissive) m.emissiveIntensity = on ? 2.6 : .5; }); }
  function explode(root, k) { Object.keys(root.userData.parts).forEach(function (n) { var m = root.userData.parts[n], h = m.userData.home, f = /^Wing_|^Name_Wing/.test(n) ? [0, 1.6, 0] : /^Foil|^Stern/.test(n) ? [0, -1.4, 0] : /^Canopy|^Solar|^Pod|^Name_Hull|^Lights/.test(n) ? [0, 1.1, 0] : /^Ama|^Beam/.test(n) ? [0, .3, 0] : [0, 0, 0]; if (/^Ama_Port|^Beam_.*_P/.test(n)) f[2] = 1.4; if (/^Ama_Stbd|^Beam_.*_S/.test(n)) f[2] = -1.4; m.position.set(h.x + f[0] * k, h.y + f[1] * k, h.z + f[2] * k); }); }
  return { load: load, setFoils: setFoils, setWing: setWing, setNight: setNight, explode: explode };
})();
