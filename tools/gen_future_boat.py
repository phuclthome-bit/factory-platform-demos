#!/usr/bin/env python3
"""Procedural generator for the "future foiler" demo boats (original design, no third-party geometry).
Writes binary glTF (.glb): meshes are lofted from parametric sections with numpy; hull and wing-sail carry
name decals baked as small PNG textures.  Usage: python3 gen_future_boat.py OUTDIR [NAME]"""
import sys, os, json, struct, io, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

NAME = sys.argv[2] if len(sys.argv) > 2 else "PHUC LE THAI"
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

class Scene:
    def __init__(s):
        s.parts = []; s.mats = {}; s.images = []
    def mat(s, key, **kw):
        s.mats[key] = kw; return key
    def add(s, name, V, F, mat, pos=(0, 0, 0), UV=None, N=None):
        V = np.asarray(V, np.float32); F = np.asarray(F, np.uint32)
        if N is None: N = vnormals(V, F)
        s.parts.append(dict(name=name, V=V, F=F, N=np.asarray(N, np.float32), UV=None if UV is None else np.asarray(UV, np.float32), mat=mat, pos=pos))

def vnormals(V, F):
    N = np.zeros_like(V, dtype=np.float64)
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3): np.add.at(N, F[:, k], fn)
    l = np.linalg.norm(N, axis=1, keepdims=True); l[l == 0] = 1
    return (N / l).astype(np.float32)

def loft(rings, closed=True):
    """rings: array (S, P, 3). quads between consecutive rings; ring index wraps if closed."""
    S, P, _ = rings.shape; V = rings.reshape(-1, 3); F = []
    for i in range(S - 1):
        for j in range(P):
            j2 = (j + 1) % P if closed else j + 1
            if not closed and j == P - 1: continue
            a, b, c, d = i * P + j, i * P + j2, (i + 1) * P + j2, (i + 1) * P + j
            F += [[a, b, c], [a, c, d]]
    return V, np.array(F)

def sup(c, p):  # signed power
    return np.sign(c) * np.abs(c) ** p

def hull_pt(t, th, L, hb, deck0, bow_rise, keel):
    """t in [0,1] stem->stern... returns (x,y,z). x forward positive."""
    x = (0.5 - t) * L
    e = max(1e-4, 1 - (2 * t - 1) ** 2)       # 0 at both ends
    b = hb * e ** 0.62                        # half beam
    top = deck0 + bow_rise * max(0, 0.5 - t) ** 2 * 4 - 0.05 * max(0, t - 0.5)
    bot = keel * (e ** 0.45) + 0.06
    ym = (top + bot) / 2; hh = (top - bot) / 2
    c, s = math.cos(th), math.sin(th)
    z = b * sup(c, 0.75); y = ym + hh * sup(s, 0.8)
    return x, y, z

def hull_mesh(L=12, hb=0.55, deck0=0.75, bow_rise=0.5, keel=-0.5, S=90, P=56):
    rings = np.zeros((S, P, 3))
    for i in range(S):
        t = (i + 0.5) / S if False else i / (S - 1)
        for j in range(P):
            th = 2 * math.pi * j / P
            rings[i, j] = hull_pt(t, th, L, hb, deck0, bow_rise, keel)
    return rings

def tube(path, r, sides=14, taper=None):
    path = np.asarray(path); n = len(path)
    rings = np.zeros((n, sides, 3))
    for i in range(n):
        d = path[min(i + 1, n - 1)] - path[max(i - 1, 0)]; d = d / (np.linalg.norm(d) + 1e-9)
        up = np.array([0, 1, 0]) if abs(d[1]) < 0.9 else np.array([1, 0, 0])
        u = np.cross(d, up); u /= np.linalg.norm(u); v = np.cross(d, u)
        rr = r * (1 if taper is None else taper(i / (n - 1)))
        for j in range(sides):
            a = 2 * math.pi * j / sides
            rings[i, j] = path[i] + rr * (math.cos(a) * u + math.sin(a) * v)
    return rings

def naca(c, tk):  # half thickness at chord fraction c
    c = np.clip(c, 0, 1)
    return 5 * tk * (0.2969 * np.sqrt(c) - 0.1260 * c - 0.3516 * c ** 2 + 0.2843 * c ** 3 - 0.1015 * c ** 4)

def foil_rings(span_pts, chord_fn, tk, P=40, twist_fn=None, axis='y'):
    """airfoil lofted along axis y (vertical wing) or z. returns rings (S,P,3) local coords, chord along x."""
    S = len(span_pts); rings = np.zeros((S, P, 3))
    cs = np.concatenate([np.linspace(0, 1, P // 2 + 1)[:-0 or None]])
    ang = np.linspace(0, 2 * math.pi, P, endpoint=False)
    for i, sp in enumerate(span_pts):
        ch = chord_fn(sp); tw = 0 if twist_fn is None else twist_fn(sp)
        for j, a in enumerate(ang):
            cf = (1 - math.cos(a)) / 2         # 0 at leading edge ... 1 at trailing
            yh = naca(cf, tk) * (1 if math.sin(a) >= 0 else -1)
            xl = -(cf - 0.25) * ch; zl = yh * ch
            x = xl * math.cos(tw) - zl * math.sin(tw); z = xl * math.sin(tw) + zl * math.cos(tw)
            rings[i, j] = (x, sp if axis == 'y' else 0, z) if axis == 'y' else (x, z, sp)
    return rings

def png_name(text, width, height, color=(10, 28, 62, 255), accent=(0, 190, 225, 255)):
    """Personal-brand logo: emblem (ring + three rising foil blades) + italic wordmark + tapered wave swoosh."""
    S = 3; W, H = width * S, height * S
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    # emblem
    cx, cy, R = int(H * 0.50), int(H * 0.46), int(H * 0.38)
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=color, width=int(H * 0.055))
    for k, (dx, hh, col) in enumerate(((-0.58, 0.30, accent), (-0.27, 0.50, color), (0.04, 0.70, accent))):
        x0 = cx + dx * R; bw = R * 0.24; y1 = cy + R * 0.52; y0 = y1 - hh * R * 1.5
        d.polygon([(x0, y1), (x0 + bw, y1), (x0 + bw * 1.9, y0), (x0 + bw * 0.9, y0)], fill=col)
    # wordmark (bold oblique, wide tracking)
    fpath = FONT.replace('DejaVuSans-Bold.ttf', 'DejaVuSans-BoldOblique.ttf')
    if not os.path.exists(fpath): fpath = FONT
    x_start = cx + R + int(H * 0.16); avail = W - x_start - int(W * 0.03)
    fs = int(H * 0.56); track = 0.10
    while True:
        f = ImageFont.truetype(fpath, fs)
        tw = sum(d.textlength(c, font=f) for c in text) + fs * track * (len(text) - 1)
        if tw <= avail or fs < 12: break
        fs -= 2
    x = x_start + (avail - tw) / 2; y = H * 0.10
    for c in text:
        d.text((x, y), c, font=f, fill=color); x += d.textlength(c, font=f) + fs * track
    # tapered swoosh under the wordmark
    sx0, sx1 = x_start, W - int(W * 0.03); sy = H * 0.84
    top = [(sx0 + (sx1 - sx0) * t / 60, sy - H * 0.05 * (1 - abs(2 * t / 60 - 1) ** 1.6) - H * 0.03 * (t / 60)) for t in range(61)]
    bot = [(px, py + H * 0.055 * (1 - abs(2 * i / 60 - 1) ** 1.2)) for i, (px, py) in enumerate(top)]
    d.polygon(top + bot[::-1], fill=accent)
    im = im.resize((width, height), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'PNG'); return b.getvalue()

def build(v):
    sc = Scene(); L = v['L']
    sc.mat('hull', color=v['hull'], metal=.15, rough=.28)
    sc.mat('dark', color=[.07, .08, .1, 1], metal=.6, rough=.35)
    sc.mat('carbon', color=[.1, .11, .12, 1], metal=.5, rough=.4)
    sc.mat('foil', color=[.78, .8, .84, 1], metal=.9, rough=.22)
    sc.mat('wing', color=[.97, .98, 1, 1], metal=.05, rough=.3)
    sc.mat('glass', color=[.25, .55, .7, .45], metal=.1, rough=.05, blend=True)
    sc.mat('solar', color=[.04, .1, .42, 1], metal=.6, rough=.2, double=True)
    sc.mat('light', color=[.1, .8, .9, 1], emissive=[.1, .85, 1], metal=0, rough=.5)
    sc.mat('accent', color=v['accent'], metal=.2, rough=.35)
    hulls = v['hulls']        # list of dict(z, L, hb)
    for k, h in enumerate(hulls):
        R = hull_mesh(h['L'], h['hb'], v.get('deck0', .75), .45, -.5 * h.get('depth', 1))
        Vv, F = loft(R)
        Vv = Vv.copy(); Vv[:, 2] += h['z']
        nm = h.get('name', 'Hull_Main' if k == 0 else f'Hull_{k+1}')
        sc.add(nm, Vv, F, 'hull')
        # accent stripe near sheer line (thin loft)
        ring = []
        for i in range(0, 90):
            t = i / 89; x, y, z = hull_pt(t, 0.0, h['L'], h['hb'], v.get('deck0', .75), .45, -.5 * h.get('depth', 1))
            ring.append([x, y + 0.02, z])
        for sgn in (1, -1):
            path = np.array([[p[0], p[1], sgn * (p[2]) + 0] for p in ring]); path[:, 2] += h['z'] * 1
            # light strip on each side, slightly outside
            pth = path.copy(); pth[:, 2] = np.where(path[:, 2] - h['z'] >= -9, sgn * np.abs(path[:, 2] - h['z']) + h['z'] + sgn * 0.012, 0)
            V2, F2 = loft(tube(pth[3:-3], 0.018, 8), closed=True)
            sc.add(f"Lights_{nm}_{'P' if sgn>0 else 'S'}", V2, F2, 'light')
        # name decals (both sides) on the first hull only
        if v['layout'] == 'cat' or k == (v.get('name_hull', 0)):
            t0, t1 = 0.28, 0.72; a0, a1 = -0.38, 0.38
            for sgn in ((1 if h['z'] > 0 else -1,) if v['layout'] == 'cat' else (1, -1)):
                nS, nT = 24, 12; Vd = []; Uv = []
                for i in range(nS + 1):
                    t = t0 + (t1 - t0) * i / nS
                    for j in range(nT + 1):
                        th = a0 + (a1 - a0) * j / nT
                        x, y, z = hull_pt(t, th, h['L'], h['hb'], v.get('deck0', .75), .45, -.5 * h.get('depth', 1))
                        # outward normal approx
                        xe, ye, ze = hull_pt(t, th + 0.01, h['L'], h['hb'], v.get('deck0', .75), .45, -.5 * h.get('depth', 1))
                        dy, dz = ye - y, ze - z; nn = math.hypot(dy, dz) + 1e-9
                        ny, nz = dz / nn, -dy / nn
                        if nz < 0: ny, nz = -ny, -nz
                        Vd.append([x, y + ny * 0.006, h['z'] + sgn * (z + nz * 0.006)])
                        Uv.append([(1 - i / nS) if sgn > 0 else (i / nS), 1 - j / nT])
                Fd = []
                for i in range(nS):
                    for j in range(nT):
                        a = i * (nT + 1) + j; b = a + 1; c = a + nT + 2; d = a + nT + 1
                        Fd += ([[a, b, c], [a, c, d]] if sgn > 0 else [[a, c, b], [a, d, c]])
                sc.add(f"Name_Hull_{k}_{'P' if sgn>0 else 'S'}", Vd, Fd, 'decal_hull', UV=Uv)
        # deck solar panels
        if h.get('solar', True):
            plates = []; Fp = []
            for t0_, t1_ in ((0.08, 0.36), (0.6, 0.9)):
                for i in range(10):
                    ta = t0_ + (t1_ - t0_) * i / 10; tb = t0_ + (t1_ - t0_) * (i + 0.86) / 10
                    for sgn in (-1, 1):
                        pts = []
                        for tt in (ta, tb):
                            x, y, z = hull_pt(tt, math.pi / 2, h['L'], h['hb'], v.get('deck0', .75), .45, -.5 * h.get('depth', 1))
                            e = max(1e-4, 1 - (2 * tt - 1) ** 2); hw = h['hb'] * e ** 0.62 * 0.62
                            for zz in ((0.04 if sgn > 0 else -hw), (hw if sgn > 0 else -0.04)):
                                pts.append([x, y + 0.012, h['z'] + zz])
                        b0 = len(plates); plates += pts; Fp += [[b0, b0 + 1, b0 + 3], [b0, b0 + 3, b0 + 2]]
            sc.add(f'Solar_{nm}', plates, Fp, 'solar', N=[[0, 1, 0]] * len(plates))
    # canopy
    cx, cl = v.get('canopy_x', -0.4), v.get('canopy_len', 3.2)
    if v['layout'] == 'tri':
        S, P = 30, 30; r = np.zeros((S, P, 3))
        for i in range(S):
            u = i / (S - 1); x = cx + (u - .5) * cl; e = max(0, 1 - (2 * u - 1) ** 2) ** 0.5
            for j in range(P):
                a = math.pi * j / (P - 1) * 2
                r[i, j] = (x, v.get('deck0', .75) + 0.06 + 0.62 * e * max(0, math.sin(a)) * (1 if True else 0), 0.46 * e * math.cos(a) * (1 if math.sin(a) >= 0 else 0.0) if False else 0.5 * e * math.cos(a))
        V3, F3 = loft(r); sc.add('Canopy_Glass', V3, F3, 'glass')
    else:
        # central pod between hulls
        S, P = 36, 36; r = np.zeros((S, P, 3))
        for i in range(S):
            u = i / (S - 1); x = cx + (u - .5) * cl * 1.6; e = max(1e-3, 1 - (2 * u - 1) ** 2) ** 0.6
            for j in range(P):
                a = 2 * math.pi * j / P
                r[i, j] = (x, 1.45 + 0.55 * e * math.sin(a), 0.8 * e * math.cos(a))
        V3, F3 = loft(r); sc.add('Pod_Cabin', V3, F3, 'hull')
        S, P = 22, 24; r2 = np.zeros((S, P, 3))
        for i in range(S):
            u = i / (S - 1); x = cx + (u - .5) * cl * 1.0; e = max(1e-3, 1 - (2 * u - 1) ** 2) ** 0.5
            for j in range(P):
                a = math.pi * j / (P - 1) * 2
                r2[i, j] = (x + 0.4, 1.55 + 0.45 * e * max(0, math.sin(a)), 0.62 * e * math.cos(a))
        V3, F3 = loft(r2); sc.add('Canopy_Glass', V3, F3, 'glass')
    # amas / crossbeams / foils
    if v['layout'] == 'tri':
        zoff = v['ama_z']
        for sgn, tag in ((1, 'Port'), (-1, 'Stbd')):
            Ra = hull_mesh(v['ama_L'], 0.2, 0.05, .25, -.22, S=60, P=32); Va, Fa = loft(Ra); Va = Va.copy(); Va[:, 2] += sgn * zoff; Va[:, 0] += v.get('ama_x', -.6)
            sc.add(f'Ama_{tag}', Va, Fa, 'carbon')
            sc.add(f'Ama_Light_{tag}', *loft(tube(np.array([[v.get('ama_x', -.6) + (0.5 - i / 40) * v['ama_L'] * 0.9, 0.0, sgn * (zoff + 0.2)] for i in range(2, 38)]), 0.015, 8)), 'light')
        for k, xb in enumerate(v['beams']):
            for sgn in (1, -1):
                pth = []
                for i in range(20):
                    u = i / 19; z = sgn * (0.3 + (zoff - 0.3) * u); y = 0.85 + 0.45 * math.sin(math.pi * u * 0.9) - 0.65 * u ** 2
                    pth.append([xb + 0.35 * u * (-1 if k else 1) * 0.2, y, z])
                V4, F4 = loft(tube(np.array(pth), 0.065, 14, lambda q: 1 - 0.4 * q)); sc.add(f"Beam_{k}_{'P' if sgn>0 else 'S'}", V4, F4, 'carbon')
        foil_pos = [(v.get('ama_x', -.6) + 0.5, sgn * zoff, -0.3, f"Foil_{t}") for sgn, t in ((1, 'Port'), (-1, 'Stbd'))]
    else:
        for k, xb in enumerate(v['beams']):
            pth = np.array([[xb, 1.0 + 0.25 * math.sin(math.pi * u), (u * 2 - 1) * hulls[0]['z'] * 1.0] for u in np.linspace(0, 1, 24)])
            V4, F4 = loft(tube(pth, 0.075, 14)); sc.add(f'Beam_{k}', V4, F4, 'carbon')
        foil_pos = [(hulls[0]['L'] * 0.05, h['z'], -0.5 * h.get('depth', 1) - 0.05, f"Foil_{'Port' if h['z']>0 else 'Stbd'}") for h in hulls]
    for x, z, y0, nm in foil_pos:
        sp = np.linspace(0, -1.25, 14)
        Rs = foil_rings(sp, lambda s_: 0.34 - 0.08 * (-s_ / 1.25), 0.1, P=32)
        V5, F5 = loft(Rs)
        sc.add(nm, V5, F5, 'foil', pos=(x, y0, z))
        # horizontal foil with tip winglets as a separate node child-of-foil (kept in same mesh part for simplicity)
        Rh = foil_rings(np.linspace(-0.95, 0.95, 20), lambda s_: 0.22 - 0.06 * abs(s_) / 0.95, 0.08, P=28, axis='z')
        Rh = Rh.copy(); Rh[:, :, 1] += -1.25
        Vh, Fh = loft(Rh); sc.add(nm + '_Wing', Vh, Fh, 'foil', pos=(x, y0, z))
    # rudder foil
    hx = -hulls[0]['L'] * 0.5 + 0.9
    sc.add('Foil_Rudder', *loft(foil_rings(np.linspace(0, -1.0, 10), lambda s_: 0.3 - 0.1 * (-s_), 0.1, P=28)), 'foil', pos=(hx, -0.35, hulls[0]['z']))
    # wing sail(s)
    for k, wx in enumerate(v['wings']):
        H = v['wing_h']; ch0 = v['wing_chord']
        sp = np.linspace(0, H, 28)
        main = foil_rings(sp, lambda s_: ch0 * (1 - 0.42 * s_ / H) * 0.62, 0.15, P=40, twist_fn=lambda s_: 0.06 * s_ / H)
        V6, F6 = loft(main); sc.add(f'Wing_Main_{k}', V6, F6, 'wing', pos=(wx, v.get('deck0', .75) + 0.1, 0))
        flap = foil_rings(sp[1:], lambda s_: ch0 * (1 - 0.42 * s_ / H) * 0.36, 0.11, P=36)
        flap = flap.copy(); flap[:, :, 0] -= ch0 * (1 - 0.42 * 0.5) * 0.62 * 0.58
        V7, F7 = loft(flap); sc.add(f'Wing_Flap_{k}', V7, F7, 'wing', pos=(wx, v.get('deck0', .75) + 0.1, 0))
        if k == v.get('name_wing', 0):
            for sgn in (1, -1):
                nS, nC = 14, 16; Vd = []; Uv = []
                for i in range(nS + 1):
                    s_ = H * (0.16 + 0.62 * i / nS); chd = ch0 * (1 - 0.42 * s_ / H) * 0.62
                    for jj in range(nC + 1):
                        cf = 0.18 + 0.52 * jj / nC; yh = naca(cf, 0.15) * chd
                        tw = 0.06 * s_ / H
                        xl = -(cf - 0.25) * chd; zl = sgn * (yh + 0.02)
                        Vd.append([xl * math.cos(tw) - zl * math.sin(tw), s_, xl * math.sin(tw) + zl * math.cos(tw)])
                        Uv.append([i / nS, (1 - jj / nC) if sgn > 0 else jj / nC])
                Fd = []
                for i in range(nS):
                    for jj in range(nC):
                        a = i * (nC + 1) + jj; b = a + 1; c = a + nC + 2; d = a + nC + 1
                        Fd += ([[a, c, b], [a, d, c]] if sgn > 0 else [[a, b, c], [a, c, d]])
                sc.add(f"Name_Wing_{'P' if sgn>0 else 'S'}", Vd, Fd, 'decal_wing', pos=(wx, v.get('deck0', .75) + 0.1, 0), UV=Uv)
    # bow beak / nav light bar + stern pod
    sc.add('Stern_Pod', *loft(tube(np.array([[-hulls[0]['L'] * 0.5 + 0.35 - 0.5 * u, 0.1 - 0.05 * u, hulls[0]['z']] for u in np.linspace(0, 1, 12)]), 0.13, 14, lambda q: 1 - 0.7 * q)), 'dark')
    return sc

def write_glb(sc, path):
    chunks = bytearray(); bvs = []; accs = []; meshes = []; nodes = []; mats = []; matidx = {}; images = []; textures = []
    def bv(data, target=None):
        while len(chunks) % 4: chunks.append(0)
        o = len(chunks); chunks.extend(data); d = dict(buffer=0, byteOffset=o, byteLength=len(data))
        if target: d['target'] = target
        bvs.append(d); return len(bvs) - 1
    imgs = {'decal_hull': png_name(NAME, 1024, 160), 'decal_wing': png_name(NAME, 1536, 224)}
    texid = {}
    for k, data in imgs.items():
        images.append(dict(bufferView=bv(data), mimeType='image/png')); textures.append(dict(source=len(images) - 1)); texid[k] = len(textures) - 1
    def getmat(key):
        if key in matidx: return matidx[key]
        if key in texid:
            m = dict(name=key, pbrMetallicRoughness=dict(baseColorTexture=dict(index=texid[key]), baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=.5), alphaMode='BLEND', doubleSided=True)
        else:
            d = sc.mats[key]; c = d['color']; c = c if len(c) == 4 else c + [1]
            m = dict(name=key, pbrMetallicRoughness=dict(baseColorFactor=c, metallicFactor=d['metal'], roughnessFactor=d['rough']))
            if d.get('blend') or d.get('double'): m['doubleSided'] = True
            if d.get('blend'): m['alphaMode'] = 'BLEND'
            if d.get('emissive'): m['emissiveFactor'] = d['emissive']
        mats.append(m); matidx[key] = len(mats) - 1; return matidx[key]
    for p in sc.parts:
        V, N, F = p['V'], p['N'], p['F']
        va = len(accs); accs.append(dict(bufferView=bv(V.tobytes(), 34962), componentType=5126, count=len(V), type='VEC3', min=V.min(0).tolist(), max=V.max(0).tolist()))
        na = len(accs); accs.append(dict(bufferView=bv(N.tobytes(), 34962), componentType=5126, count=len(N), type='VEC3'))
        attrs = dict(POSITION=va, NORMAL=na)
        if p['UV'] is not None:
            ua = len(accs); accs.append(dict(bufferView=bv(p['UV'].tobytes(), 34962), componentType=5126, count=len(p['UV']), type='VEC2')); attrs['TEXCOORD_0'] = ua
        ia = len(accs); accs.append(dict(bufferView=bv(F.reshape(-1).tobytes(), 34963), componentType=5125, count=int(F.size), type='SCALAR'))
        meshes.append(dict(name=p['name'], primitives=[dict(attributes=attrs, indices=ia, material=getmat(p['mat']))]))
        nodes.append(dict(name=p['name'], mesh=len(meshes) - 1, translation=[float(q) for q in p['pos']]))
    while len(chunks) % 4: chunks.append(0)
    j = dict(asset=dict(version='2.0', generator='gen_future_boat.py'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, materials=mats,
             buffers=[dict(byteLength=len(chunks))], bufferViews=bvs, accessors=accs, images=images, textures=textures)
    jb = json.dumps(j, separators=(',', ':')).encode(); jb += b' ' * ((4 - len(jb) % 4) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(chunks)) + struct.pack('<I', len(jb)) + b'JSON' + jb + struct.pack('<I', len(chunks)) + b'BIN\x00' + bytes(chunks)
    open(path, 'wb').write(out)

VARIANTS = {
 'aeon12': dict(layout='tri', L=12, hull=[.95, .96, .98, 1], accent=[0, .75, .9, 1], hulls=[dict(z=0, L=12, hb=.55)], ama_z=3.3, ama_L=7, ama_x=-.6, beams=[1.4, -2.2], wings=[.8], wing_h=10.5, wing_chord=2.6),
 'aeon9':  dict(layout='tri', L=9.5, hull=[.2, .24, .3, 1], accent=[1, .45, .1, 1], hulls=[dict(z=0, L=9.5, hb=.48)], ama_z=2.6, ama_L=5.5, ama_x=-.4, beams=[1.0, -1.6], wings=[.5], wing_h=8.2, wing_chord=2.1, canopy_len=2.6),
 'nova13': dict(layout='cat', L=13, hull=[.93, .95, .97, 1], accent=[.55, .3, 1, 1], hulls=[dict(z=2.3, L=13, hb=.45, name='Hull_Port', solar=True), dict(z=-2.3, L=13, hb=.45, name='Hull_Stbd', solar=True)], beams=[3.2, -3.8], wings=[1.2], wing_h=11.5, wing_chord=2.8, canopy_x=-.8, name_hull=0),
 'nova10': dict(layout='cat', L=10, hull=[.1, .35, .42, 1], accent=[.2, 1, .6, 1], hulls=[dict(z=1.9, L=10, hb=.4, name='Hull_Port'), dict(z=-1.9, L=10, hb=.4, name='Hull_Stbd')], beams=[2.4, -3.0], wings=[.8], wing_h=9, wing_chord=2.3, canopy_x=-.8, name_hull=0),
 'orca15': dict(layout='tri', L=15, hull=[.08, .09, .12, 1], accent=[1, .85, .2, 1], hulls=[dict(z=0, L=15, hb=.62)], ama_z=4.0, ama_L=9, ama_x=-.8, beams=[2.2, -3.2], wings=[2.2, -2.4], wing_h=12.5, wing_chord=2.7, canopy_len=4.0, name_wing=0),
}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for k, v in VARIANTS.items():
        sc = build(v); write_glb(sc, os.path.join(OUT, f'{k}.glb')); print(k, sum(len(p['V']) for p in sc.parts), 'verts', len(sc.parts), 'parts')
