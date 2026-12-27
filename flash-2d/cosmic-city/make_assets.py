#!/usr/bin/env python3
"""Cosmic City - 16-bit style background + enemy assets.

Pure standard-library pixel renderer (no Pillow needed). Every colour is built
from the Mega Drive / Genesis 3-bit-per-channel levels so the art keeps that
early-90s console look. Run:  python3 make_assets.py
"""
import base64
import math
import os
import random
import struct
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "assets")

LV = [0, 36, 72, 109, 145, 182, 218, 255]          # Genesis channel levels


def g(r, gr, b):
    return (LV[r], LV[gr], LV[b])


def snap(c):
    return tuple(min(LV, key=lambda v: abs(v - ch)) for ch in c)


def blend(a, b, k):
    return tuple(a[i] + (b[i] - a[i]) * k for i in range(3))


BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def dith(x, y, t):
    """Ordered dither: True for a fraction t of pixels."""
    return t > (BAYER[y & 3][x & 3] + 0.5) / 16.0


def hsh(*a):
    h = 2166136261
    for v in a:
        h ^= int(v) & 0xFFFFFFFF
        h = (h * 16777619) & 0xFFFFFFFF
        h ^= h >> 13
    h = (h * 0x5BD1E995) & 0xFFFFFFFF
    h ^= h >> 15
    return h


# ---------------------------------------------------------------- canvas ----
class Canvas:
    def __init__(self, w, h, fill=None, wrap=False):
        self.w, self.h, self.wrap = w, h, wrap
        self.px = [fill] * (w * h)

    def set(self, x, y, c):
        x = int(x)
        y = int(y)
        if self.wrap:
            x %= self.w
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[y * self.w + x] = c

    def get(self, x, y):
        x = int(x)
        y = int(y)
        if self.wrap:
            x %= self.w
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[y * self.w + x]
        return None

    def rect(self, x, y, w, h, c):
        for yy in range(int(y), int(y) + int(h)):
            for xx in range(int(x), int(x) + int(w)):
                self.set(xx, yy, c)

    def hline(self, x0, x1, y, c):
        for xx in range(int(x0), int(x1) + 1):
            self.set(xx, y, c)

    def vline(self, x, y0, y1, c):
        for yy in range(int(y0), int(y1) + 1):
            self.set(x, yy, c)

    def line(self, x0, y0, x1, y1, c):
        x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        while True:
            self.set(x0, y0, c)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def blit(self, src, ox, oy):
        for y in range(src.h):
            row = y * src.w
            for x in range(src.w):
                p = src.px[row + x]
                if p is not None:
                    self.set(ox + x, oy + y, p)

    def colors(self):
        return {p for p in self.px if p is not None}

    def png(self, scale=1):
        w, h = self.w * scale, self.h * scale
        raw = bytearray()
        for y in range(self.h):
            row = bytearray()
            base = y * self.w
            for x in range(self.w):
                p = self.px[base + x]
                row += (bytes((p[0], p[1], p[2], 255)) if p else b"\0\0\0\0") * scale
            raw += (b"\0" + bytes(row)) * scale

        def chunk(t, d):
            return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

        return (b"\x89PNG\r\n\x1a\n"
                + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
                + chunk(b"IEND", b""))

    def save(self, path, scale=1):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(self.png(scale))


def tri_iter(a, b, c):
    """Yield (x, y, wa, wb, wc) for pixel centres inside triangle abc."""
    minx = int(math.floor(min(a[0], b[0], c[0])))
    maxx = int(math.ceil(max(a[0], b[0], c[0])))
    miny = int(math.floor(min(a[1], b[1], c[1])))
    maxy = int(math.ceil(max(a[1], b[1], c[1])))
    den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(den) < 1e-9:
        return
    for y in range(miny, maxy + 1):
        for x in range(minx, maxx + 1):
            px, py = x + 0.5, y + 0.5
            wa = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / den
            wb = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / den
            wc = 1.0 - wa - wb
            if wa >= -1e-6 and wb >= -1e-6 and wc >= -1e-6:
                yield x, y, wa, wb, wc


def outline(c, ink, y_from=0, pick=None):
    """1px outer outline around everything opaque (4-neighbourhood)."""
    todo = []
    for y in range(y_from, c.h):
        for x in range(c.w):
            if c.get(x, y) is None:
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    p = c.get(nx, ny)
                    if p is not None and ny >= y_from:
                        todo.append((x, y, pick(p) if pick else ink))
                        break
    for x, y, col in todo:
        c.set(x, y, col)


# ------------------------------------------------------------------- sky ----
SKY_H = 256                      # 32 rows taller than the screen so it can drift as the camera climbs
SKY = [(0, g(0, 0, 1)), (18, g(1, 0, 2)), (36, g(2, 0, 3)), (52, g(3, 0, 3)), (68, g(4, 0, 2)),
       (84, g(5, 1, 1)), (98, g(6, 2, 0)), (112, g(7, 3, 0)), (124, g(7, 4, 0)),
       (134, g(7, 5, 1)), (144, g(7, 6, 2)), (154, g(7, 7, 4))]


def make_sky(W=320, H=SKY_H, bands=SKY, stars=90, fade=6, levels=3):
    c = Canvas(W, H)
    for y in range(H):
        i = max(k for k, (y0, _) in enumerate(bands) if y >= y0)
        col = bands[i][1]
        nxt = bands[i + 1] if i + 1 < len(bands) else None
        for x in range(W):
            cc = col
            if nxt:
                d = nxt[0] - y
                if d <= fade:
                    t = (min(levels - 1, (fade - d) * levels // fade) + 1.0) / (levels + 1)
                    if dith(x, y, t):
                        cc = nxt[1]
            c.set(x, y, cc)
    rnd = random.Random(4)
    for _ in range(stars):
        y = int(80 * rnd.random() ** 1.5)
        x = rnd.randrange(W)
        c.set(x, y, g(7, 6, 7) if rnd.random() < 0.35 else g(4, 3, 6) if y < 52 else g(6, 3, 4))
    return c


# ----------------------------------------------------------- robo planet ----
# A dark machine world, after the Issue 20 cover: rectilinear "circuit" plating that follows
# latitude and longitude, an equatorial seam, and only a crescent of sunset light on the
# lower-left limb. The night side is near-black steel, picked out by its seams and lights.
PLANET_RAMP = [g(0, 0, 1), g(1, 1, 2), g(2, 2, 3), g(3, 3, 4), g(4, 4, 5), g(6, 5, 6)]
PLANET_LIGHTS = [g(6, 4, 2), g(6, 4, 2), g(7, 6, 3), g(6, 1, 1)]
PLANET_TILT, PLANET_ROLL = 15.0, -9.0          # degrees: pole leans toward the viewer / sideways
PLANET_SUN = (-0.55, 0.58, -0.60)              # behind and below-left: leaves a crescent


def planet_blocks(rows=40, cols=72, seed=20):
    """Pack the latitude/longitude grid with random rectangles (the plating)."""
    rnd = random.Random(seed)
    grid = [[-1] * cols for _ in range(rows)]
    info = []
    step = 180.0 / rows

    def coarse(r):                              # wider plates toward the poles
        a = abs(-90 + (r + 0.5) * step)
        return 1 if a < 60 else 3 if a < 78 else 9

    for r in range(rows):
        k = coarse(r)
        for c0 in range(cols):
            if grid[r][c0] != -1:
                continue
            w = min(rnd.choice((1, 2, 2, 3, 3, 4, 5, 7)) * k, cols - c0)
            h = rnd.choice((1, 1, 1, 2, 2, 3))
            while w > 1 and any(grid[r][c0 + i] != -1 for i in range(w)):
                w -= 1
            hh = 1
            while (hh < h and r + hh < rows and coarse(r + hh) == k and (r + hh) != rows // 2
                   and all(grid[r + hh][c0 + i] == -1 for i in range(w))):
                hh += 1                         # never straddles the equator
            bid = len(info)
            info.append((r, c0, hh, w))
            for rr in range(r, r + hh):
                for i in range(w):
                    grid[rr][c0 + i] = bid
    return grid, info


def make_robo_planet(D=184, pad=4):
    S = D + pad * 2
    c = Canvas(S, S)
    R = D / 2.0
    cx = cy = S / 2.0

    def norm(v):
        m = math.sqrt(sum(a * a for a in v))
        return tuple(a / m for a in v)

    def dot(a, b):
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

    def cross(a, b):
        return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])

    tilt, roll = math.radians(PLANET_TILT), math.radians(PLANET_ROLL)
    P = (math.cos(tilt) * math.sin(roll), -math.cos(tilt) * math.cos(roll), math.sin(tilt))   # north pole
    U = norm(cross(P, (0.0, 0.0, 1.0)))
    V = cross(P, U)
    Lt = norm(PLANET_SUN)
    rows, cols = 40, 72
    grid, blocks = planet_blocks(rows, cols)
    lat_step, lon_step = 180.0 / rows, 360.0 / cols

    px = {}
    for y in range(S):
        for x in range(S):
            dx = (x + 0.5 - cx) / R
            dy = (y + 0.5 - cy) / R
            r2 = dx * dx + dy * dy
            if r2 > 1.0:
                continue
            n = (dx, dy, math.sqrt(1.0 - r2))
            lam = dot(n, Lt)
            lat = math.degrees(math.asin(max(-1.0, min(1.0, dot(n, P)))))
            lon = (math.degrees(math.atan2(dot(n, V), dot(n, U))) + 630.0) % 360.0   # wrap seam at the back
            fr_ = (lat + 90.0) / lat_step
            fc_ = lon / lon_step
            bid = grid[min(rows - 1, int(fr_))][min(cols - 1, int(fc_))]
            r0, c0, hh, w = blocks[bid]
            fv, fu = (fr_ - r0) / hh, (fc_ - c0) / w
            seam = abs(lat) < 0.9
            bh = hsh(bid, 31)
            sub = 0
            if w >= 2 and (bh & 3) != 0:                     # a stepped inset: gives the maze its jogs
                a = 0.2 + 0.1 * ((bh >> 2) % 4)
                b = a + 0.3 + 0.1 * ((bh >> 4) % 3)
                if a < fu < b and ((fv > 0.5) if (bh >> 6) & 1 else (fv < 0.5)):
                    sub = 1
            px[(x, y)] = (lam, -1 if seam else bid * 2 + sub, r2, bid, sub, seam, lat)

    lines = set()
    for (x, y), q in px.items():
        a, b = px.get((x + 1, y)), px.get((x, y + 1))
        if (a is not None and a[1] != q[1]) or (b is not None and b[1] != q[1]):
            lines.add((x, y))

    for (x, y), (lam, pid, r2, bid, sub, seam, lat) in px.items():
        bh = hsh(bid, 77)
        is_line = (x, y) in lines
        if lam > 0.0:                                        # the sunlit crescent
            f = 2.0 + (lam ** 0.7) * 2.7
            lvl = int(f)
            fr = f - lvl
            if fr > 0.56 or (fr > 0.46 and ((x + y) & 1)):
                lvl += 1
            lvl += (-1, 0, 0, 0, 0, 1)[bh % 6]
            if sub:
                lvl += 1 if (bh >> 9) & 1 else -1
            if seam or is_line:
                lvl -= 2
            elif (x - 1, y) in lines or (x, y + 1) in lines:
                lvl += 1                                     # sun-facing lip of a seam
            lvl = max(0, min(5, lvl))
        else:                                                # the night side: dark, but still readable
            v = bh % 9
            lvl = 2 if v == 0 else 0 if v == 1 else 1
            if sub:
                lvl = 2 if lvl == 1 else 1
            if seam or is_line:
                lvl = 0
            elif lam > -0.07 and ((x + y) & 1):
                lvl = max(lvl, 2)                            # soft terminator
            if r2 > 0.955:
                lvl = max(lvl, 2)                            # faint limb against the sky
        col = PLANET_RAMP[lvl]
        if lam < -0.10 and r2 < 0.92:                        # lights on the night side
            h = hsh(x, y, 9)
            if seam:
                if x % 6 == 0 and abs(lat) < 0.45:
                    col = PLANET_LIGHTS[3 if h % 3 else 0]
            elif not is_line:
                if hsh(bid, 5) % 6 == 0:                     # a lit district
                    if x % 2 == 0 and y % 3 == 0 and h % 5 < 3:
                        col = PLANET_LIGHTS[(h >> 8) % 4]
                elif h % 170 == 0:
                    col = PLANET_LIGHTS[(h >> 8) % 4]
        c.set(x, y, col)
    return c


# ---------------------------------------------------------------- clouds ----
def make_clouds(W=512, H=72, cols=(g(7, 6, 5), g(7, 4, 5), g(5, 3, 5)), fat=1.0):
    c = Canvas(W, H, wrap=True)
    HI, BODY, SH = cols                                     # lit belly, body, top

    def lens(cx, cy, L, T, seed):
        T = T * fat
        for dx in range(-L, L + 1):
            u = dx / float(L)
            prof = (1 - u * u) ** 0.75
            bump = 0.82 + 0.18 * math.sin(dx * 0.35 + seed) * math.sin(dx * 0.13 + seed * 2)
            y0 = int(round(cy - T * prof * bump))
            y1 = int(round(cy + T * 0.45 * prof))
            n = y1 - y0 + 1
            for yy in range(y0, y1 + 1):
                k = (yy - y0) / float(max(1, n - 1))
                if n >= 4 and yy >= y1 - (1 if n >= 9 else 0):
                    col = HI                                # sun-lit belly
                elif n >= 3 and (k < 0.3 or (k < 0.44 and ((cx + dx + yy) & 1))):
                    col = SH                                # cool top
                else:
                    col = BODY
                c.set(cx + dx, yy, col)

    def cloud(cx, cy, L, T, seed):
        lens(int(cx - L * 0.38), int(cy - T * 0.55), int(L * 0.55), max(2, int(T * 0.7)), seed + 1)
        lens(int(cx + L * 0.42), int(cy + T * 0.35), int(L * 0.5), max(2, int(T * 0.6)), seed + 2)
        lens(cx, cy, L, T, seed)

    cloud(74, 46, 62, 11, 1)
    cloud(236, 22, 46, 8, 2)
    cloud(366, 50, 72, 12, 3)
    cloud(478, 24, 38, 7, 4)
    lens(152, 62, 30, 4, 5)
    lens(304, 10, 26, 4, 6)
    lens(18, 13, 32, 5, 7)
    lens(430, 66, 22, 3, 8)
    return c


# ------------------------------------------------------------- the tower ----
TOWER_HAZE = (g(7, 5, 4), 0.36)          # colour and amount of distance haze


def make_tower(haze=TOWER_HAZE):
    W, H = 96, 136
    c = Canvas(W, H)
    cx = 48
    T_HI, T_L, T_M, T_S = g(7, 7, 5), g(7, 5, 3), g(6, 4, 2), g(4, 2, 1)
    S_HI, PINK = g(7, 7, 6), g(7, 5, 5)
    B_HI, B_L, B_M, B_S = g(3, 5, 7), g(1, 3, 6), g(1, 2, 4), g(0, 1, 3)
    INK = g(2, 0, 1)
    LAMP, BEACON = g(7, 7, 2), g(7, 1, 1)
    GOLD = (T_HI, T_L, T_M, T_S)
    DISC = (S_HI, T_HI, T_L, T_M)
    UNDER = (T_L, T_M, T_S, T_S)

    def span(y, hw, cols, cuts=(0.16, 0.46, 0.8)):
        hw = int(round(hw))
        x0, x1 = cx - hw, cx + hw
        n = x1 - x0 + 1
        for xx in range(x0, x1 + 1):
            u = (xx - x0 + 0.5) / n
            col = cols[0] if u < cuts[0] else cols[1] if u < cuts[1] else cols[2] if u < cuts[2] else cols[3]
            c.set(xx, y, col)
        return x0, x1

    SH0, PK, NOTCH, PX, FOOT = 48, 90, 126, 19, 44

    def shaft_hw(y):
        if y >= PK:
            return PX
        return 5 + (PX - 5) * ((y - SH0) / float(PK - SH0)) ** 1.7

    # shaft: a bottle-shaped flare whose skirt lands exactly on the two blue peaks,
    # then runs down between them as the gold V
    for y in range(SH0, NOTCH + 1):
        span(y, shaft_hw(y), GOLD, cuts=(0.14, 0.42, 0.74))
    for y in range(SH0 + 8, NOTCH):                         # fluting + centre seam
        hw = shaft_hw(y)
        if y % 2 == 0:
            c.set(cx - int(hw * 0.36), y, T_M)
            c.set(cx + int(hw * 0.30), y, T_S)
        if y % 4 < 2:
            c.set(cx, y, T_S)
    for xx in (cx - 2, cx + 2):                             # paired windows under the neck
        c.set(xx, SH0 + 3, T_S)
        c.set(xx, SH0 + 4, T_S)

    # neck + thin ring
    for y in range(41, SH0):
        span(y, 5, GOLD)
    span(43, 10, (T_L, T_M, T_S, T_S))
    span(44, 10, (T_M, T_S, T_S, T_S))

    # saucer: under-bowl, wide lens deck, striped dome, cone roof
    for y, hw in zip(range(36, 41), (20, 15, 11, 8, 6)):
        span(y, hw, UNDER, cuts=(0.1, 0.36, 0.7))
    for y, hw in zip(range(30, 36), (24, 27, 28, 28, 27, 24)):
        x0, x1 = span(y, hw, DISC, cuts=(0.1, 0.4, 0.78))
        if y in (32, 33):
            for xx in range(x0 + 3, x1 - 2):
                if (xx - x0) % 3 != 0:
                    c.set(xx, y, LAMP if (xx - x0) / float(x1 - x0) < 0.72 else T_M)
    for k, (y, hw) in enumerate(zip(range(23, 30), (8, 9, 12, 12, 15, 15, 16))):
        cols = DISC if k % 2 == 0 else (T_HI, PINK, PINK, T_M)
        span(y, hw, cols, cuts=(0.14, 0.5, 0.8))
    for y, hw in zip(range(16, 23), (1, 2, 3, 4, 5, 6, 7)):
        span(y, hw, GOLD)

    # blue twin-peak base
    for y in range(PK, H):
        t = (y - PK) / float(H - PK)
        outer = PX + (FOOT - PX) * t
        inner = PX * (1 - min(1.0, (y - PK) / float(NOTCH - PK)))
        for side in (-1, 1):
            xa, xb = cx + side * inner, cx + side * outer
            x0, x1 = (int(round(xb)), int(round(xa))) if side < 0 else (int(round(xa)), int(round(xb)))
            ridge = cx + side * PX + (y - PK) * 0.10
            for xx in range(x0, x1 + 1):
                if side < 0:
                    col = B_L if xx < ridge else B_M
                else:
                    col = B_L if xx < ridge else B_S
                c.set(xx, y, col)
    for y in range(PK, H):                                  # rim light on lit edges
        for xx in range(W):
            if c.get(xx, y) == B_L and c.get(xx - 1, y) not in (B_L, B_HI):
                c.set(xx, y, B_HI)
    rnd = random.Random(8)
    for y in (116, 122, 128, 133):                          # tiny lit windows = scale
        for xx in range(4, W - 4, 2):
            if c.get(xx, y) in (B_M, B_S) and rnd.random() < 0.34:
                c.set(xx, y, LAMP)

    outline(c, INK, y_from=16)

    # spire + beacon (after the outline so it stays needle thin)
    c.vline(cx, 1, 15, T_S)
    for y in (6, 11):
        c.hline(cx - 1, cx + 1, y, T_S)
    c.set(cx, 0, BEACON)

    if haze:                                                # fade into the distance
        hz, k = haze
        for i, p in enumerate(c.px):
            if p is not None:
                c.px[i] = snap(blend(p, hz, k))
    return c


# ------------------------------------------------------------- buildings ----
def windows(c, x0, y0, w, h, pal, style, rnd, lod):
    if w < 3 or h < 5:
        return
    p_lit = 0.11 if lod == 2 else 0.07
    if style == "grid":
        pw, ph_, ww, wh = (3, 4, 2, 2) if lod == 2 else (2, 4, 1, 2)
        for yy in range(y0 + 2, y0 + h - wh, ph_):
            for xx in range(x0 + 1, x0 + w - ww, pw):
                r = rnd.random()
                col = pal["win"] if r < p_lit else pal["win2"] if r < p_lit * 1.4 else pal["face_d"] if r < 0.8 else pal["face_l"]
                c.rect(xx, yy, ww, wh, col)
    elif style == "bands":
        for yy in range(y0 + 2, y0 + h - 1, 3):
            c.hline(x0 + 1, x0 + w - 2, yy, pal["face_d"])
            if rnd.random() < 0.3 and w > 5:
                sx = rnd.randint(x0 + 1, x0 + w - 4)
                for k in range(rnd.randint(1, 3)):
                    c.set(sx + k, yy, pal["win"])
    elif style == "stripes":
        for xx in range(x0 + 1, x0 + w - 1, 2):
            c.vline(xx, y0 + 2, y0 + h - 1, pal["face_d"])
        for yy in range(y0 + 12, y0 + h - 2, 18):
            c.hline(x0, x0 + w - 1, yy, pal["face_l"])
            c.hline(x0, x0 + w - 1, yy + 1, pal["face"])
    elif style == "glass":
        for by in range(y0 + 2, y0 + h - 3, 4):
            for bx in range(x0 + 1, x0 + w - 3, 4):
                k = hsh(bx, by, 3) % 5
                col = pal["face_l"] if k < 2 else pal["face_d"] if k < 4 else pal["win"] if rnd.random() < 0.3 else None
                if col:
                    c.rect(bx, by, 3, 3, col)
    elif style == "cols":
        for xx in range(x0 + 1, x0 + w - 1, 3):
            c.vline(xx, y0 + 2, y0 + h - 2, pal["face_d"])
            yy = y0 + 2 + rnd.randint(0, 6)
            while yy < y0 + h - 5:
                if rnd.random() < 0.3:
                    n = rnd.randint(1, 3)
                    c.vline(xx, yy, yy + n, pal["win"] if rnd.random() < 0.7 else pal["win2"])
                    yy += n
                yy += rnd.randint(4, 10)
    elif style == "big":
        for by in range(y0 + 2, y0 + h - 6, 7):
            for bx in range(x0 + 1, x0 + w - 4, 5):
                k = hsh(bx, by, 7) % 7
                c.rect(bx, by, 4, 5, pal["face_l"] if k < 2 else pal["face_d"] if k < 6 else pal["win"])
    elif style == "diag":
        for yy in range(y0 + 1, y0 + h):
            for xx in range(x0, x0 + w):
                if (xx + yy) % 5 == 0:
                    c.set(xx, yy, pal["face_d"])
    else:  # dots
        for yy in range(y0 + 3, y0 + h - 3, 5):
            for xx in range(x0 + 2, x0 + w - 2, 3):
                r = rnd.random()
                if r < 0.85:
                    col = pal["win"] if r < p_lit else pal["face_d"]
                    c.set(xx, yy, col)
                    c.set(xx, yy + 1, col)


def side_windows(c, x, y0, sw, h, pal, style, lod):
    if sw < 3:
        return
    if style == "stripes":
        for xx in range(x + 2, x + sw, 2):
            c.vline(xx, y0 + 2, y0 + h - 1, pal["lit_d"])
    else:
        step = 4 if style in ("grid", "glass") else 3 if style == "bands" else 5
        for yy in range(y0 + 2, y0 + h - 1, step):
            c.hline(x + 1, x + sw - 2 if sw > 3 else x + sw - 1, yy, pal["lit_d"])


def box(c, x, y0, w, base, pal, style, rnd, lod):
    h = base - y0
    if h <= 0 or w <= 0:
        return 0
    sw = max(1 if w < 6 else 2, int(round(w * 0.28)))
    c.rect(x, y0, sw, h, pal["lit"])
    c.rect(x + sw, y0, w - sw, h, pal["face"])
    c.vline(x, y0, base - 1, pal["edge"])
    c.hline(x, x + sw - 1, y0, pal["edge"])
    c.hline(x + sw, x + w - 1, y0, pal["face_l"])
    windows(c, x + sw, y0 + 1, w - sw, h - 1, pal, style, rnd, lod)
    side_windows(c, x, y0 + 1, sw, h - 1, pal, style, lod)
    return sw


def mast(c, x, y, n, pal):
    c.vline(x, y - n, y - 1, pal["face"])


def crown_flat(c, x, y0, w, pal, rnd, sw):
    k = rnd.random()
    if w >= 12 and k < 0.65:
        bw = max(4, w // 3)
        bx = x + rnd.randint(2, max(2, w - bw - 2))
        bh = rnd.randint(2, 5)
        c.rect(bx, y0 - bh, bw, bh, pal["face"])
        c.vline(bx, y0 - bh, y0 - 1, pal["lit"])
        c.hline(bx, bx + bw - 1, y0 - bh, pal["face_l"])
    if k > 0.35:
        mast(c, x + rnd.randint(1, max(1, w - 2)), y0, rnd.randint(4, 12), pal)


def crown_setback(c, x, y0, w, pal, rnd, sw):
    tiers = 2 if w < 16 else 3
    bx, bw, y = x, w, y0
    for i in range(tiers):
        inset = max(1, bw // 6)
        bx += inset
        bw -= 2 * inset
        if bw < 3:
            break
        th = rnd.randint(3, 6) + (3 if i == tiers - 1 else 0)
        s = max(1, int(round(bw * 0.28)))
        c.rect(bx, y - th, s, th, pal["lit"])
        c.rect(bx + s, y - th, bw - s, th, pal["face"])
        c.vline(bx, y - th, y - 1, pal["edge"])
        c.hline(bx + s, bx + bw - 1, y - th, pal["face_l"])
        for yy in range(y - th + 2, y - 1, 3):
            c.hline(bx + s + 1, bx + bw - 2, yy, pal["face_d"])
        y -= th
    mast(c, bx + bw // 2, y, rnd.randint(5, 14), pal)


def crown_pyramid(c, x, y0, w, pal, rnd, sw):
    hh = max(3, int(w * rnd.uniform(0.5, 0.85)))
    apex = x + w / 2.0
    for i in range(hh):
        t = (i + 1) / float(hh)
        hw = (w / 2.0) * (1 - t)
        xl = int(round(apex - hw))
        xr = int(round(apex + hw)) - 1
        ridge = (x + sw) + (apex - (x + sw)) * t
        for xx in range(xl, max(xl, xr) + 1):
            col = pal["lit"] if xx < ridge else pal["face"]
            if xx == xl:
                col = pal["edge"]
            c.set(xx, y0 - 1 - i, col)
    if rnd.random() < 0.6:
        mast(c, int(apex), y0 - hh, rnd.randint(3, 8), pal)


def crown_slant(c, x, y0, w, pal, rnd, sw):
    hh = max(4, int(w * rnd.uniform(0.5, 0.9)))
    left_high = rnd.random() < 0.6
    for i in range(hh):
        t = i / float(hh)
        if left_high:
            xl, xr = x, x + int(round(w * (1 - t))) - 1
        else:
            xl, xr = x + int(round(w * t)), x + w - 1
        for xx in range(xl, xr + 1):
            col = pal["lit"] if xx < x + sw else pal["face"]
            if (left_high and xx == xr) or (not left_high and xx == xl):
                col = pal["face_l"] if left_high else pal["edge"]
            elif xx == x and left_high:
                col = pal["edge"]
            elif (y0 - 1 - i - xx) % 4 == 0 and xx >= x + sw:
                col = pal["face_d"]
            c.set(xx, y0 - 1 - i, col)


def crown_deco(c, x, y0, w, pal, rnd, sw):
    """Stepped art-deco sunburst crown with a needle."""
    hh = int(w * 1.25)
    cxm = x + w / 2.0
    top = y0
    for i in range(hh):
        t = i / float(hh)
        hw = (w / 2.0) * (1 - t ** 1.6)
        hw = max(0.6, math.floor(hw / 1.0))
        xl = int(round(cxm - hw))
        xr = int(round(cxm + hw)) - 1
        for xx in range(xl, max(xl, xr) + 1):
            dxn = (xx + 0.5 - cxm) / max(1.0, hw)
            bandi = int((i + 5.0 * dxn * dxn) // 3)
            litside = dxn < -0.3
            if bandi % 2 == 0:
                col = pal["lit"] if litside else pal["face_l"]
            else:
                col = pal["lit_d"] if litside else pal["face"]
            if xx == xl:
                col = pal["edge"]
            c.set(xx, y0 - 1 - i, col)
        top = y0 - 1 - i
    for k in range(2, hh - 4, 6):                           # triangular windows
        c.set(int(cxm), y0 - 1 - k, pal["win"])
    mast(c, int(cxm), top, max(6, int(w * 0.7)), pal)


def crown_dome(c, x, y0, w, pal, rnd, sw):
    hh = max(3, int(w * 0.46))
    cxm = x + w / 2.0
    for i in range(hh):
        t = (i + 0.5) / hh
        rw = (w / 2.0) * math.sqrt(max(0.0, 1 - t * t))
        xl = int(round(cxm - rw))
        xr = int(round(cxm + rw)) - 1
        for xx in range(xl, xr + 1):
            u = (xx - xl + 0.5) / float(max(1, xr - xl + 1))
            col = pal["edge"] if u < 0.1 else pal["lit"] if u < 0.36 else pal["face_l"] if u < 0.66 else pal["face"]
            c.set(xx, y0 - 1 - i, col)
    mast(c, int(cxm), y0 - hh, rnd.randint(3, 7), pal)


def crown_notch(c, x, y0, w, pal, rnd, sw):
    pw = max(2, w // 3)
    ph_ = rnd.randint(4, 9)
    c.rect(x, y0 - ph_, pw, ph_, pal["face"])
    c.rect(x, y0 - ph_, min(sw, pw), ph_, pal["lit"])
    c.vline(x, y0 - ph_, y0 - 1, pal["edge"])
    c.hline(x + min(sw, pw), x + pw - 1, y0 - ph_, pal["face_l"])
    c.rect(x + w - pw, y0 - ph_ + 2, pw, ph_ - 2, pal["face"])
    c.hline(x + w - pw, x + w - 1, y0 - ph_ + 2, pal["face_l"])
    if rnd.random() < 0.5:
        mast(c, x + w - pw // 2 - 1, y0 - ph_ + 2, rnd.randint(4, 9), pal)


def crown_billboard(c, x, y0, w, pal, rnd, sw):
    """Rooftop sign on struts (a nod to the 'this space for rent' gag)."""
    bw = min(w - 4, rnd.randint(14, 20))
    bh = 8
    bx = x + (w - bw) // 2
    by = y0 - bh - 3
    c.vline(bx + 2, by + bh, y0 - 1, pal["face"])
    c.vline(bx + bw - 3, by + bh, y0 - 1, pal["face"])
    c.rect(bx, by, bw, bh, pal["face"])
    c.rect(bx + 1, by + 1, bw - 2, bh - 2, pal["edge"])
    for yy in (by + 2, by + 5):
        xx = bx + 2
        while xx < bx + bw - 3:
            n = rnd.randint(1, 3)
            c.hline(xx, min(xx + n - 1, bx + bw - 3), yy, pal["face_d"])
            xx += n + 1


def crown_tank(c, x, y0, w, pal, rnd, sw):
    tx = x + rnd.randint(1, max(1, w - 9))
    c.set(tx + 1, y0 - 1, pal["face"])
    c.set(tx + 5, y0 - 1, pal["face"])
    c.rect(tx, y0 - 6, 7, 5, pal["face"])
    c.rect(tx, y0 - 6, 2, 5, pal["lit"])
    c.hline(tx + 1, tx + 5, y0 - 7, pal["face_l"])
    c.hline(tx + 2, tx + 4, y0 - 8, pal["face"])
    if w >= 20:
        ax = x + w - 8 if tx < x + w // 2 else x + 2
        c.rect(ax, y0 - 3, 5, 3, pal["face"])
        c.hline(ax, ax + 4, y0 - 3, pal["face_l"])
        mast(c, ax + 2, y0 - 3, rnd.randint(3, 7), pal)


def crown_butterfly(c, x, y0, w, pal, rnd, sw):
    hh = max(3, w // 4)
    mid = x + w / 2.0
    for i in range(hh):
        inner = (w / 2.0) * (i + 1) / hh
        for xx in range(x, x + w):
            dd = abs(xx + 0.5 - mid) - inner
            if dd >= 0:
                col = pal["lit"] if xx < x + sw else pal["face"]
                if dd < 1.0:
                    col = pal["edge"] if xx < x + sw else pal["face_l"]
                c.set(xx, y0 - 1 - i, col)


def crown_overhang(c, x, y0, w, pal, rnd, sw):
    oh = rnd.randint(6, 11)
    ex = 2 if w >= 16 else 1
    c.rect(x - ex, y0 - oh, w + 2 * ex, oh, pal["face"])
    c.rect(x - ex, y0 - oh, sw + ex, oh, pal["lit"])
    c.vline(x - ex, y0 - oh, y0 - 1, pal["edge"])
    c.hline(x + sw, x + w + ex - 1, y0 - oh, pal["face_l"])
    for yy in range(y0 - oh + 2, y0 - 1, 3):
        c.hline(x + sw + 1, x + w + ex - 2, yy, pal["face_d"])
    c.hline(x, x + w - 1, y0, pal["face_d"])                # shadow under the overhang
    if rnd.random() < 0.6:
        mast(c, x + rnd.randint(2, max(2, w - 3)), y0 - oh, rnd.randint(4, 10), pal)


def crown_lattice(c, x, y0, w, pal, rnd, sw):
    hh = rnd.randint(14, 26) if w >= 12 else rnd.randint(8, 14)
    cxm = x + rnd.randint(min(3, w - 1), max(3, w - 4))
    bw = 3 if hh > 12 else 2
    for i in range(hh):
        hw = int(round(bw * (1 - i / float(hh))))
        yy = y0 - 1 - i
        c.set(cxm - hw, yy, pal["face"])
        c.set(cxm + hw, yy, pal["face"])
        if i % 4 == 0:
            c.hline(cxm - hw, cxm + hw, yy, pal["face"])
        elif i % 4 == 2 and hw >= 2:
            c.set(cxm, yy, pal["face"])
    mast(c, cxm, y0 - hh, 4, pal)
    c.set(cxm, y0 - hh - 5, pal["win2"])                    # warning lamp


CROWNS = {"flat": crown_flat, "setback": crown_setback, "pyramid": crown_pyramid, "slant": crown_slant,
          "deco": crown_deco, "dome": crown_dome, "notch": crown_notch, "billboard": crown_billboard,
          "tank": crown_tank, "butterfly": crown_butterfly, "overhang": crown_overhang, "lattice": crown_lattice}
STYLES = ["grid", "grid", "bands", "stripes", "glass", "dots", "cols", "big", "diag"]


def bld_taper(c, x, top, w, base, pal, style, rnd, lod):
    """Tapered tower with X bracing and twin masts."""
    wt = max(6, int(w * 0.62))
    cxm = x + w / 2.0
    h = base - top
    mh = max(8, int(w * 0.9))
    for yy in range(top, base):
        t = (yy - top) / float(max(1, h - 1))
        cw = wt + (w - wt) * t
        xl = int(round(cxm - cw / 2.0))
        xr = int(round(cxm + cw / 2.0)) - 1
        sw = max(2, int(round(cw * 0.26)))
        m = (yy - top) % mh
        v = m / float(mh)
        fw = float(max(1, xr - xl - sw))
        for xx in range(xl, xr + 1):
            if xx < xl + sw:
                col = pal["edge"] if xx == xl else pal["lit"]
                if m == 0:
                    col = pal["lit_d"]
            else:
                u = (xx - (xl + sw)) / fw
                thr = 0.9 / fw
                if m == 0 or abs(u - v) < thr or abs(u - (1 - v)) < thr:
                    col = pal["face_l"]
                elif m % 3 == 2:
                    col = pal["face_d"]
                else:
                    col = pal["face"]
            c.set(xx, yy, col)
    mast(c, int(cxm - wt / 4.0), top, 11, pal)
    mast(c, int(cxm + wt / 4.0), top, 7, pal)


def bld_cyl(c, x, top, w, base, pal, style, rnd, lod):
    for yy in range(top, base):
        band = (yy - top) % 4 == 2
        for i in range(w):
            u = (i + 0.5) / w
            if band:
                col = pal["lit_d"] if u < 0.32 else pal["face"] if u < 0.58 else pal["face_d"]
            elif u < 0.10:
                col = pal["edge"]
            elif u < 0.32:
                col = pal["lit"]
            elif u < 0.58:
                col = pal["face_l"]
            elif u < 0.86:
                col = pal["face"]
            else:
                col = pal["face_d"]
            c.set(x + i, yy, col)
    if rnd.random() < 0.6:
        crown_dome(c, x, top, w, pal, rnd, 2)
    else:
        c.hline(x, x + w - 1, top, pal["face_l"])
        mast(c, x + w // 2, top, rnd.randint(5, 10), pal)


def bld_twin(c, x, top, w, base, pal, style, rnd, lod):
    """Two slim towers tied together with skybridges."""
    tw = max(5, int(w * 0.4))
    gap = w - 2 * tw
    d = rnd.randint(5, 14)
    tl, tr = (top, top + d) if rnd.random() < 0.5 else (top + d, top)
    box(c, x, tl, tw, base, pal, style, rnd, lod)
    box(c, x + tw + gap, tr, tw, base, pal, style, rnd, lod)
    yy = max(tl, tr) + rnd.randint(8, 16)
    while yy < base - 10:
        c.rect(x + tw, yy, gap, 3, pal["face"])
        c.hline(x + tw, x + tw + gap - 1, yy, pal["face_l"])
        for xx in range(x + tw + 1, x + tw + gap - 1, 2):
            c.set(xx, yy + 1, pal["face_d"])
        yy += rnd.randint(22, 40)
    mast(c, x + tw // 2, tl, rnd.randint(4, 10), pal)
    mast(c, x + tw + gap + tw // 2, tr, rnd.randint(4, 10), pal)


def bld_zig(c, x, top, w, base, pal, style, rnd, lod):
    """Stepped ziggurat."""
    h = base - top
    fr = [0.46, 0.26, 0.17, 0.11] if w >= 30 else [0.5, 0.3, 0.2]
    bx, bw, yb = x, w, base
    for i, f in enumerate(fr):
        th = max(3, int(round(h * f)))
        box(c, bx, yb - th, bw, yb, pal, style if i % 2 == 0 else "bands", rnd, lod)
        yb -= th
        inset = max(2, bw // 7)
        bx += inset
        bw -= 2 * inset
        if bw < 5:
            break
    mast(c, x + w // 2, yb, rnd.randint(6, 14), pal)


def bld_ball(c, x, top, w, base, pal, style, rnd, lod):
    """Needle tower carrying a sphere."""
    r = max(3, min(9, int(w * 0.42)))
    cxm = x + w // 2
    sh = max(1, r // 3)
    by = top + r
    for yy in range(by, base):
        for xx in range(cxm - sh, cxm + sh + 1):
            u = (xx - (cxm - sh) + 0.5) / (2 * sh + 1)
            c.set(xx, yy, pal["lit"] if u < 0.34 else pal["face_l"] if u < 0.6 else pal["face"])
    for yy in range(by + r + 6, base - 4, 16):
        c.hline(cxm - sh - 1, cxm + sh + 1, yy, pal["face_d"])
    fh = max(3, min(12, (base - by) // 4))                  # flared foot
    for i in range(fh):
        hw = sh + int(round((i + 1) * (r - sh) / float(fh)))
        yy = base - fh + i
        for xx in range(cxm - hw, cxm + hw + 1):
            c.set(xx, yy, pal["lit"] if xx < cxm - hw * 0.4 else pal["face"])
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r + r * 0.6:
                k = (dx * -0.72 + dy * -0.5) / float(r)
                col = pal["edge"] if k > 0.8 else pal["lit"] if k > 0.3 else pal["face_l"] if k > -0.2 else pal["face"]
                c.set(cxm + dx, by + dy, col)
    for dx in range(-r + 1, r):
        if dx % 2 == 0:
            c.set(cxm + dx, by + 1, pal["win"] if rnd.random() < 0.3 else pal["face_d"])
    mast(c, cxm, by - r, max(5, r + 3), pal)


def bld_bullet(c, x, top, w, base, pal, style, rnd, lod):
    """Ribbed tower with a rounded nose."""
    nose = max(6, int(w * 1.0))
    box(c, x, top + nose, w, base, pal, style, rnd, lod)
    cxm = x + w / 2.0
    for i in range(nose):
        t = (i + 0.5) / nose
        hw = (w / 2.0) * (1 - t * t) ** 0.8
        xl = int(round(cxm - hw))
        xr = int(round(cxm + hw)) - 1
        for xx in range(xl, max(xl, xr) + 1):
            u = (xx - xl + 0.5) / float(max(1, xr - xl + 1))
            col = pal["lit"] if u < 0.3 else pal["face"]
            if xx == xl:
                col = pal["edge"]
            elif u >= 0.3 and (xx - x) % 3 == 0:
                col = pal["face_d"]
            elif u < 0.3 and i % 3 == 0:
                col = pal["lit_d"]
            c.set(xx, top + nose - 1 - i, col)
    mast(c, int(cxm), top, rnd.randint(4, 9), pal)


def bld_aperture(c, x, top, w, base, pal, style, rnd, lod):
    """Tapering crown with an opening you can see the sky through."""
    th = max(10, int(w * 0.95))
    sw = box(c, x, top + th, w, base, pal, style, rnd, lod)
    wt = max(5, int(w * 0.5))
    for i in range(th):
        t = (i + 0.5) / th
        cw = w + (wt - w) * t
        xl = int(round(x + (w - cw) / 2.0))
        xr = int(round(x + (w + cw) / 2.0)) - 1
        yy = top + th - 1 - i
        for xx in range(xl, xr + 1):
            col = pal["lit"] if xx < xl + max(2, int(sw * cw / w)) else pal["face"]
            if xx == xl:
                col = pal["edge"]
            elif i == th - 1:
                col = pal["face_l"]
            c.set(xx, yy, col)
    ow = max(3, int(w * 0.28))
    oh = max(4, int(th * 0.38))
    ox = x + (w - ow) // 2 + 1
    oy = top + int(th * 0.24)
    for yy in range(oy, oy + oh):
        for xx in range(ox, ox + ow):
            c.set(xx, yy, None)
    c.vline(ox + ow, oy, oy + oh - 1, pal["face_d"])
    c.hline(ox, ox + ow, oy + oh, pal["face_l"])


SPECIAL = {"taper": bld_taper, "cyl": bld_cyl, "twin": bld_twin, "zig": bld_zig, "ball": bld_ball,
           "bullet": bld_bullet, "aperture": bld_aperture}
BOXY = ["flat"] * 3 + ["setback"] * 3 + ["pyramid"] * 3 + ["slant"] * 3 + ["notch"] * 2 + ["butterfly", "overhang", "dome"]


def kind_pool(w, lod, boxy=False):
    pool = list(BOXY)
    if w >= 8:
        pool += ["lattice"]
    if w >= 12:
        pool += ["deco", "deco", "tank"]
    if lod == 2 and w >= 24:
        pool += ["billboard"]
    if not boxy:
        if w >= 12:
            pool += ["cyl", "ball", "bullet", "bullet"]
        if w >= 16:
            pool += ["aperture", "aperture"]
        if w >= 18:
            pool += ["taper", "taper", "zig", "zig"]
        if w >= 22:
            pool += ["twin", "twin"]
    return pool


def building(c, x, top, w, base, pal, rnd, lod, kind=None, style=None, boxy=False):
    kind = kind or rnd.choice(kind_pool(w, lod, boxy))
    style = style or rnd.choice(STYLES)
    if kind in SPECIAL:
        SPECIAL[kind](c, x, top, w, base, pal, style, rnd, lod)
    else:
        sw = box(c, x, top, w, base, pal, style, rnd, lod)
        CROWNS[kind](c, x, top, w, pal, rnd, sw)
    return kind


# ---------------------------------------------------------- city layers ----
SCREEN_W, SCREEN_H = 320, 224
FAR = [g(7, 5, 3), g(7, 4, 3), g(7, 3, 3), g(6, 3, 3), g(6, 2, 3), g(5, 2, 3), g(4, 2, 3), g(4, 1, 3),
       g(4, 1, 3), g(3, 1, 3)]


def make_city_far(W=512, H=110, ramp=FAR, ruin=None):
    """Rows of ever-smaller rooftops. It is solid below the skyline, and the rows keep going
    downward so more of the field shows as the camera climbs. With `ruin` (a Ruin) the same
    rooftops are drawn broken and burning, and the fire overlay is returned as well."""
    c = Canvas(W, H, wrap=True) if ruin is None else RuinCanvas(W, H)
    rnd = random.Random(11)
    rows = [  # base_y, wmin, wmax, hmin, hmax
        (12, 1, 2, 1, 4), (15, 2, 3, 2, 6), (19, 2, 4, 3, 8), (24, 3, 5, 4, 11), (30, 3, 6, 5, 14),
        (37, 4, 7, 6, 17), (45, 5, 9, 8, 20), (55, 6, 11, 10, 24), (67, 7, 12, 11, 26), (81, 8, 14, 12, 28)]
    for k, (by, w0, w1, h0, h1) in enumerate(rows):
        body = ramp[k]
        lit = (ramp[k - 1] if ramp[k - 1] != body else ramp[k - 2]) if k else None
        lamp = g(7, 6, 3) if ruin is None else lit
        c.rect(0, by, W, H - by, body)
        x = 0
        while x < W:
            w = rnd.randint(w0, w1)
            h = h0 + int((h1 - h0) * rnd.random() ** 1.7)
            t = c if ruin is None else Sparse()             # ruined: each rooftop on its own, to be broken
            t.rect(x, by - h, w, h, body)
            if lit and w >= 3:
                t.vline(x, by - h, by - 1, lit)
            r = rnd.random()
            if w >= 3 and r < 0.3:
                t.set(x + w // 2, by - h - 1, body)
                if w >= 5:
                    t.hline(x + 1, x + w - 2, by - h - 1, body)
                    t.set(x + w // 2, by - h - 2, body)
            elif r < 0.5:
                t.vline(x + w // 2, by - h - rnd.randint(1, 2 + k // 2), by - h - 1, body)
            if k >= 4 and w >= 4:
                for yy in range(by - h + 2, by - 1, 3):
                    if rnd.random() < 0.5:
                        t.set(x + rnd.randint(1, w - 1), yy, lit if rnd.random() < 0.8 else lamp)
            if ruin is not None:
                far_wreck(t, x, w, by - h, by, k, ramp, ruin)
                t.stamp(c)
            x += w + (1 if rnd.random() < 0.25 else 0)
        if ruin is not None:
            ruin.burn(c)
    return c if ruin is None else (c, fire_sheet(c, H))


def far_wreck(lay, x, w, top, base, k, ramp, ruin):
    """Far rooftops: some lose their tops along a slanting break, and a few of those burn."""
    r, h = ruin.rnd, base - top
    if k < 1 or h < 3 or r.random() > 0.24:
        return
    frac, slope = r.uniform(0.25, 0.7), r.uniform(-0.8, 0.8)
    cut = {X: int(round(top + frac * h + slope * (X - x - w / 2.0) + r.choice((-1, 0, 0, 1))))
           for X in range(x - 1, x + w + 1)}
    for key in [q for q in lay.px if q[1] < cut.get(q[0], -1)]:
        del lay.px[key]
    dark = ramp[min(len(ramp) - 1, k + 2)]
    for X in range(x, x + w):
        if lay.get(X, cut[X]) is not None:
            lay.px[(X, cut[X])] = dark
    if k >= 2 and r.random() < 0.3:
        X = x + w // 2
        fw = 1 if k < 4 else 2 if k < 7 else r.randint(2, 3)
        last = len(ramp) - 1
        ruin.fires.append(dict(x=X, y=cut[X], fw=fw, fh=fw + r.randint(1, 2), seed=r.randrange(1 << 30),
                               smoke=r.random() < 0.6, r0=0.7 + 0.08 * k, S=r.randint(8, 12 + 2 * k), grow=0.05,
                               tones=[ramp[min(last, k + 3)], ramp[min(last, k + 2)], ramp[min(last, k + 1)]]))


WIN, WIN2 = g(7, 6, 3), g(7, 4, 2)
MID_BACK = dict(edge=g(6, 3, 4), lit=g(5, 2, 4), lit_d=g(4, 1, 3), face=g(3, 1, 3), face_l=g(4, 1, 3),
                face_d=g(2, 0, 2), win=WIN, win2=WIN2)
MID_FRONT = dict(edge=g(5, 2, 4), lit=g(4, 1, 4), lit_d=g(3, 1, 3), face=g(2, 0, 3), face_l=g(3, 1, 3),
                 face_d=g(1, 0, 2), win=WIN, win2=WIN2)

# Near skyline, back row: hazier blue-violet, mauve and a warm stone
NB_EDGE = g(5, 4, 5)
NB_A = dict(edge=NB_EDGE, lit=g(4, 4, 6), lit_d=g(3, 3, 5), face=g(2, 2, 4), face_l=g(3, 3, 5),
            face_d=g(1, 1, 3), win=WIN, win2=WIN2)
NB_C = dict(edge=NB_EDGE, lit=g(5, 4, 5), lit_d=g(4, 3, 5), face=g(3, 2, 4), face_l=g(4, 3, 5),
            face_d=g(2, 1, 3), win=WIN, win2=WIN2)
NB_W = dict(edge=g(6, 5, 5), lit=g(5, 4, 4), lit_d=g(4, 3, 3), face=g(3, 2, 3), face_l=g(4, 3, 4),
            face_d=g(2, 1, 2), win=WIN, win2=WIN2)
NB_DARK = dict(edge=g(3, 3, 5), lit=g(2, 2, 4), lit_d=g(1, 1, 3), face=g(1, 1, 3), face_l=g(2, 2, 4),
               face_d=g(2, 1, 3), win=WIN, win2=WIN2)

# Near skyline, front row: slate blue, grey-teal and mauve (toned down from the first pass)
NF_EDGE = g(6, 5, 5)
NF_A = dict(edge=NF_EDGE, lit=g(3, 4, 6), lit_d=g(2, 3, 5), face=g(1, 2, 4), face_l=g(2, 3, 5),
            face_d=g(0, 1, 3), win=WIN, win2=WIN2)
NF_B = dict(edge=NF_EDGE, lit=g(3, 5, 5), lit_d=g(2, 4, 4), face=g(1, 3, 3), face_l=g(2, 4, 4),
            face_d=g(0, 2, 2), win=WIN, win2=WIN2)
NF_C = dict(edge=NF_EDGE, lit=g(4, 3, 5), lit_d=g(3, 2, 4), face=g(2, 1, 3), face_l=g(3, 2, 4),
            face_d=g(1, 0, 2), win=WIN, win2=WIN2)
NF_DARK = dict(edge=g(3, 2, 4), lit=g(2, 1, 3), lit_d=g(1, 0, 2), face=g(1, 0, 2), face_l=g(2, 1, 3),
               face_d=g(0, 1, 3), win=WIN, win2=WIN2)


def wave(x, W, a, b, p1, p2):
    return 0.6 * math.sin(2 * math.pi * a * x / W + p1) + 0.4 * math.sin(2 * math.pi * b * x / W + p2)


def row_of_buildings(c, rnd, pals, lod, wr, hr, gapr, hero=None, boxy=False, phase=0.0, ruin=None):
    """One row along the bottom of canvas c. hr = (lowest, tallest) body height;
    hero = (chance, lowest, tallest) for the occasional landmark. With `ruin` (a Ruin) each
    building is drawn alone, broken, then stamped down; `rnd` is used exactly as before, so
    the row is the same row."""
    W, base = c.w, c.h
    x = rnd.randint(-wr[0] // 2, 0)
    kinds, last_pal, since_hero = [], None, 9
    while x < W - 2:
        w = rnd.randint(*wr)
        swell = 0.5 + 0.5 * wave(x + w / 2.0, W, 3, 7, phase, phase * 2.3 + 1.0)
        h = hr[0] + (hr[1] - hr[0]) * (0.25 * rnd.random() + 0.75 * swell * rnd.uniform(0.6, 1.0))
        if hero and since_hero > 2 and rnd.random() < hero[0]:
            h = rnd.uniform(hero[1], hero[2])
            since_hero = 0
        else:
            since_hero += 1
        pool = [q for q in kind_pool(w, lod, boxy) if q not in kinds[-3:]]
        kind = rnd.choice(pool)
        pal = rnd.choice([p for p in pals if p is not last_pal] or pals)
        if ruin is None:
            building(c, x, base - int(h), w, base, pal, rnd, lod, kind=kind, boxy=boxy)
        else:
            lay, drained = Sparse(), ruined_pal(pal)
            building(lay, x, base - int(h), w, base, drained, rnd, lod, kind=kind, boxy=boxy)
            ruin.wreck(lay, base - int(h), base, drained, lod)
            lay.stamp(c)
        kinds.append(kind)
        last_pal = pal
        x += w + rnd.randint(*gapr)
    if ruin is not None:
        ruin.burn(c)


def crop_top(c):
    ymin = next(y for y in range(c.h) if any(c.px[y * c.w + x] is not None for x in range(c.w)))
    out = Canvas(c.w, c.h - ymin, wrap=c.wrap)
    out.px = c.px[ymin * c.w:]
    return out


def make_strip(W, seed, rows):
    c = Canvas(W, 360, wrap=True)
    rnd = random.Random(seed)
    for r in rows:
        row_of_buildings(c, rnd, **r)
    return crop_top(c)


STRIPS = {  # name: (seed, rows drawn back to front)
    "city_mid_back": (21, [
        dict(pals=[MID_BACK], lod=1, wr=(12, 22), hr=(50, 82), gapr=(-3, 0), boxy=True, phase=0.3),
        dict(pals=[MID_BACK], lod=1, wr=(10, 22), hr=(78, 122), gapr=(-2, 6), hero=(0.10, 126, 138), phase=1.1)]),
    "city_mid_front": (37, [
        dict(pals=[MID_FRONT], lod=1, wr=(12, 24), hr=(42, 70), gapr=(-3, 0), boxy=True, phase=2.0),
        dict(pals=[MID_FRONT], lod=1, wr=(12, 26), hr=(68, 112), gapr=(-2, 8), hero=(0.08, 116, 128), phase=0.7)]),
    "city_near_back": (64, [
        dict(pals=[NB_DARK], lod=2, wr=(18, 34), hr=(46, 92), gapr=(-2, 6), boxy=True, phase=1.5),
        dict(pals=[NB_A, NB_C, NB_W], lod=2, wr=(20, 46), hr=(80, 132), gapr=(0, 18), hero=(0.12, 140, 160), phase=2.6)]),
    "city_near_front": (52, [
        dict(pals=[NF_DARK], lod=2, wr=(18, 36), hr=(44, 96), gapr=(-2, 10), boxy=True, phase=0.9),
        dict(pals=[NF_A, NF_B, NF_C], lod=2, wr=(24, 58), hr=(82, 140), gapr=(2, 22), hero=(0.14, 150, 172), phase=3.3)]),
}


def make_city_strip(name, W=1024):
    return make_strip(W, *STRIPS[name])


# -------------------------------------------------------- enemy pyramid ----
# A real square pyramid, projected from below at two angles. The lower band of each face
# is blue and keeps the same slope as the orange. The underside is grey machine plating
# with rectilinear seams and a small central port, as on the Issue 20 cover.
PYR = dict(ink=g(2, 0, 0), o_hi=g(7, 6, 2), o_l=g(7, 4, 0), o_m=g(6, 2, 0), o_d=g(4, 1, 0),
           cap_l=g(7, 7, 7), cap_d=g(3, 6, 7),
           red=g(6, 0, 1), red_d=g(4, 0, 1),
           n_hi=g(2, 4, 7), n_l=g(1, 2, 5), n_d=g(0, 1, 3),
           u_l=g(4, 4, 5), u_m=g(3, 3, 4),
           glow1=g(6, 7, 7), glow2=g(3, 6, 7))
PYR_W, PYR_H = 128, 100
PYR_YAW, PYR_HEIGHT = 34.0, 1.7                       # degrees; height in half-base units
PYR_ANGLES = [("overhead", 9.0), ("low", 4.0)]        # sheet rows, top to bottom: degrees we look up by
PYR_BAND, PYR_CAP = 0.78, 0.10                        # where the blue band / white cap start (0 apex .. 1 base)
PYR_DOT_AT, PYR_DOT_R = 0.42, 0.23                    # red disc: position down the face, radius


def pyramid_plating(n=6, seed=3):
    """Random rectangles filling the n x n underside grid."""
    rnd = random.Random(seed)
    grid = [[-1] * n for _ in range(n)]
    k = 0
    for r in range(n):
        for c0 in range(n):
            if grid[r][c0] != -1:
                continue
            w = min(rnd.choice((1, 1, 2, 2, 3)), n - c0)
            h = rnd.choice((1, 1, 2, 2, 3))
            while w > 1 and any(grid[r][c0 + i] != -1 for i in range(w)):
                w -= 1
            hh = 1
            while hh < h and r + hh < n and all(grid[r + hh][c0 + i] == -1 for i in range(w)):
                hh += 1
            for rr in range(r, r + hh):
                for i in range(w):
                    grid[rr][c0 + i] = k
            k += 1
    return grid


PYR_PLATES = pyramid_plating()


def draw_pyramid(c, s=1.0, frame=0, pal=PYR, pitch_deg=16.0):
    yaw, pitch, hgt = math.radians(PYR_YAW), math.radians(pitch_deg), PYR_HEIGHT
    unit = 44.0 * s
    cw_, sw_ = math.cos(yaw), math.sin(yaw)
    cp, sp = math.cos(pitch), math.sin(pitch)
    cx0 = c.w / 2.0
    pulse = (0, 1, 2, 1)[frame % 4]
    A = (0.0, hgt, 0.0)
    C = [(-1.0, 0.0, -1.0), (1.0, 0.0, -1.0), (1.0, 0.0, 1.0), (-1.0, 0.0, 1.0)]

    def rot(p):
        return (p[0] * cw_ - p[2] * sw_, p[1], p[0] * sw_ + p[2] * cw_)

    def raw_y(p):                # camera sits below, looking up: nearer points land higher
        xr, y, d = rot(p)
        return -(y * cp - d * sp) * unit

    ys = [raw_y(p) for p in C + [A]]
    by0 = (c.h - (max(ys) - min(ys))) / 2.0 - min(ys)      # centre the shape in its frame

    def proj(p):
        xr, y, d = rot(p)
        return (cx0 + xr * unit, by0 - (y * cp - d * sp) * unit, y * sp + d * cp)

    PA = proj(A)
    PC = [proj(p) for p in C]
    near = min(range(4), key=lambda i: PC[i][2])
    slant = math.sqrt(hgt * hgt + 1.0)
    zbuf = {}

    def put(x, y, d, col, uid=None):
        q = zbuf.get((x, y))
        if q is None or d < q[0]:
            zbuf[(x, y)] = (d, col, uid)

    for i in range(4):
        j = (i + 1) % 4
        nrm = rot(((C[i][0] + C[j][0]) / 2.0 * hgt, 1.0, (C[i][2] + C[j][2]) / 2.0 * hgt))
        lit = nrm[0] < 0
        ridge_u = 0.0 if i == near else 1.0 if j == near else None
        for x, y, wa, wb, wc in tri_iter(PA[:2], PC[i][:2], PC[j][:2]):
            d = wa * PA[2] + wb * PC[i][2] + wc * PC[j][2]
            v = 1.0 - wa                                   # 0 at the apex, 1 at the base edge
            u = wc / max(1e-6, wb + wc)                    # along the base edge
            du = abs(u - ridge_u) if ridge_u is not None else 0.5
            X = (u - 0.5) * 2.0 * v                        # flat coordinates on the face itself
            Y = v * slant
            ridge_px = du * 2.0 * v * unit
            if v < PYR_CAP:
                col = pal["cap_l"] if lit else pal["cap_d"]
            elif v > PYR_BAND:
                top_line = (v - PYR_BAND) * slant * unit < 1.5
                if lit:
                    col = pal["n_hi"] if top_line else pal["n_l"]
                else:
                    col = pal["n_l"] if top_line else pal["n_d"]
                    if ridge_px < 1.2:
                        col = pal["n_hi"]
            else:
                if lit:
                    col = pal["o_l"]
                    if (1.0 - du) * 2.0 * v * unit < 3.0 * s + 0.6:
                        col = pal["o_hi"]                  # sun-struck outer edge
                else:
                    tt = max(0.0, min(1.0, (du - 0.2) / 0.7))
                    col = pal["o_d"] if dith(x, y, tt * 0.85) else pal["o_m"]
                    if ridge_px < 1.2:
                        col = pal["o_hi"]                  # ridge between the two faces
                if X * X + (Y - PYR_DOT_AT * slant) ** 2 <= PYR_DOT_R ** 2:
                    col = pal["red"] if lit else pal["red_d"]      # flat painted disc
            put(x, y, d, col)

    n = len(PYR_PLATES)

    def under(mx, mz):
        m = max(abs(mx), abs(mz))
        if m > 0.92:
            return pal["n_d"], -2                          # edge of the blue band
        if m < 0.07 + 0.04 * pulse:
            return pal["glow1"], -3                        # port
        if m < 0.19:
            return pal["glow2"], -3
        if m < 0.27:
            return pal["n_d"], -4
        gi = max(0, min(n - 1, int((mx + 0.92) / 1.84 * n)))
        gj = max(0, min(n - 1, int((mz + 0.92) / 1.84 * n)))
        uid = PYR_PLATES[gj][gi]
        return (pal["u_l"] if hsh(uid, 4) % 3 == 0 else pal["u_m"]), uid

    for tri in ((0, 1, 2), (0, 2, 3)):
        a, b, e = PC[tri[0]], PC[tri[1]], PC[tri[2]]
        for x, y, wa, wb, wc in tri_iter(a[:2], b[:2], e[:2]):
            d = wa * a[2] + wb * b[2] + wc * e[2]
            mx = wa * C[tri[0]][0] + wb * C[tri[1]][0] + wc * C[tri[2]][0]
            mz = wa * C[tri[0]][2] + wb * C[tri[1]][2] + wc * C[tri[2]][2]
            col, uid = under(mx, mz)
            put(x, y, d, col, uid)

    seams = (1.84 / n) * 1.39 * sp * unit >= 2.5           # only where a plate is tall enough on screen
    for (x, y), (d, col, uid) in zbuf.items():
        if seams and uid is not None and uid >= 0:
            for nb in ((x + 1, y), (x, y + 1)):
                q = zbuf.get(nb)
                if q is not None and q[2] is not None and q[2] >= 0 and q[2] != uid:
                    col = pal["n_d"]
                    break
        c.set(x, y, col)
    outline(c, pal["ink"])

    # running lights along the blue band of the two visible faces
    vc = PYR_BAND + (1.0 - PYR_BAND) * 0.58
    sz = 2 if s >= 0.8 else 1
    for i in ((near - 1) % 4, near):
        j = (i + 1) % 4
        nrm = rot(((C[i][0] + C[j][0]) / 2.0 * hgt, 1.0, (C[i][2] + C[j][2]) / 2.0 * hgt))
        lit = nrm[0] < 0
        cnt = max(3, int((7 if lit else 9) * s))
        for k in range(cnt):
            uu = (k + 0.5) / cnt
            bx = C[i][0] + (C[j][0] - C[i][0]) * uu
            bz = C[i][2] + (C[j][2] - C[i][2]) * uu
            p = proj((bx * vc, hgt * (1 - vc), bz * vc))
            on = (k + frame + (0 if lit else 2)) % 4 == 0
            if lit:
                col = pal["glow1"] if on else pal["n_hi"]
            else:
                col = pal["o_hi"] if on else pal["o_l"]
            c.rect(int(p[0]), int(p[1]), sz, sz, col)


def pyramid_sheet(s=1.0, frames=4, pal=PYR, angles=PYR_ANGLES):
    """Grid sheet: one row per view angle, one column per animation frame."""
    fw, fh = int(math.ceil(PYR_W * s)), int(math.ceil(PYR_H * s))
    sheet = Canvas(fw * frames, fh * len(angles))
    for r, (_, pitch) in enumerate(angles):
        for f in range(frames):
            cell_ = Canvas(fw, fh)
            draw_pyramid(cell_, s, f, pal, pitch)
            sheet.blit(cell_, f * fw, r * fh)
    return sheet, fw, fh


def hazed(pal, toward, k):
    return {name: snap(blend(col, toward, k)) for name, col in pal.items()}


# ------------------------------------------------------------- aftermath ----
# The same city after the attack. Every layer is rebuilt from the same seeds as the clean
# set, so each building stands where it stood; then the colour is drained, the buildings
# are broken and the fires are lit. Files keep their names, sizes and screen positions, so
# the game can swap one folder for the other.
WIND = -1                                   # smoke and flame tips lean left, away from the Robo Planet
FIRE_FRAMES, SMOKE_FRAMES = 4, 8
BEATS = {4: [1.0, 0.7, 0.86, 0.56], 8: [1.0, 0.8, 0.62, 0.74, 0.92, 0.68, 0.56, 0.84]}
FIRE_NEAR = [g(7, 7, 4), g(7, 5, 0), g(7, 3, 0), g(5, 1, 0)]      # core, body, edge, tips
FIRE_MID = [g(7, 6, 3), g(7, 4, 1), g(6, 2, 1), g(4, 1, 1)]
FIRE_FAR = [g(7, 6, 3), g(7, 4, 2), g(6, 3, 2), g(5, 2, 2)]

SKY_ASH = [(0, g(2, 2, 2)), (44, g(3, 3, 3)), (92, g(4, 3, 3)), (134, g(5, 4, 4))]    # dark grey, dusty at the horizon
SMOKE_PALL = (g(4, 2, 2), g(2, 2, 2), g(1, 1, 1))                 # fire-lit belly, body, top
FAR_ASH = [g(5, 4, 4), g(4, 3, 4), g(4, 3, 3), g(3, 3, 4), g(3, 2, 3), g(3, 2, 3), g(2, 2, 3), g(2, 2, 3),
           g(2, 2, 3), g(2, 2, 3)]


def _ruined(edge, lit, lit_d, face, face_l, face_d, ember):
    # dead windows: what was lit is now dark, bar the odd one with a fire behind it
    return dict(edge=edge, lit=lit, lit_d=lit_d, face=face, face_l=face_l, face_d=face_d, win=face_d, win2=ember)


RUINED_PAL = [  # clean palette -> the same building, drained and darkened
    (MID_BACK, _ruined(g(4, 3, 4), g(3, 3, 4), g(3, 2, 3), g(2, 2, 3), g(3, 2, 3), g(2, 1, 2), g(4, 1, 1))),
    (MID_FRONT, _ruined(g(3, 3, 4), g(3, 2, 3), g(2, 2, 3), g(2, 1, 2), g(2, 2, 3), g(1, 1, 2), g(4, 1, 1))),
    (NB_A, _ruined(g(4, 4, 5), g(3, 3, 5), g(2, 2, 4), g(2, 2, 3), g(2, 2, 4), g(1, 1, 2), g(5, 1, 0))),
    (NB_C, _ruined(g(4, 4, 5), g(4, 3, 4), g(3, 2, 4), g(2, 2, 3), g(3, 2, 4), g(1, 1, 2), g(5, 1, 0))),
    (NB_W, _ruined(g(4, 4, 4), g(4, 3, 3), g(3, 2, 3), g(2, 2, 2), g(3, 2, 3), g(1, 1, 1), g(5, 1, 0))),
    (NB_DARK, _ruined(g(2, 2, 4), g(2, 2, 3), g(1, 1, 2), g(1, 1, 2), g(2, 2, 3), g(1, 1, 1), g(5, 1, 0))),
    (NF_A, _ruined(g(4, 4, 5), g(2, 3, 5), g(1, 2, 4), g(1, 2, 3), g(1, 2, 4), g(0, 1, 2), g(5, 1, 0))),
    (NF_B, _ruined(g(4, 4, 4), g(2, 3, 3), g(1, 2, 3), g(1, 2, 2), g(1, 2, 3), g(0, 1, 1), g(5, 1, 0))),
    (NF_C, _ruined(g(4, 4, 5), g(3, 2, 4), g(2, 1, 3), g(2, 1, 2), g(2, 1, 3), g(1, 0, 1), g(5, 1, 0))),
    (NF_DARK, _ruined(g(2, 2, 3), g(1, 1, 2), g(1, 0, 1), g(1, 0, 1), g(1, 1, 2), g(0, 0, 1), g(5, 1, 0))),
]


def ruined_pal(pal):
    return next(r for clean, r in RUINED_PAL if clean is pal)


def bleak(col, desat=0.5, dark=0.9, toward=None, k=0.0):
    lum = 0.30 * col[0] + 0.59 * col[1] + 0.11 * col[2]
    out = tuple((ch + (lum - ch) * desat) * dark for ch in col)
    if toward is not None:
        out = blend(out, toward, k)
    return snap(out)


ERASE = "erase"                             # Sparse marker: cut this pixel out of whatever stands behind


class Sparse(Canvas):
    """One building on its own, in strip coordinates, so it can be broken before it is stamped down."""

    def __init__(self):
        self.w = self.h = 0
        self.wrap = False
        self.px = {}

    def set(self, x, y, c):
        self.px[(int(x), int(y))] = ERASE if c is None else c

    def get(self, x, y):
        v = self.px.get((int(x), int(y)))
        return None if v is ERASE else v

    def stamp(self, c):
        for (x, y), v in self.px.items():
            c.set(x, y, None if v is ERASE else v)


class RuinCanvas(Canvas):
    """A tiling strip that also remembers which pixels are flame, frame by frame. Anything
    drawn later (smoke, a nearer building) takes those pixels back, so the flame overlay
    is hidden by exactly what hides the fire in the still picture."""

    def __init__(self, w, h):
        Canvas.__init__(self, w, h, wrap=True)
        self.fire = {}

    def set(self, x, y, c):
        x, y = int(x) % self.w, int(y)
        if 0 <= y < self.h:
            self.px[y * self.w + x] = c
            self.fire.pop((x, y), None)

    def put(self, x, y, c):                 # recolour without disturbing the flame record
        x, y = int(x) % self.w, int(y)
        if 0 <= y < self.h:
            self.px[y * self.w + x] = c


def puff(c, x, y, r, tones, dens=1.0, under=None):
    """One lump of smoke: lit from above, dark underneath. dens < 1 dithers it away."""
    for yy in range(int(math.floor(y - r)), int(math.ceil(y + r)) + 1):
        for xx in range(int(math.floor(x - r)), int(math.ceil(x + r)) + 1):
            dx, dy = (xx + 0.5 - x) / r, (yy + 0.5 - y) / r
            if dx * dx + dy * dy > 1.0:
                continue
            if dens < 1.0 and not dith(xx, yy, dens):
                continue
            v = -dy * 0.85 - WIND * dx * 0.3                  # light from above, a little from upwind
            if v > 0.44:
                col = tones[2]
            elif v > 0.22:
                col = tones[2] if dith(xx, yy, 0.5) else tones[1]
            elif v > -0.30:
                col = tones[1]
            elif v > -0.50:
                col = tones[1] if dith(xx, yy, 0.5) else tones[0]
            else:
                col = under if under and dith(xx, yy, 0.5) else tones[0]
            c.set(xx, yy, col)


def flame_frames(fw, fh, seed, frames=FIRE_FRAMES, body=0.0):
    """A flame as one {(dx, up): tone} per frame. up counts rows above the base; tone 0 is the core.
    body > 0 gives it a solid mound that tall, as a fraction of fh, under the tongues."""
    r = random.Random(seed)
    beat = BEATS[frames]
    nt = max(1, int(round(fw / 2.5)))
    tongues = []
    for j in range(nt):
        at = (j + 0.5) / nt * fw - fw / 2.0 + r.uniform(-0.4, 0.4)
        env = 1.0 - 0.6 * (abs(at) / (fw / 2.0 + 0.5)) ** 1.5
        wide = max(1.0, fw / 9.0) if body else 1.0            # a big fire gets broad tongues, not needles
        tongues.append((at, env * r.uniform(0.75, 1.0), r.randrange(frames),
                        r.uniform(1.1, 2.0) * wide if fw > 2 else 0.9))
    out = []
    for f in range(frames):
        px = {}
        for dx in range(-(fw // 2) - 2, fw // 2 + 3):
            top = 0.0
            for at, amp, off, half in tongues:
                d = abs(dx + 0.5 - at)
                if d < half:
                    top = max(top, fh * amp * beat[(f + off) % frames] * (1 - (d / half) ** 1.4))
            u = abs(dx + 0.5) / (fw / 2.0 + 0.5)
            if body and u < 1.0:
                top = max(top, fh * body * (1.0 - u * u) * (0.88 + 0.12 * beat[(f + dx) % frames]))
            n = int(round(top))
            for up in range(n):
                v = up / float(n)
                if v < 0.34 and n >= 4 and abs(dx + 0.5) < fw * 0.32:
                    tone = 0
                elif v < 0.56:
                    tone = 1
                elif v < 0.82:
                    tone = 2
                else:
                    tone = 3
                key = (dx + int(round(WIND * 0.35 * up * up / float(max(3, fh)))), up)     # tips lean downwind
                px[key] = min(px.get(key, 9), tone)
        out.append(px)
    return out


def light_fire(c, F, cols, glow=None):
    """Draw a fire on a RuinCanvas: the part common to every frame goes into the picture,
    all of it goes into the flame record for the animated overlay."""
    frames = flame_frames(F["fw"], F["fh"], F["seed"])
    if glow:                                                  # warm light on whatever stands around the base
        R = F["fw"] * 0.9 + 3.0
        for yy in range(int(F["y"] - F["fh"] * 0.4), int(F["y"] + R) + 1):
            for xx in range(int(F["x"] - R), int(F["x"] + R) + 1):
                d = math.hypot(xx - F["x"], yy - F["y"]) / R
                if d < 1.0 and (xx % c.w, yy) not in c.fire and c.get(xx, yy) is not None \
                        and dith(xx, yy, 0.8 * (1.0 - d)):
                    c.put(xx, yy, glow)
    for key in set().union(*frames):
        x, y = (F["x"] + key[0]) % c.w, F["y"] - key[1]
        if not 0 <= y < c.h:
            continue
        tones = [cols[fr[key]] if key in fr else None for fr in frames]
        if all(tones):
            c.put(x, y, tones[0])
        c.fire[(x, y)] = tones


def smoke_column(c, x, y, r0, S, tones, grow, ceil_y, seed, under=None):
    """Still smoke rising from (x, y): leans with the wind, spreads, and thins out before the
    top of the strip so nothing is cut off flat."""
    r = random.Random(seed)
    lean = r.uniform(0.035, 0.06)
    s = 0.0
    while s < S:
        t = s / float(S)
        rad = (r0 + grow * s) * (1.0 if t < 0.6 else 1.0 - 0.65 * (t - 0.6) / 0.4)
        px_ = x + WIND * lean * s ** 1.5 + r.uniform(-0.3, 0.3) * rad
        py_ = y - s
        dens = 1.0 if t < 0.8 else max(0.0, 1.0 - ((t - 0.8) / 0.2) ** 1.3)
        dens = min(dens, (py_ - rad * 1.2 - ceil_y - 1) / 14.0)
        if dens > 0.06:
            puff(c, px_, py_, rad * r.uniform(0.85, 1.2), tones, dens, under if s < r0 * 3 else None)
        else:
            r.random()
        s += max(1.0, rad * 0.75)


class Ruin:
    """Damage settings for one strip, plus the fires waiting to be lit on the current row."""

    def __init__(self, seed, ceil_y, **kw):
        self.rnd = random.Random(seed)
        self.ceil_y = ceil_y
        self.fires = []
        self.__dict__.update(kw)

    def wreck(self, lay, top, base, pal, lod):
        """Break one building, drawn alone on `lay`."""
        r = self.rnd
        tops = column_tops(lay)
        if not tops:
            return
        x0, x1 = min(tops), max(tops)
        w, hb, big, soot = x1 - x0 + 1, base - top, lod == 2, self.soot
        fl, cl = (4, 6) if big else (3, 4)                    # floor and column spacing of the bare frame
        sev = r.random()
        level = 0 if sev < self.spared else 2 if sev > 1.0 - self.heavy else 1
        cut, frame, gut, broken = {}, {}, {}, []
        if level:
            # The top comes off along a slanting break that steps down like floors giving way.
            # Above the break a few storeys of bare frame are left standing; below it the
            # building is gutted.
            frac = r.uniform(0.26, 0.48) if level == 2 else r.uniform(0.05, 0.2)
            if hb > self.tall:                                # landmarks keep most of their height
                frac = min(frac, r.uniform(0.1, 0.24))
            slope = r.uniform(-1, 1) * (1.0 if level == 2 else 0.6)
            pivot = r.uniform(x0, x1)
            yc = top + frac * hb
            j = run = fr = gt = 0
            for X in range(x0, x1 + 1):
                if run <= 0:
                    j = r.randint(-4, 4) if big else r.randint(-2, 2)
                    run = r.randint(2, 6) if big else r.randint(1, 3)
                    k = r.random()
                    if k < 0.14:                              # a shard of wall left standing
                        j -= r.randint(4, 10 if big else 5)
                        run = r.randint(1, 3 if big else 2)
                    elif k < 0.28:                            # a deeper bite
                        j += r.randint(4, 10 if big else 5)
                    fr = (r.randint(6, 18) if big else r.randint(3, 8)) if r.random() < 0.7 else 0
                    gt = r.randint(3, 10) if big else r.randint(1, 4)
                run -= 1
                step = int(round((yc + slope * (X - pivot)) / fl)) * fl
                cut[X] = min(base - 6, step + j)
                frame[X], gut[X] = fr, gt
            salt = r.randrange(1 << 20)
            for key in [q for q in lay.px if q[1] < cut.get(q[0], -1)]:
                X, Y = key
                girder = (X - x0) % cl == 0 and hsh(X, salt) % 4
                slab = (Y - top) % fl == 0 and hsh(Y, (X - x0) // cl, salt) % 3
                if lay.px[key] is not ERASE and Y >= cut[X] - frame[X] and (girder or slab):
                    lay.px[key] = pal["face_d"]               # bare frame, sky showing through it
                else:
                    del lay.px[key]
            broken = [X for X in range(x0, x1 + 1) if X in tops and tops[X] < cut[X]]
        for X in broken:                                      # gutted storeys under the break
            for yy in range(cut[X], cut[X] + gut[X] - hsh(X, cut[X], 5) % 2):
                if lay.get(X, yy) is not None:
                    on_frame = yy > cut[X] and ((yy - top) % fl == 0 or (X - x0) % cl == 0)
                    lay.px[(X, yy)] = pal["lit_d"] if on_frame else soot
        if broken:
            for _ in range(r.randint(0, 2) if big else r.randint(0, 1)):     # cracks running down from the break
                X = r.choice(broken)
                self.crack(lay, X, cut[X] + gut[X], r.randint(6, 18) if big else r.randint(3, 7), pal)

        tops = column_tops(lay)
        gashes = []
        ng = r.randint(0, 2) if big else r.randint(0, 1)
        if level == 0 and r.random() < 0.5:
            ng = 0
        for _ in range(ng):                                   # blast holes: long ragged gashes, not round dots
            hx = r.randint(x0 + 1, x1 - 1) if w > 3 else x0
            if hx not in tops:
                continue
            lo, hi = tops[hx] + (10 if big else 5), min(base - 6, tops[hx] + (90 if big else 50))
            if hi <= lo:
                continue
            hy = r.randint(lo, hi)
            rx = min(r.uniform(3.0, 7.0) if big else r.uniform(1.6, 3.2), w * 0.34)
            ry = rx * r.uniform(0.4, 0.75)
            lobes, lx, ly = [], float(hx), float(hy)
            for _ in range(r.randint(2, 3)):
                ang = r.uniform(-0.7, 0.7)
                lobes.append((lx, ly, rx, ry, math.cos(ang), math.sin(ang)))
                lx += r.uniform(-1, 1) * rx * 0.9
                ly += r.uniform(-1, 1) * ry * 1.2
                rx, ry = rx * r.uniform(0.6, 0.9), ry * r.uniform(0.6, 0.9)
            reach = int(lobes[0][2] * 2.2) + 2
            through = (hx - x0 < lobes[0][2] + 2 or x1 - hx < lobes[0][2] + 2) and r.random() < 0.75
            embers = not through and r.random() < 0.4
            for yy in range(hy - reach, hy + reach + 1):
                for xx in range(hx - reach, hx + reach + 1):
                    if lay.get(xx, yy) is None:
                        continue
                    d = min(math.hypot(((xx - ox) * ca + (yy - oy) * sa) / ax, ((yy - oy) * ca - (xx - ox) * sa) / ay)
                            for ox, oy, ax, ay, ca, sa in lobes)
                    d += (hsh(xx, yy, 9) % 8) / 24.0 - 0.15   # ragged edge
                    if d <= 1.0:
                        if through:
                            del lay.px[(xx, yy)]              # at an edge: bitten clean off
                        elif embers and yy >= hy and hsh(xx, yy, 4) % 5 == 0:
                            lay.px[(xx, yy)] = self.fire[3]
                        else:
                            lay.px[(xx, yy)] = soot
                    elif d <= 1.35 and hsh(xx, yy, 6) % 2:
                        lay.px[(xx, yy)] = pal["face_d"]
            n = r.randint(6, 18) if big else r.randint(3, 7)
            half = int(lobes[0][2])
            for i in range(n):                                # soot up the wall above it
                for xx in range(hx - half, hx + half + 1):
                    yy = int(hy - lobes[0][3]) - 1 - i
                    if lay.get(xx, yy) not in (None, soot) and dith(xx, yy, 0.8 * (1.0 - i / float(n))):
                        lay.px[(xx, yy)] = pal["face_d"]
            gashes.append((hx, hy))

        sites = []                                            # where a fire could sit
        if broken:
            order = sorted(broken, key=lambda q: (-cut[q], hsh(q, 3)))
            sites.append((order[0], cut[order[0]]))           # down in the deepest part of the break
            far_off = [q for q in order if abs(q - order[0]) > w * 0.35]
            if far_off:
                sites.append((far_off[0], cut[far_off[0]]))
        sites += gashes
        if not sites:
            X = r.randint(x0 + w // 4, x1 - w // 4)
            sites.append((X, tops.get(X, top)))
        chance = self.fire_p[level]
        for X, y in sites[:2 if big and level == 2 else 1]:
            if r.random() < chance:
                fw = min(r.randint(*self.fire_w), max(2, int(w * 0.6)))
                fh = min(int(round(fw * r.uniform(1.3, 1.9))), y - self.ceil_y - 3)
                if fh >= 2:
                    self.fires.append(dict(x=X, y=y, fw=fw, fh=fh, seed=r.randrange(1 << 30),
                                           smoke=r.random() < self.smoke_p, r0=max(1.0, fw * 0.45),
                                           S=r.randint(*self.smoke_h)))
            chance *= 0.4

    def crack(self, lay, x, y, n, pal):
        r = self.rnd
        for _ in range(n):
            if lay.get(x, y) is None:
                break
            lay.px[(x, y)] = pal["face_d"]
            y += 1
            x += r.choice((-1, 0, 0, 1))

    def burn(self, c):
        """Smoke first, then the flames in front of it. Called once a whole row is standing."""
        for F in self.fires:
            if F["smoke"]:
                smoke_column(c, F["x"], F["y"] - F["fh"] * 0.7, F["r0"], F["S"], F.get("tones", self.smoke),
                             F.get("grow", self.smoke_grow), self.ceil_y, F["seed"], under=self.glow)
        for F in self.fires:
            light_fire(c, F, self.fire, self.glow)
        self.fires = []


def column_tops(lay):
    tops = {}
    for (X, Y), v in lay.px.items():
        if v is not ERASE and Y < tops.get(X, 1 << 30):
            tops[X] = Y
    return tops


RUINS = {  # per strip: how hard it was hit, and how its fires and smoke are drawn
    "city_far": dict(seed=3, fire=FIRE_FAR, glow=None, smoke=None, smoke_grow=0.05),
    "city_mid_back": dict(seed=5, soot=g(1, 1, 2), fire=FIRE_MID, smoke=[g(2, 2, 2), g(3, 2, 2), g(3, 3, 3)],
                          fire_w=(2, 5), smoke_h=(20, 40), smoke_grow=0.09, fire_p=(0.03, 0.14, 0.3),
                          smoke_p=0.4, spared=0.3, heavy=0.2, tall=112, glow=g(3, 1, 1)),
    "city_mid_front": dict(seed=6, soot=g(1, 0, 1), fire=FIRE_MID, smoke=[g(1, 1, 1), g(2, 2, 2), g(3, 2, 2)],
                           fire_w=(3, 6), smoke_h=(22, 44), smoke_grow=0.10, fire_p=(0.03, 0.14, 0.3),
                           smoke_p=0.4, spared=0.3, heavy=0.2, tall=102, glow=g(3, 1, 1)),
    "city_near_back": dict(seed=7, soot=g(0, 0, 1), fire=FIRE_NEAR, smoke=[g(1, 1, 1), g(2, 2, 2), g(3, 3, 3)],
                           fire_w=(5, 10), smoke_h=(30, 58), smoke_grow=0.12, fire_p=(0.04, 0.2, 0.45),
                           smoke_p=0.45, spared=0.25, heavy=0.22, tall=122, glow=g(4, 1, 0)),
    "city_near_front": dict(seed=8, soot=g(0, 0, 0), fire=FIRE_NEAR, smoke=[g(1, 1, 1), g(2, 2, 2), g(3, 3, 3)],
                            fire_w=(6, 13), smoke_h=(34, 66), smoke_grow=0.13, fire_p=(0.04, 0.2, 0.45),
                            smoke_p=0.45, spared=0.25, heavy=0.22, tall=130, glow=g(4, 1, 0)),
}


def fire_sheet(c, height):
    """The animated half of a strip's fires: FIRE_FRAMES frames stacked top to bottom, each the
    size of the strip. Draw the current frame over the strip, at the strip's own position."""
    sheet = Canvas(c.w, height * FIRE_FRAMES)
    y0 = c.h - height
    for (x, y), tones in c.fire.items():
        if y >= y0:
            for f, col in enumerate(tones):
                if col:
                    sheet.px[(f * height + y - y0) * c.w + x] = col
    return sheet


def make_ruined_strip(name, height, W=1024):
    """The strip called `name`, wrecked. `height` is the clean strip's, so both are the same size."""
    seed, rows = STRIPS[name]
    spec = dict(RUINS[name])
    c = RuinCanvas(W, 360)
    ruin = Ruin(spec.pop("seed"), c.h - height, **spec)
    rnd = random.Random(seed)
    for r in rows:
        row_of_buildings(c, rnd, ruin=ruin, **r)
    out = Canvas(W, height, wrap=True)
    out.px = c.px[(c.h - height) * W:]
    return out, fire_sheet(c, height)


# The Tower, hit: the roof and dome are blown open and the whole top is on fire, the spire is
# snapped. tower_smoke.png is the fire and the plume that pours off it.
TOWER_WOUND = (56, 29)                      # anchor shared by tower.png and the plume frames, in tower.png pixels
TOWER_FIRES = [  # base x, base y in tower.png pixels, width, height; drawn in this order
    (41, 38, 5, 7), (56, 38, 5, 8), (25, 32, 8, 12), (67, 33, 7, 12), (35, 31, 12, 20), (60, 31, 12, 21),
    (47, 30, 18, 31)]
PLUME = dict(W=168, H=64, SX=152, SY=50, at=(-8, -16), L=120.0, rise=(8.0, 7.0), r=(8.0, 10.5), n=22,
             tones=[g(1, 1, 1), g(2, 1, 1), g(3, 2, 2)], lit=g(5, 2, 1), fire=FIRE_NEAR)


def plume_frames(frames=SMOKE_FRAMES):
    """Looping smoke plume with the fire under it. A puff's look depends only on how far along
    the plume it is, and each frame moves every puff 1/frames of the way to the next one's
    place, so the loop is seamless."""
    P = PLUME
    fires = [flame_frames(w, h, 70 + i, frames, body=0.45) for i, (_, _, w, h) in enumerate(TOWER_FIRES)]
    out = []
    for f in range(frames):
        c = Canvas(P["W"], P["H"])
        blobs = []
        for i in range(P["n"]):
            p = (i + f / float(frames)) / P["n"]
            bx = P["SX"] + P["at"][0] - P["L"] * p ** 1.2 + 2.5 * math.sin(2 * math.pi * 2.0 * p + 0.6) * p ** 0.5
            by = (P["SY"] + P["at"][1] - P["rise"][0] * (1 - math.exp(-9 * p)) - P["rise"][1] * p
                  + 3.0 * math.sin(2 * math.pi * 1.4 * p + 2.0) * p ** 0.6)
            blobs.append((p, bx, by, P["r"][0] + P["r"][1] * p ** 0.8))
        for p, bx, by, r in sorted(blobs, reverse=True):      # oldest first: fresh smoke rolls over it
            small = 1.0 if p < 0.45 else 1.0 - 0.6 * ((p - 0.45) / 0.55) ** 1.3
            dens = 1.0 if p < 0.74 else max(0.0, 1.0 - ((p - 0.74) / 0.26) ** 1.2)
            for k in range(4):
                a = k * math.pi / 2 + 6.0 * p + 0.8 * math.sin(2 * math.pi * 3 * p + k * 1.3)
                lr = r * (0.60 + 0.12 * math.sin(2 * math.pi * 4 * p + 2.1 * k)) * small
                if dens > 0.05:
                    puff(c, bx + math.cos(a) * r * 0.5, by + math.sin(a) * r * 0.42, lr, P["tones"], dens,
                         under=P["lit"] if p < 0.16 else None)
        for (fx_, fy_, _, _), fl in zip(TOWER_FIRES, fires):  # the fire: the whole top of the Tower
            for key, tone in fl[f].items():
                c.set(P["SX"] + fx_ - TOWER_WOUND[0] + key[0], P["SY"] + fy_ - TOWER_WOUND[1] - key[1], P["fire"][tone])
        out.append(c)
    return out


def make_tower_ruined(plume):
    c = make_tower(haze=None)
    W, cx = c.w, 48
    rnd = random.Random(31)
    T_M, T_S, B_S = g(6, 4, 2), g(4, 2, 1), g(0, 1, 3)
    LAMP, SOOT, CHAR = g(7, 7, 2), g(1, 0, 0), g(3, 1, 1)

    for y in range(0, 10):                                    # spire: snapped, the top bent over
        for xx in (cx - 1, cx, cx + 1):
            c.set(xx, y, None)
    c.line(cx, 9, cx - 4, 6, T_S)
    c.set(cx - 5, 7, T_S)

    jag = 0
    for y in range(16, 30):                                   # roof and dome: one side blown out
        if (y - 16) % 2 == 0:
            jag = rnd.randint(-1, 1)
        edge = cx + (y - 16) * 0.55 + jag
        for xx in range(int(math.floor(edge)) + 1, W):
            if c.get(xx, y) is not None:
                c.set(xx, y, SOOT if y >= 24 and c.get(xx + 2, y) is not None else None)

    for y in range(10, 30):                                   # what is left of the roof and dome is charred
        for xx in range(W):
            if c.get(xx, y) not in (None, SOOT):
                c.set(xx, y, T_S if hsh(xx, y, 1) % 2 else CHAR)
    for y in range(30, 36):                                   # deck: rim bitten, scorched, fire behind the windows
        bite = cx + 21 + (y - 30) * 1.2 + rnd.randint(-1, 1)
        for xx in range(W):
            p = c.get(xx, y)
            if p is None:
                continue
            if xx > bite:
                c.set(xx, y, None)
            elif p == LAMP:
                c.set(xx, y, LAMP if hsh(xx, y, 7) % 3 else T_S)
            elif dith(xx, y, 0.3 + 0.4 * min(1.0, max(0.0, (xx - cx - 4) / 14.0))):
                c.set(xx, y, CHAR)
    for i, (xx, y) in enumerate(((cx - 9, 30), (cx - 9, 31), (cx - 10, 32), (cx - 10, 33), (cx - 11, 34))):
        c.set(xx, y, T_S)                                     # a crack across the deck

    for y in range(62, 76):                                   # shaft: a blast hole, soot above it
        for xx in range(cx - 4, cx + 9):
            d = math.hypot((xx - (cx + 2.5)) / 3.4, (y - 69.0) / 4.6)
            if c.get(xx, y) is None:
                continue
            if d <= 1.0:
                c.set(xx, y, SOOT)
            elif d <= 1.35 and hsh(xx, y, 2) % 3:
                c.set(xx, y, T_S)
    for y in range(52, 64):
        for xx in range(cx, cx + 6):
            if c.get(xx, y) not in (None, SOOT) and dith(xx, y, 0.75 * (y - 51) / 12.0):
                c.set(xx, y, CHAR)
    x = cx - 3
    for y in range(84, 108):                                  # a crack down the skirt
        if c.get(x, y) is not None:
            c.set(x, y, T_S)
        x += rnd.choice((-1, 0, 0, 0, 1))

    for y in range(90, c.h):                                  # base: every window dark, a chunk out of one peak
        for xx in range(W):
            if c.get(xx, y) == LAMP:
                c.set(xx, y, B_S)
            if math.hypot(xx - (cx + 33), y - 113) < 3.6:
                c.set(xx, y, None)

    drain = {g(7, 7, 5): g(5, 5, 4), g(7, 5, 3): g(5, 4, 3), g(6, 4, 2): g(4, 3, 2), g(4, 2, 1): g(3, 2, 2),
             g(7, 7, 6): g(5, 5, 5), g(7, 5, 5): g(4, 3, 3), g(3, 5, 7): g(3, 4, 5), g(1, 3, 6): g(2, 3, 4),
             g(1, 2, 4): g(2, 2, 3), g(0, 1, 3): g(1, 2, 3), g(2, 0, 1): g(2, 1, 2), SOOT: g(1, 1, 1),
             CHAR: g(2, 2, 2), g(7, 1, 1): g(3, 2, 2), LAMP: g(7, 4, 1)}
    for i, p in enumerate(c.px):                              # gold gone dull, blue gone grey
        if p is not None:
            c.px[i] = drain[p]

    # What the sprite always covers is baked in, so the Tower still burns without it: all of the
    # fire that is in every frame, and the smoke close above it, thinning out before the
    # picture's edge so it is not cut off flat.
    ox, oy = TOWER_WOUND[0] - PLUME["SX"], TOWER_WOUND[1] - PLUME["SY"]
    for y in range(c.h):
        for xx in range(W):
            px_, py_ = xx - ox, y - oy
            if 0 <= px_ < PLUME["W"] and 0 <= py_ < PLUME["H"]:
                cols = [fr.px[py_ * PLUME["W"] + px_] for fr in plume]
                if not all(cols):
                    continue
                near = min(1.0 - (math.hypot(xx - 44, y - 12) - 16.0) / 16.0, (y + 1) / 7.0)
                if all(q in PLUME["fire"] for q in cols) or dith(xx, y, near):
                    c.set(xx, y, cols[0])
    return c


def plume_sheet(plume):
    sheet = Canvas(PLUME["W"] * len(plume), PLUME["H"])
    for f, fr in enumerate(plume):
        sheet.blit(fr, f * PLUME["W"], 0)
    return sheet


def make_aftermath(clean):
    """Every layer of the attacked city, plus its animated extras."""
    plume = plume_frames()
    layers = {
        "sky": make_sky(bands=SKY_ASH, stars=0, fade=14, levels=7),
        "robo_planet": clean["robo_planet"],
        "clouds": make_clouds(cols=SMOKE_PALL, fat=1.35),
        "tower": make_tower_ruined(plume),
    }
    spec = dict(RUINS["city_far"])
    layers["city_far"], far_fires = make_city_far(ramp=FAR_ASH, ruin=Ruin(spec.pop("seed"), 0, **spec))
    fires = {"city_far": far_fires}
    for name in STRIPS:
        layers[name], fires[name] = make_ruined_strip(name, clean[name].h)
    return layers, fires, plume_sheet(plume)


# ------------------------------------------------------------- assemble ----
CAM_UP_MAX = 640     # vertical camera travel the factors below are tuned for (0 = lowest point of the level)
ROLES = {
    "sky": "Backdrop. Flat bands, so it tiles sideways. 32 rows taller than the screen for the vertical drift.",
    "robo_planet": "Hazed moon. No sideways scroll, so it always hangs over the level.",
    "clouds": "Slowest scrolling strip; passes in front of the planet.",
    "tower": "The Tower, hazed by distance. Its foot sits behind the far city.",
    "city_far": "Endless rooftops out to the horizon. More rows appear as the camera climbs.",
    "city_mid_back": "Mid-distance skyline, back row.",
    "city_mid_front": "Mid-distance skyline, front row.",
    "city_near_back": "Near skyline, back row. Gaps between towers show the layers behind.",
    "city_near_front": "Near skyline, front row.",
}
FACTORS = [  # name, x, scroll x, scroll y, tiles
    ("sky", 0, 0.0, 0.05, True),
    ("robo_planet", 196, 0.0, 0.05, False),
    ("clouds", 0, 0.03, 0.07, True),
    ("tower", 112, 0.012, 0.05, False),
    ("city_far", 0, 0.08, 0.06, True),
    ("city_mid_back", 0, 0.16, 0.12, True),
    ("city_mid_front", 0, 0.24, 0.15, True),
    ("city_near_back", 0, 0.36, 0.19, True),
    ("city_near_front", 0, 0.50, 0.24, True),
]
TOP_AT_LOWEST = {"robo_planet": -78, "clouds": 30, "tower": -2}   # everything else is bottom-aligned
# Pyramid sheets have one row per view angle: 0 = overhead (some underside showing),
# 1 = low near the horizon (nearly side-on). Pick the row by how high it flies.
SPRITES = [  # drawn after layer, sheet, x, y at lowest camera, scroll x, scroll y, bob px, phase, angle row
    ("clouds", "pyramid_far", 104, 64, 0.02, 0.05, 1, 0.0, 1),
    ("clouds", "pyramid_far", 190, 82, 0.02, 0.05, 1, 2.0, 1),
    ("city_far", "pyramid_medium", 236, 42, 0.06, 0.06, 2, 1.0, 0),
    ("city_mid_front", "pyramid_large", 2, 2, 0.30, 0.07, 3, 3.0, 0),
]


def folder_of(name):
    """Output folders mirror the game's img folder: the city in one, the enemy's things in the other."""
    return "enemy" if name == "robo_planet" or name.startswith("pyramid") else "cosmic-city"


def build_layout(layers):
    out = []
    for name, x, fx, fy, tile in FACTORS:
        y = TOP_AT_LOWEST.get(name, SCREEN_H - layers[name].h)
        out.append(dict(name=name, x=x, y=y, fx=fx, fy=fy, tile=tile))
    return out


def cell(sheet, fw, fh, frame=0, row=0):
    out = Canvas(fw, fh)
    for y in range(fh):
        for x in range(fw):
            out.px[y * fw + x] = sheet.px[(row * fh + y) * sheet.w + frame * fw + x]
    return out


def compose(layers, sheets, layout, cam_x=0, cam_up=0, extras=()):
    """One still frame. extras = (drawn after layer, image, x, y at lowest camera, scroll x, scroll y)."""
    scr = Canvas(SCREEN_W, SCREEN_H)
    for L in layout:
        img = layers[L["name"]]
        ox = int(round(L["x"] - cam_x * L["fx"]))
        oy = int(round(L["y"] + cam_up * L["fy"]))
        if L["tile"]:
            ox %= img.w
            for k in (-1, 0, 1):
                scr.blit(img, ox + k * img.w, oy)
        else:
            scr.blit(img, ox, oy)
        for after, img2, ex, ey, efx, efy in extras:
            if after == L["name"]:
                scr.blit(img2, int(round(ex - cam_x * efx)), int(round(ey + cam_up * efy)))
        for after, sname, sx, sy, sfx, sfy, bob, ph, row in SPRITES:
            if after == L["name"]:
                sheet, fw, fh, _ = sheets[sname]
                scr.blit(cell(sheet, fw, fh, 0, row), sx, int(round(sy + cam_up * sfy)))
    return scr


PREVIEW = r"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cosmic City - parallax preview</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #12091f; color: #e9ddf5; font: 14px/1.5 ui-monospace, Menlo, Consolas, monospace; }
  main { max-width: 980px; margin: 0 auto; padding: 16px; }
  h1 { font-size: 15px; letter-spacing: .1em; text-transform: uppercase; margin: 0 0 10px; color: #ffda48; }
  canvas { width: 100%; aspect-ratio: 320 / 224; display: block; background: #000; border: 2px solid #48006d;
           image-rendering: pixelated; image-rendering: crisp-edges; cursor: move; touch-action: none; }
  .row { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; margin: 10px 0; }
  label { display: inline-flex; gap: 6px; align-items: center; white-space: nowrap; }
  input[type=range] { width: 150px; accent-color: #ff9100; }
  input[type=checkbox] { accent-color: #ff9100; }
  button { font: inherit; color: inherit; background: #2a1340; border: 1px solid #6d2491; padding: 3px 12px; cursor: pointer; }
  button.on { background: #ff9100; border-color: #ff9100; color: #12091f; }
  .wrap { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; min-width: 560px; margin-top: 6px; font-size: 13px; }
  th, td { text-align: left; padding: 5px 14px 5px 0; border-bottom: 1px solid #2a1340; vertical-align: top; }
  th { color: #b68fd8; font-weight: normal; white-space: nowrap; }
  td.n { white-space: nowrap; }
  .muted { color: #9d86b8; }
</style></head><body><main>
<h1>Cosmic City - parallax preview</h1>
<div class="row" id="scenes"></div>
<canvas id="c" width="320" height="224"></canvas>
<div class="row">
  <button id="play">Pause camera</button>
  <label>Speed <input id="speed" type="range" min="0" max="240" value="70"></label>
  <label>Height <input id="height" type="range" min="0" max="__MAXUP__" value="320"></label>
  <label><input id="autoh" type="checkbox" checked> auto height</label>
</div>
<div class="row muted">Drag the picture, or use the arrow keys, to move the camera sideways and up/down.</div>
<div class="row" id="toggles"></div>
<div class="wrap"><table>
<thead><tr><th>File</th><th>Size</th><th>Colours</th><th>Scroll X</th><th>Scroll Y</th><th>Top-left, camera at lowest</th></tr></thead>
<tbody id="rows"></tbody>
</table></div>
<p class="muted">Screen is 320&times;224. Scroll X / Y = how far the layer moves per pixel of camera movement
(sideways, and downward as the camera climbs). Vertical factors are tuned for __MAXUP__ px of climb; clamp
the camera height to that range, or scale the Y factors down for a taller level. City strips are
bottom-aligned when the camera is at its lowest, and tile seamlessly left to right.</p>
<p class="muted">The attacked city uses the same file names, sizes, positions and scroll factors as the clean one,
so the game can switch from one folder to the other. Its stills already show the fires; the *_fires sheets
and tower_smoke.png only add the movement.</p>
</main>
<script>
const IMG = __IMG__;
const SCENES = __SCENES__;
const MAXUP = __MAXUP__, MAXCAM = 4096, FIRE_FRAMES = __FIREFRAMES__;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const img = {}, off = {};
let scene = SCENES[0];
let pending = 0, camX = 0, camUp = MAXUP / 2, dir = 1, phase = 0, playing = true, dragging = false;
let last = null, t = 0, lastX = 0, lastY = 0;
const speedEl = document.getElementById('speed'), playEl = document.getElementById('play');
const heightEl = document.getElementById('height'), autoEl = document.getElementById('autoh');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
for (const k in IMG) {
  pending++;
  const im = new Image();
  im.onload = () => { if (--pending === 0) requestAnimationFrame(tick); };
  im.src = IMG[k];
  img[k] = im;
}
function pick(S) {
  scene = S;
  for (const q of SCENES) q.btn.classList.toggle('on', q === S);
  document.getElementById('rows').innerHTML = S.rows;
}
const sc = document.getElementById('scenes');
for (const S of SCENES) {
  const b = document.createElement('button');
  b.textContent = S.label;
  b.onclick = () => pick(S);
  S.btn = b;
  sc.append(b);
}
pick(scene);
const tg = document.getElementById('toggles');
for (const name of SCENES[0].layers.map(l => l.name).concat(['pyramids', 'flames'])) {
  const lab = document.createElement('label'), cb = document.createElement('input');
  cb.type = 'checkbox'; cb.checked = true;
  cb.onchange = () => { off[name] = !cb.checked; };
  lab.append(cb, name === 'flames' ? 'fire + smoke motion' : name);
  tg.append(lab);
}
function manualHeight(v) { camUp = clamp(v, 0, MAXUP); autoEl.checked = false; }
function resync() { phase = Math.asin(clamp((camUp - MAXUP / 2) / (MAXUP * 0.47), -1, 1)); }
playEl.onclick = () => { playing = !playing; playEl.textContent = playing ? 'Pause camera' : 'Move camera'; };
heightEl.oninput = () => manualHeight(Number(heightEl.value));
autoEl.onchange = () => { if (autoEl.checked) resync(); };
cv.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (!dragging) return;
  const k = 320 / cv.clientWidth;
  camX = clamp(camX - (e.clientX - lastX) * k * 2, 0, MAXCAM);
  if (Math.abs(e.clientY - lastY) > 0) manualHeight(camUp + (e.clientY - lastY) * k * 3);
  lastX = e.clientX; lastY = e.clientY;
});
cv.addEventListener('pointerup', () => { dragging = false; });
cv.addEventListener('pointercancel', () => { dragging = false; });
addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') camX = clamp(camX + 12, 0, MAXCAM);
  else if (e.key === 'ArrowLeft') camX = clamp(camX - 12, 0, MAXCAM);
  else if (e.key === 'ArrowUp') manualHeight(camUp + 16);
  else if (e.key === 'ArrowDown') manualHeight(camUp - 16);
  else return;
  e.preventDefault();
});
function sprite(s) {
  const im = img[s.img];
  const fr = s.frames > 1 ? Math.floor(t * s.fps) % s.frames : 0;
  let x = s.x - camX * s.fx;
  if (s.wrap) {
    const span = 320 + s.fw * 2 + 160;
    x = (((x + s.fw) % span) + span) % span - s.fw;
  }
  const y = s.y + camUp * s.fy + (s.bob ? Math.sin(t * 1.4 + s.phase) * s.bob : 0);
  ctx.drawImage(im, fr * s.fw, s.row * s.fh, s.fw, s.fh, Math.round(x), Math.round(y), s.fw, s.fh);
}
function draw() {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 320, 224);
  for (const L of scene.layers) {
    if (!off[L.name]) {
      const im = img[L.img];
      let ox = Math.round(L.x - camX * L.fx);
      const oy = Math.round(L.y + camUp * L.fy);
      const fim = L.fires && !off.flames ? img[L.fires] : null;
      const fh = fim ? fim.height / FIRE_FRAMES : 0, fr = Math.floor(t * 10) % FIRE_FRAMES;
      if (L.tile) {
        ox = ((ox % im.width) + im.width) % im.width;
        for (let x = ox - im.width; x < 320; x += im.width) {
          ctx.drawImage(im, x, oy);
          if (fim) ctx.drawImage(fim, 0, fr * fh, fim.width, fh, x, oy, fim.width, fh);
        }
      } else ctx.drawImage(im, ox, oy);
    }
    for (const s of scene.sprites) {
      if (s.after === L.name && !off[s.group] && !(s.group === 'flames' && off[L.name])) sprite(s);
    }
  }
}
function tick(now) {
  if (last === null) last = now;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; t += dt;
  if (playing && !dragging) {
    camX += dir * Number(speedEl.value) * dt;
    if (camX >= MAXCAM) { camX = MAXCAM; dir = -1; }
    if (camX <= 0) { camX = 0; dir = 1; }
    if (autoEl.checked) { phase += dt * 0.45; camUp = MAXUP / 2 + Math.sin(phase) * MAXUP * 0.47; }
  }
  heightEl.value = Math.round(camUp);
  draw();
  requestAnimationFrame(tick);
}
</script></body></html>
"""

ATTACKED = "cosmic-city-attacked"
ROLES_ATTACKED = {
    "sky": "Dark ash-grey backdrop, dusty toward the horizon. No stars.",
    "robo_planet": "Unchanged: the same file as the clean scene.",
    "clouds": "A pall of smoke in place of the clouds, lit dull red from below.",
    "tower": "The Tower, hit: its whole top on fire, roof and dome blown open, spire snapped.",
    "city_far": "The same rooftops, drained of colour; some broken, small fires and wisps of smoke.",
    "city_mid_back": "Same skyline, back row: broken tops, bare frames, fires.",
    "city_mid_front": "Same skyline, front row: broken tops, bare frames, fires.",
    "city_near_back": "Same near skyline, back row: floors gutted, blast holes, fires and smoke columns.",
    "city_near_front": "Same near skyline, front row: floors gutted, blast holes, fires and smoke columns.",
}


def write_preview(scenes, sheets, path):
    """scenes = list of dict(key, label, folder, layers, layout, roles, fires, extras)."""
    import json

    def uri(cv):
        return "data:image/png;base64," + base64.b64encode(cv.png()).decode("ascii")

    def row(fname, note, size, cols, sx="-", sy="-", pos="-"):
        return ("<tr><td>%s<br><span class=muted>%s</span></td><td class=n>%s</td><td>%d</td>"
                "<td class=n>%s</td><td class=n>%s</td><td class=n>%s</td></tr>" % (fname, note, size, cols, sx, sy, pos))

    imgs, seen = {}, {}
    for name, (sheet, fw, fh, n) in sheets.items():
        imgs[name] = uri(sheet)
    notes = {"pyramid_large": "Enemy pyramid. Two rows = two view angles: top row for pyramids overhead (some underside "
                              "showing), bottom row for ones low near the horizon (nearly side-on). "
                              "Each row is a 4-frame hover loop (lights chase, port pulses).",
             "pyramid_medium": "Same pyramid at half size: 2 angle rows of 4 frames.",
             "pyramid_far": "Hazed, for pyramids far off over the city: 2 angle rows, 1 frame each."}
    pyramids = [dict(after=a, img=n, x=x, y=y, fx=fx, fy=fy, bob=b, phase=ph, row=r_, fw=sheets[n][1], fh=sheets[n][2],
                     frames=sheets[n][3], fps=7, wrap=True, group="pyramids")
                for a, n, x, y, fx, fy, b, ph, r_ in SPRITES]
    out = []
    for S in scenes:
        lay, rows = [], []
        for L in S["layout"]:
            name, cv = L["name"], S["layers"][L["name"]]
            key = seen.setdefault(id(cv), "%s_%s" % (S["key"], name))       # a layer shared by both scenes is sent once
            imgs[key] = imgs.get(key) or uri(cv)
            entry = dict(L, img=key, fires=None)
            folder = folder_of(name) if folder_of(name) == "enemy" else S["folder"]
            scroll = ("%g" % L["fx"]) + (" (tiles)" if L["tile"] else "")
            rows.append(row("%s/%s.png" % (folder, name), S["roles"][name], "%d&times;%d" % (cv.w, cv.h),
                            len(cv.colors()), scroll, "%g" % L["fy"], "%d, %d" % (L["x"], L["y"])))
            if name in S["fires"]:
                fs = S["fires"][name]
                entry["fires"] = "%s_%s_fires" % (S["key"], name)
                imgs[entry["fires"]] = uri(fs)
                rows.append(row("%s/%s_fires.png" % (folder, name),
                                "Flame flicker for the strip above: %d frames stacked top to bottom, each the size of "
                                "the strip. Draw the current frame over the strip, in the same place." % FIRE_FRAMES,
                                "%d&times;%d &times; %d frames" % (fs.w, fs.h // FIRE_FRAMES, FIRE_FRAMES),
                                len(fs.colors()), scroll, "%g" % L["fy"], "%d, %d" % (L["x"], L["y"])))
            lay.append(entry)
            for E in S["extras"]:
                if E["after"] == name:
                    imgs[E["img"]] = uri(E["sheet"])
                    rows.append(row("%s/%s.png" % (S["folder"], E["img"]), E["note"],
                                    "%d&times;%d &times; %d frames" % (E["fw"], E["fh"], E["frames"]),
                                    len(E["sheet"].colors()), "%g" % E["fx"], "%g" % E["fy"], "%d, %d" % (E["x"], E["y"])))
        for name, (sheet, fw, fh, n) in sheets.items():
            rows.append(row("enemy/%s.png" % name, notes[name], "%d&times;%d%s &times; %d angles"
                            % (fw, fh, " &times; %d frames" % n if n > 1 else "", len(PYR_ANGLES)), len(sheet.colors())))
        extras = [{k: v for k, v in E.items() if k not in ("sheet", "note")} for E in S["extras"]]
        out.append(dict(key=S["key"], label=S["label"], layers=lay, sprites=pyramids + extras, rows="\n".join(rows)))
    html = (PREVIEW.replace("__IMG__", json.dumps(imgs)).replace("__SCENES__", json.dumps(out))
            .replace("__MAXUP__", str(CAM_UP_MAX)).replace("__FIREFRAMES__", str(FIRE_FRAMES)))
    with open(path, "w") as f:
        f.write(html)


def clearest_view(layers, layout, cam_up=CAM_UP_MAX // 2):
    """Camera x (for the still mockups) where the city hides the least of the Tower."""
    best, best_x = None, 0
    for cam_x in range(0, 2048, 16):
        hits = 0
        for L in layout:
            if not L["name"].startswith("city_") or L["name"] == "city_far":
                continue
            img = layers[L["name"]]
            ox = int(round(L["x"] - cam_x * L["fx"]))
            oy = int(round(L["y"] + cam_up * L["fy"]))
            for sy in range(40, 150, 4):
                for sx in range(112, 208, 4):
                    if 0 <= sy - oy < img.h and img.px[(sy - oy) * img.w + (sx - ox) % img.w] is not None:
                        hits += 1
        if best is None or hits < best:
            best, best_x = hits, cam_x
    return best_x


def main():
    layers = {
        "sky": make_sky(),
        "robo_planet": make_robo_planet(),
        "clouds": make_clouds(),
        "tower": make_tower(),
        "city_far": make_city_far(),
    }
    for name in STRIPS:
        layers[name] = make_city_strip(name)
    sheets = {}
    sheet, fw, fh = pyramid_sheet(1.0)
    sheets["pyramid_large"] = (sheet, fw, fh, 4)
    sheet, fw, fh = pyramid_sheet(0.5)
    sheets["pyramid_medium"] = (sheet, fw, fh, 4)
    sheet, fw, fh = pyramid_sheet(0.3, frames=1, pal=hazed(PYR, g(3, 0, 2), 0.5))
    sheets["pyramid_far"] = (sheet, fw, fh, 1)
    after, fires, plume = make_aftermath(layers)

    for name, img in layers.items():
        img.save(os.path.join(OUT, folder_of(name), name + ".png"))
    for name, (sheet, fw, fh, n) in sheets.items():
        sheet.save(os.path.join(OUT, "enemy", name + ".png"))
    for name, img in after.items():
        if img is not layers[name]:                         # the Robo Planet is the same file in both
            img.save(os.path.join(OUT, ATTACKED, name + ".png"))
    for name, fs in fires.items():
        fs.save(os.path.join(OUT, ATTACKED, name + "_fires.png"))
    plume.save(os.path.join(OUT, ATTACKED, "tower_smoke.png"))

    layout = build_layout(layers)
    tower = next(L for L in layout if L["name"] == "tower")
    smoke = dict(after="tower", img="tower_smoke", sheet=plume, x=tower["x"] + TOWER_WOUND[0] - PLUME["SX"],
                 y=tower["y"] + TOWER_WOUND[1] - PLUME["SY"], fx=tower["fx"], fy=tower["fy"], bob=0, phase=0, row=0,
                 fw=PLUME["W"], fh=PLUME["H"], frames=SMOKE_FRAMES, fps=7, wrap=False, group="flames",
                 note="The Tower's fire and the smoke pouring off it: %d-frame loop, frames side by side. Draw it "
                      "after the Tower; it moves with the Tower." % SMOKE_FRAMES)
    still = [("tower", cell(plume, PLUME["W"], PLUME["H"]), smoke["x"], smoke["y"], smoke["fx"], smoke["fy"])]
    cam_x = clearest_view(layers, layout)
    shots = {"low": 0, "mid": CAM_UP_MAX // 2, "high": CAM_UP_MAX}
    mocks = {k: compose(layers, sheets, layout, cam_x, up) for k, up in shots.items()}
    ruins = {k: compose(after, sheets, layout, cam_x, up, still) for k, up in shots.items()}
    for k in shots:
        mocks[k].save(os.path.join(OUT, "mockup_%s.png" % k))
        mocks[k].save(os.path.join(OUT, "mockup_%s@3x.png" % k), 3)
        ruins[k].save(os.path.join(OUT, "mockup_attacked_%s.png" % k))
        ruins[k].save(os.path.join(OUT, "mockup_attacked_%s@3x.png" % k), 3)
    for fn, left, right in (("mockup_low_vs_high@2x.png", mocks["low"], mocks["high"]),
                            ("mockup_attacked_low_vs_high@2x.png", ruins["low"], ruins["high"]),
                            ("mockup_before_after@2x.png", mocks["mid"], ruins["mid"])):
        pair = Canvas(SCREEN_W * 2 + 4, SCREEN_H, fill=(18, 9, 31))
        pair.blit(left, 0, 0)
        pair.blit(right, SCREEN_W + 4, 0)
        pair.save(os.path.join(OUT, fn), 2)
    write_preview([
        dict(key="clean", label="Cosmic City", folder="cosmic-city", layers=layers, layout=layout, roles=ROLES,
             fires={}, extras=[]),
        dict(key="attacked", label="After the attack", folder=ATTACKED, layers=after, layout=layout,
             roles=ROLES_ATTACKED, fires=fires, extras=[smoke]),
    ], sheets, os.path.join(HERE, "preview.html"))

    for title, lay in (("cosmic-city", layers), (ATTACKED, after)):
        print(title)
        for L in layout:
            img = lay[L["name"]]
            print("  %-16s %4dx%-4d %2d colours   top-left %4d,%-4d  scroll %.3g / %.3g"
                  % (L["name"], img.w, img.h, len(img.colors()), L["x"], L["y"], L["fx"], L["fy"]))
    for name, fs in fires.items():
        print("  %-22s %4dx%-4d %2d colours   (%d frames of %dx%d, stacked)"
              % (name + "_fires", fs.w, fs.h, len(fs.colors()), FIRE_FRAMES, fs.w, fs.h // FIRE_FRAMES))
    print("  %-22s %4dx%-4d %2d colours   (%d frames of %dx%d, side by side)   top-left %d,%d"
          % ("tower_smoke", plume.w, plume.h, len(plume.colors()), SMOKE_FRAMES, PLUME["W"], PLUME["H"], smoke["x"], smoke["y"]))
    print("enemy")
    for name, (sheet, fw, fh, n) in sheets.items():
        print("  %-16s %4dx%-4d %2d colours   (%d angle rows x %d frame%s of %dx%d)"
              % (name, sheet.w, sheet.h, len(sheet.colors()), len(PYR_ANGLES), n, "s" * (n > 1), fw, fh))

    if len(sys.argv) > 1:                                   # optional zoomed review copies
        dbg = sys.argv[1]
        for tag, lay in (("", layers), ("attacked_", after)):
            for name, img in lay.items():
                img.save(os.path.join(dbg, tag + name + ".png"), 1 if img.w > 600 else 2 if img.w > 300 else 4)
        for name, (sheet, fw, fh, n) in sheets.items():
            sheet.save(os.path.join(dbg, name + ".png"), 2 if sheet.w > 300 else 4)
        plume.save(os.path.join(dbg, "attacked_tower_smoke.png"), 2)
        for k in shots:
            mocks[k].save(os.path.join(dbg, "mock_%s.png" % k), 3)
            ruins[k].save(os.path.join(dbg, "mock_attacked_%s.png" % k), 3)


if __name__ == "__main__":
    main()
