"""Generate the 'studio' burger asset pack: richer, semi-realistic vector art.

Same contract as every pack (assets/README.md): side view, one canvas width
(W=400), light from top-left, and per layer `height`, `base` (where it rests
on the layer below) and `stack_height` (how much it raises the next layer).
Everything is deterministic (fixed random seeds) so the pack is reproducible.

    python3 tools/gen_studio_pack.py assets/packs/studio
"""
import json
import math
import os
import random
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "assets/packs/studio"
W = 400
os.makedirs(f"{OUT}/burger", exist_ok=True)

manifest = {
    "pack_id": "studio",
    "name": {"ar": "استوديو", "en": "Studio"},
    "version": 1,
    "license": "Original work, owned by the project. Free to use and modify.",
    "canvas_width": W,
    "light": "top-left",
    "burger": {},
    "drink": {},
}


# --------------------------------------------------------------- helpers

def f(v):
    return f"{v:.1f}"


def pts_path(pts, close=True):
    d = "M" + " L".join(f"{f(x)},{f(y)}" for x, y in pts)
    return d + (" Z" if close else "")


def smooth_path(pts, close=True):
    """Catmull-Rom through points → cubic Béziers (soft organic outlines)."""
    n = len(pts)
    if n < 3:
        return pts_path(pts, close)
    d = f"M{f(pts[0][0])},{f(pts[0][1])}"
    rng = range(n) if close else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n] if close or i > 0 else pts[i]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if close or i + 2 < n else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{f(c1[0])},{f(c1[1])} {f(c2[0])},{f(c2[1])} {f(p2[0])},{f(p2[1])}"
    return d + (" Z" if close else "")


def lin(id_, stops, x1=0, y1=0, x2=0, y2=1):
    s = "".join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops)
    return f'<linearGradient id="{id_}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'


def rad(id_, stops, cx=0.35, cy=0.3, r=0.8):
    s = "".join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops)
    return f'<radialGradient id="{id_}" cx="{cx}" cy="{cy}" r="{r}">{s}</radialGradient>'


def S(*cs):
    """stops helper: S((0,'#fff'),(1,'#000',0.5))"""
    return [(c[0], c[1], c[2] if len(c) > 2 else 1) for c in cs]


def shadow(cx, cy, rx, ry, a=0.32):
    return f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="url(#sh)" opacity="{a}"/>'


SHADOW_DEF = rad("sh", S((0, "#2a1208", 0.9), (0.6, "#2a1208", 0.35), (1, "#2a1208", 0)), 0.5, 0.5, 0.5)


def specks(rnd, n, x0, x1, ytop, ybot, colors, rmin=0.8, rmax=2.4, op=(0.5, 0.95)):
    out = []
    for _ in range(n):
        x = rnd.uniform(x0, x1)
        y = rnd.uniform(ytop(x), ybot(x))
        r = rnd.uniform(rmin, rmax)
        c = rnd.choice(colors)
        out.append(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(r)}" ry="{f(r * rnd.uniform(0.6, 1))}" fill="{c}" opacity="{rnd.uniform(*op):.2f}"/>')
    return "".join(out)


def save(key, h, base, stack, body, defs, ar, en, category):
    defs = SHADOW_DEF + defs
    # make ids unique per asset (some screens inline several SVGs)
    for token in ("sh", "g1", "g2", "g3", "g4", "g5", "cl", "cl2"):
        defs = defs.replace(f'id="{token}"', f'id="{key}-{token}"')
        body = body.replace(f"url(#{token})", f"url(#{key}-{token})")
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {h}" width="{W}" height="{h}">'
        f"<defs>{defs}</defs>{body}</svg>"
    )
    with open(f"{OUT}/burger/{key}.svg", "w") as fh:
        fh.write(svg)
    manifest["burger"][key] = {
        "file": f"burger/{key}.svg",
        "height": h,
        "base": base,
        "stack_height": stack,
        "name": {"ar": ar, "en": en},
        "category": category,
    }


# ------------------------------------------------------------------ buns

BUNS = {
    "sesame": dict(ar="خبز سمسم", en="Sesame bun", hi="#FBD58F", mid="#DE8E3E", lo="#A9561C", crumb="#FBEBC8", seeds="#FFF4DA", glaze=0.30),
    "brioche": dict(ar="بريوش", en="Brioche", hi="#FFC56A", mid="#D9782A", lo="#8E3F10", crumb="#FFE6B0", seeds=None, glaze=0.45),
    "black": dict(ar="خبز أسود", en="Black bun", hi="#6B6660", mid="#2E2B29", lo="#141211", crumb="#E9DDC8", seeds="#F4EFE6", glaze=0.22),
}


def dome_y(x, top=10, bottom=134, x0=6, x1=394):
    """Top outline of the bun dome (flattened super-ellipse)."""
    t = (x - (x0 + x1) / 2) / ((x1 - x0) / 2)
    t = max(-1, min(1, t))
    return bottom - (bottom - top) * (1 - abs(t) ** 2.6) ** (1 / 2.2)


def bun_top(name, c, seed):
    rnd = random.Random(seed)
    h, base = 152, 146
    xs = [6 + i * 388 / 80 for i in range(81)]
    top = [(x, dome_y(x)) for x in xs]
    outline = top + [(394, 140), (380, 146), (20, 146), (6, 140)]
    dome = smooth_path(outline)
    defs = (
        rad("g1", S((0, c["hi"]), (0.45, c["mid"]), (1, c["lo"])), 0.34, 0.18, 0.85)
        + lin("g2", S((0, c["lo"], 0), (0.7, c["lo"], 0), (1, c["lo"], 0.55)))
        + lin("g3", S((0, c["crumb"]), (1, "#C79A62")))
        + f'<clipPath id="cl"><path d="{dome}"/></clipPath>'
    )
    body = shadow(200, 147, 196, 6, 0.35)
    body += f'<path d="{dome}" fill="url(#g1)"/>'
    body += f'<path d="{dome}" fill="url(#g2)"/>'
    # cut face at the bottom (soft crumb)
    body += f'<g clip-path="url(#cl)"><rect x="0" y="132" width="400" height="16" fill="url(#g3)"/>'
    body += specks(rnd, 70, 14, 386, lambda x: 134, lambda x: 145, ["#E6C48F", "#F7E2B6", "#D8AE72"], 0.8, 2, (0.5, 0.9))
    body += "</g>"
    # glaze highlights
    body += f'<ellipse cx="128" cy="44" rx="74" ry="17" fill="#FFFFFF" opacity="{c["glaze"]}" transform="rotate(-14 128 44)"/>'
    body += f'<ellipse cx="96" cy="64" rx="22" ry="7" fill="#FFFFFF" opacity="{c["glaze"] * 0.8:.2f}" transform="rotate(-28 96 64)"/>'
    body += f'<path d="{smooth_path([(30, 120), (60, 70), (120, 34), (200, 22)], False)}" stroke="#FFFFFF" stroke-opacity="{c["glaze"] * 0.5:.2f}" stroke-width="3" fill="none" stroke-linecap="round"/>'
    if c["seeds"]:
        seeds = []
        for _ in range(48):
            x = rnd.uniform(40, 360)
            y = dome_y(x) + rnd.uniform(5, 70 - abs(x - 200) / 6)
            if y > 124:
                continue
            a = rnd.uniform(-40, 40)
            seeds.append(
                f'<g transform="translate({f(x)} {f(y)}) rotate({a:.0f})">'
                f'<ellipse cx="1" cy="1.6" rx="5.6" ry="3" fill="#5a2a0c" opacity="0.35"/>'
                f'<ellipse rx="5.6" ry="3" fill="{c["seeds"]}"/>'
                f'<ellipse cx="-1.6" cy="-0.9" rx="2.2" ry="1" fill="#FFFFFF" opacity="0.8"/></g>'
            )
        body += f'<g clip-path="url(#cl)">{"".join(seeds)}</g>'
    save(f"bun_{name}_top", h, base, 136, body, defs, f'{c["ar"]} (فوق)', f'{c["en"]} (top)', "bun_top")


def bun_bottom(name, c, seed):
    rnd = random.Random(seed)
    h, base = 74, 68
    outline = [(8, 14), (200, 12), (392, 14), (396, 30), (388, 56), (360, 67), (40, 67), (12, 56), (4, 30)]
    shape = smooth_path(outline)
    defs = (
        lin("g1", S((0, c["mid"]), (0.55, c["mid"]), (1, c["lo"])))
        + lin("g2", S((0, c["crumb"]), (1, "#D9B07A")))
        + rad("g3", S((0, "#FFFFFF", 0.35), (1, "#FFFFFF", 0)), 0.25, 0.4, 0.6)
        + f'<clipPath id="cl"><path d="{shape}"/></clipPath>'
    )
    body = shadow(200, 69, 196, 5, 0.38)
    body += f'<path d="{shape}" fill="url(#g1)"/>'
    body += f'<path d="{shape}" fill="url(#g3)"/>'
    body += f'<g clip-path="url(#cl)"><rect x="0" y="8" width="400" height="13" fill="url(#g2)"/>'
    body += specks(rnd, 90, 10, 390, lambda x: 11, lambda x: 20, ["#E8C58E", "#F9E8C2", "#CFA066"], 0.8, 2.1, (0.5, 0.9))
    body += '<rect x="0" y="19" width="400" height="3" fill="#8a4a1c" opacity="0.25"/></g>'
    save(f"bun_{name}_bottom", h, base, 56, body, defs, f'{c["ar"]} (تحت)', f'{c["en"]} (bottom)', "bun_bottom")


# --------------------------------------------------------------- patties

def lumpy_slab(rnd, x0, x1, ytop, ybot, bump=3.5, step=14, ends=14):
    """Organic slab outline (patties) with rounded ends."""
    top, bot = [], []
    n = int((x1 - x0 - 2 * ends) / step)
    for i in range(n + 1):
        x = x0 + ends + i * (x1 - x0 - 2 * ends) / n
        top.append((x, ytop + rnd.uniform(-bump, bump)))
        bot.append((x, ybot + rnd.uniform(-bump * 0.7, bump * 0.7)))
    mid, half = (ytop + ybot) / 2, (ybot - ytop) / 2
    # rounded ends: half-ellipses from the top edge to the bottom edge
    arc = [math.pi / 2 - i * math.pi / 6 for i in range(1, 6)]
    right = [(x1 - ends + ends * math.cos(a), mid - half * math.sin(a)) for a in arc]
    left = [(x0 + ends - ends * math.cos(a), mid + half * math.sin(a)) for a in arc]
    return top + right + list(reversed(bot)) + left


def patty(key, ar, en, seed, cols, speck_cols, nspecks, extra=None, x0=10, x1=390, ytop=10, ybot=58, bump=3.5, crust=None):
    rnd = random.Random(seed)
    h, base = 68, 58
    shape = smooth_path(lumpy_slab(rnd, x0, x1, ytop, ybot, bump))
    defs = (
        lin("g1", S((0, cols[0]), (0.45, cols[1]), (1, cols[2])))
        + lin("g2", S((0, "#FFFFFF", 0.22), (0.25, "#FFFFFF", 0), (1, "#000000", 0.25)))
        + f'<clipPath id="cl"><path d="{shape}"/></clipPath>'
    )
    body = shadow(200, 60, 194, 6, 0.4)
    body += f'<path d="{shape}" fill="url(#g1)"/>'
    body += f'<g clip-path="url(#cl)">'
    body += specks(rnd, nspecks, x0, x1, lambda x: ytop - 4, lambda x: ybot + 4, speck_cols, 0.9, crust or 2.6, (0.45, 0.95))
    if extra:
        body += extra(rnd)
    body += f'<path d="{shape}" fill="url(#g2)"/></g>'
    # glistening top edge
    body += f'<path d="{smooth_path([(x0 + 30, ytop + 3), (120, ytop + 1), (220, ytop + 2), (330, ytop + 1)], False)}" stroke="#FFE6C8" stroke-opacity="0.35" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
    save(key, h, base, 46, body, defs, ar, en, "protein")


def veggie_bits(rnd):
    out = []
    for _ in range(38):
        x, y = rnd.uniform(30, 370), rnd.uniform(16, 52)
        c = rnd.choice(["#9CCC4A", "#7FB23A", "#F4C542", "#E67E22", "#C0392B"])
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{rnd.uniform(2.2, 3.6):.1f}" fill="{c}"/><circle cx="{f(x - 0.8)}" cy="{f(y - 0.9)}" r="1" fill="#FFFFFF" opacity="0.55"/>')
    return "".join(out)


# ---------------------------------------------------------------- cheese

def cheese_slice(key, ar, en, seed, top, bottom, edge, holes=False, melty=False):
    rnd = random.Random(seed)
    h, base = 62, 22
    pts = [(4, 14), (200, 12), (396, 14)]
    # drapes / drips hanging below the slice on its way down
    drips = []
    xs = sorted(rnd.sample(range(30, 370, 20), 6 if melty else 4))
    right = [(396, 22)]
    for x in reversed(xs):
        length = rnd.uniform(16, 40) if melty else rnd.uniform(10, 30)
        wdt = rnd.uniform(10, 20)
        drips += [(x + wdt, 22), (x + wdt * 0.55, 22 + length), (x, 24 + length + 3), (x - wdt * 0.55, 22 + length), (x - wdt, 22)]
    shape = smooth_path(pts + right + drips + [(4, 22)])
    defs = (
        lin("g1", S((0, top), (1, bottom)))
        + lin("g2", S((0, "#FFFFFF", 0.5), (0.18, "#FFFFFF", 0), (1, "#000000", 0.08)))
        + f'<clipPath id="cl"><path d="{shape}"/></clipPath>'
    )
    body = shadow(200, 24, 190, 4, 0.25)
    body += f'<path d="{shape}" fill="url(#g1)" stroke="{edge}" stroke-width="1.2" stroke-opacity="0.55"/>'
    body += f'<path d="{shape}" fill="url(#g2)"/>'
    if holes:
        hs = []
        for _ in range(9):
            x, y = rnd.uniform(30, 370), rnd.uniform(15, 30)
            rx = rnd.uniform(4, 8)
            hs.append(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(rx)}" ry="{f(rx * 0.55)}" fill="#D9AE3A" opacity="0.85"/><ellipse cx="{f(x)}" cy="{f(y + 1)}" rx="{f(rx * 0.7)}" ry="{f(rx * 0.32)}" fill="#C99A2A" opacity="0.7"/>')
        body += f'<g clip-path="url(#cl)">{"".join(hs)}</g>'
    body += '<path d="M24,15 C120,12 260,12 380,15" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="2" fill="none" stroke-linecap="round"/>'
    save(key, h, base, 10, body, defs, ar, en, "cheese")


def halloumi():
    rnd = random.Random(31)
    h, base = 44, 36
    body = shadow(200, 38, 192, 5, 0.32)
    defs = lin("g1", S((0, "#FFF4D8"), (1, "#EBD2A0"))) + lin("g2", S((0, "#C98A3C"), (1, "#8E5520")))
    for i, x in enumerate([14, 136, 258]):
        y = 12 + rnd.uniform(-2, 2)
        body += f'<rect x="{x}" y="{f(y)}" width="130" height="24" rx="6" fill="url(#g1)" stroke="#D8B477" stroke-width="1.2"/>'
        body += f'<rect x="{x}" y="{f(y)}" width="130" height="5" rx="3" fill="url(#g2)" opacity="0.85"/>'
        for gx in range(x + 14, x + 126, 22):
            body += f'<path d="M{gx},{f(y + 2)} l10,20" stroke="#9A5E22" stroke-width="5" stroke-linecap="round" opacity="0.75"/>'
        body += f'<rect x="{x + 6}" y="{f(y + 7)}" width="60" height="3" rx="1.5" fill="#FFFFFF" opacity="0.5"/>'
    save("cheese_halloumi", h, base, 24, body, defs, "حلوم مشوي", "Grilled halloumi", "cheese")


# ------------------------------------------------------------------- veg

def lettuce():
    rnd = random.Random(41)
    h, base = 56, 38
    def leaf(yt, yb, amp, seed, extend):
        r = random.Random(seed)
        top = [(x, yt + amp * math.sin(x / 17 + seed) + r.uniform(-2.5, 2.5)) for x in range(-extend, 401 + extend, 9)]
        bot = [(x, yb + amp * 1.3 * math.sin(x / 13 + seed * 2) + r.uniform(-3, 4)) for x in range(400 + extend, -extend - 1, -9)]
        return smooth_path(top + bot)
    back = leaf(15, 40, 4, 1, 0)
    front = leaf(19, 37, 3.5, 2, -8)
    defs = lin("g1", S((0, "#B8EA6B"), (1, "#4F9A28"))) + lin("g2", S((0, "#D8F59A"), (0.6, "#7CC23F"), (1, "#3F8A22")))
    body = shadow(200, 42, 196, 5, 0.3)
    body += f'<path d="{back}" fill="url(#g1)"/>'
    body += f'<path d="{front}" fill="url(#g2)"/>'
    veins = []
    for x in range(20, 390, 28):
        x2 = x + rnd.uniform(-8, 8)
        veins.append(f'<path d="M{x},24 Q{f(x2 + 6)},31 {f(x2)},38" stroke="#E9FFC8" stroke-width="1.4" stroke-opacity="0.65" fill="none" stroke-linecap="round"/>')
    body += "".join(veins)
    body += '<path d="M10,22 C120,19 280,19 392,22" stroke="#F2FFD9" stroke-width="2" stroke-opacity="0.55" fill="none"/>'
    save("lettuce", h, base, 16, body, defs, "خس", "Lettuce", "veg")


def tomato():
    rnd = random.Random(51)
    h, base = 40, 32
    defs = lin("g1", S((0, "#F0503A"), (0.5, "#D3271C"), (1, "#9E150F"))) + lin("g2", S((0, "#FF8A74"), (1, "#E8473A")))
    body = shadow(200, 34, 194, 5, 0.3)
    for i, x in enumerate([4, 132, 260]):
        y = 12 + (i % 2) * 2
        body += f'<rect x="{x}" y="{y}" width="136" height="19" rx="9.5" fill="url(#g1)"/>'
        body += f'<rect x="{x + 6}" y="{y + 4}" width="124" height="9" rx="4.5" fill="url(#g2)" opacity="0.9"/>'
        for s in range(5):
            sx = x + 18 + s * 25 + rnd.uniform(-4, 4)
            body += f'<ellipse cx="{f(sx)}" cy="{y + 8.5}" rx="3.2" ry="1.8" fill="#FBE7A1" opacity="0.85"/>'
        body += f'<rect x="{x + 10}" y="{y + 2}" width="54" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.55"/>'
    save("tomato", h, base, 20, body, defs, "بندورة", "Tomato", "veg")


def rings_row(key, ar, en, seed, n, outer, inner, edge, h=28, base=20, stack=8, wdt=96, thick=11, cat="veg", seeds=None):
    rnd = random.Random(seed)
    defs = lin("g1", S((0, outer[0]), (1, outer[1])))
    body = shadow(200, base + 2, 192, 4, 0.25)
    step = (400 - wdt) / (n - 1)
    for i in range(n):
        x = 4 + i * step + rnd.uniform(-4, 4)
        y = 9 + rnd.uniform(-1.5, 2.5)
        body += f'<rect x="{f(x)}" y="{f(y)}" width="{wdt}" height="{thick}" rx="{thick / 2:.1f}" fill="url(#g1)" stroke="{edge}" stroke-width="1.6"/>'
        body += f'<rect x="{f(x + 7)}" y="{f(y + 3)}" width="{wdt - 14}" height="{thick - 6:.1f}" rx="{(thick - 6) / 2:.1f}" fill="{inner}" opacity="0.85"/>'
        if seeds:
            for s in range(4):
                body += f'<ellipse cx="{f(x + 18 + s * (wdt - 36) / 3)}" cy="{f(y + thick / 2)}" rx="2.2" ry="1.4" fill="{seeds}"/>'
        body += f'<rect x="{f(x + 10)}" y="{f(y + 1.5)}" width="{wdt * 0.35:.1f}" height="1.8" rx="0.9" fill="#FFFFFF" opacity="0.6"/>'
    save(key, h, base, stack, body, defs, ar, en, cat)


def pickles():
    rnd = random.Random(61)
    h, base = 26, 20
    defs = lin("g1", S((0, "#6E9A2A"), (1, "#3F6516")))
    body = shadow(200, 22, 192, 4, 0.25)
    for i in range(5):
        x = 8 + i * 76 + rnd.uniform(-5, 5)
        y = 8 + rnd.uniform(-1, 2)
        body += f'<rect x="{f(x)}" y="{f(y)}" width="72" height="12" rx="6" fill="url(#g1)"/>'
        body += f'<rect x="{f(x + 5)}" y="{f(y + 3)}" width="62" height="6" rx="3" fill="#C9DC6A" opacity="0.9"/>'
        for r in range(7):
            body += f'<rect x="{f(x + 8 + r * 9)}" y="{f(y)}" width="1.3" height="3" fill="#2E4E10" opacity="0.6"/>'
        body += f'<rect x="{f(x + 9)}" y="{f(y + 4)}" width="22" height="1.6" rx="0.8" fill="#FFFFFF" opacity="0.55"/>'
    save("pickles", h, base, 8, body, defs, "مخلل", "Pickles", "veg")


def mushroom():
    rnd = random.Random(71)
    h, base = 38, 30
    defs = lin("g1", S((0, "#A8734C"), (1, "#6B3E22"))) + lin("g2", S((0, "#F1DCC0"), (1, "#C8A07C")))
    body = shadow(200, 32, 192, 5, 0.3)
    for i in range(5):
        x = 6 + i * 78 + rnd.uniform(-4, 4)
        y = 10 + rnd.uniform(-1, 2)
        w = 82
        cap = f"M{f(x)},{f(y + 14)} C{f(x)},{f(y)} {f(x + w)},{f(y)} {f(x + w)},{f(y + 14)} Z"
        body += f'<path d="{cap}" fill="url(#g1)"/>'
        body += f'<rect x="{f(x + 2)}" y="{f(y + 12)}" width="{w - 4}" height="9" rx="4" fill="url(#g2)"/>'
        for g in range(8):
            body += f'<rect x="{f(x + 8 + g * 9)}" y="{f(y + 14)}" width="1.2" height="6" fill="#9C7656" opacity="0.6"/>'
        body += f'<path d="M{f(x + 12)},{f(y + 8)} Q{f(x + 26)},{f(y + 3)} {f(x + 40)},{f(y + 4)}" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="2" fill="none" stroke-linecap="round"/>'
    save("mushroom", h, base, 20, body, defs, "فطر", "Mushroom", "veg")


# ---------------------------------------------------------------- sauces

def sauce(key, ar, en, seed, light, dark, outline=None, flecks=None, gloss=0.5):
    rnd = random.Random(seed)
    h, base = 36, 14
    top = [(x, 10 + 1.6 * math.sin(x / 21 + seed) + rnd.uniform(-0.6, 0.6)) for x in range(6, 395, 12)]
    bot = []
    x = 394
    while x > 6:
        bot.append((x, 17 + rnd.uniform(-0.8, 0.8)))
        if rnd.random() < 0.42 and 30 < x < 370:
            L = rnd.uniform(5, 16)
            bot += [(x - 4, 17), (x - 6, 17 + L), (x - 9, 19 + L + 2), (x - 12, 17 + L), (x - 14, 17)]
            x -= 22
        else:
            x -= 13
    shape = smooth_path(top + bot)
    defs = lin("g1", S((0, light), (1, dark)))
    stroke = f' stroke="{outline}" stroke-width="1.3"' if outline else ""
    body = f'<path d="{shape}" fill="url(#g1)"{stroke}/>'
    if flecks:
        body += specks(rnd, 40, 14, 386, lambda x: 11, lambda x: 16, flecks, 0.6, 1.4, (0.7, 1))
    body += f'<path d="M14,11.5 C120,9.5 280,9.5 386,11.5" stroke="#FFFFFF" stroke-opacity="{gloss}" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
    save(key, h, base, 5, body, defs, ar, en, "sauce")


# ---------------------------------------------------------------- extras

def bacon():
    rnd = random.Random(81)
    h, base = 36, 30
    defs = lin("g1", S((0, "#C4553A"), (1, "#7E2414")))
    body = shadow(200, 32, 192, 5, 0.3)
    for k, y0 in enumerate([10, 15]):
        ph = k * 1.7
        top = [(x, y0 + 4 * math.sin(x / 26 + ph)) for x in range(0, 401, 10)]
        bot = [(x, y0 + 10 + 4 * math.sin(x / 26 + ph) + rnd.uniform(-0.5, 0.5)) for x in range(400, -1, -10)]
        body += f'<path d="{smooth_path(top + bot)}" fill="url(#g1)" stroke="#5E1A0E" stroke-width="1.4"/>'
        fat = [(x, y0 + 4.5 + 4 * math.sin(x / 26 + ph)) for x in range(4, 397, 10)]
        body += f'<path d="{smooth_path(fat, False)}" stroke="#F6D2B2" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.9"/>'
        body += specks(rnd, 30, 4, 396, lambda x: y0 + 1, lambda x: y0 + 12, ["#5A160A", "#3E0F06"], 0.7, 1.6, (0.5, 0.9))
    save("beef_bacon", h, base, 20, body, defs, "بيكون بقري", "Beef bacon", "extra")


def egg():
    rnd = random.Random(91)
    h, base = 50, 40
    top = [(x, 28 + rnd.uniform(-2.5, 1.5)) for x in range(4, 397, 14)]
    bot = [(x, 39 + rnd.uniform(-1.5, 3.5)) for x in range(396, 3, -14)]
    white = smooth_path(top + bot)
    defs = lin("g1", S((0, "#FFFFFF"), (1, "#F1E9DA"))) + rad("g2", S((0, "#FFE082"), (0.55, "#FFB300"), (1, "#F57C00")), 0.4, 0.35, 0.7)
    body = shadow(200, 42, 194, 5, 0.3)
    body += f'<path d="{white}" fill="url(#g1)" stroke="#D9A85E" stroke-width="2.2" stroke-opacity="0.75"/>'
    body += '<path d="M138,32 C138,8 262,8 262,32 Z" fill="url(#g2)"/>'
    body += '<ellipse cx="180" cy="17" rx="20" ry="6" fill="#FFFFFF" opacity="0.6" transform="rotate(-10 180 17)"/>'
    save("egg", h, base, 22, body, defs, "بيضة مقلية", "Fried egg", "extra")


def onion_rings_fried():
    rnd = random.Random(101)
    h, base = 48, 38
    defs = lin("g1", S((0, "#F5C062"), (0.6, "#D98E2F"), (1, "#A9601C"))) + lin("g2", S((0, "#7A3F12"), (1, "#4A240A")))
    body = shadow(200, 40, 194, 6, 0.35)
    for x in [70, 200, 330]:
        cx, cy = x + rnd.uniform(-4, 4), 22 + rnd.uniform(-1.5, 1.5)
        outer = [(cx + 66 * math.cos(a) + rnd.uniform(-1.6, 1.6), cy + 15 * math.sin(a) + rnd.uniform(-1.4, 1.4)) for a in [i * math.pi / 14 for i in range(28)]]
        body += f'<path d="{smooth_path(outer)}" fill="url(#g1)"/>'
        body += f'<ellipse cx="{f(cx)}" cy="{f(cy - 1)}" rx="36" ry="5.5" fill="url(#g2)"/>'
        body += specks(rnd, 26, cx - 60, cx + 60, lambda xx: cy - 11, lambda xx: cy + 11, ["#FFE2A0", "#B8691E"], 0.8, 1.8, (0.55, 0.95))
        body += f'<path d="M{f(cx - 48)},{f(cy - 8)} Q{f(cx - 10)},{f(cy - 15)} {f(cx + 30)},{f(cy - 11)}" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="2" fill="none" stroke-linecap="round"/>'
    save("onion_rings_fried", h, base, 26, body, defs, "حلقات بصل مقلية", "Fried onion rings", "extra")


def avocado():
    rnd = random.Random(111)
    h, base = 28, 22
    defs = lin("g1", S((0, "#E3F2A3"), (0.7, "#A9D25A"), (1, "#7DAF3A")))
    body = shadow(200, 24, 192, 4, 0.25)
    for i in range(6):
        x = 6 + i * 64 + rnd.uniform(-3, 3)
        y = 9 + rnd.uniform(-1, 1.5)
        d = f"M{f(x)},{f(y + 10)} C{f(x + 8)},{f(y - 2)} {f(x + 70)},{f(y - 2)} {f(x + 78)},{f(y + 8)} C{f(x + 66)},{f(y + 14)} {f(x + 12)},{f(y + 14)} {f(x)},{f(y + 10)} Z"
        body += f'<path d="{d}" fill="url(#g1)" stroke="#2F5E1C" stroke-width="2.4"/>'
        body += f'<path d="M{f(x + 14)},{f(y + 4)} Q{f(x + 38)},{f(y)} {f(x + 60)},{f(y + 3)}" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
    save("avocado", h, base, 12, body, defs, "أفوكادو", "Avocado", "extra")


# ----------------------------------------------------------------- stage

def board():
    rnd = random.Random(121)
    h, base = 46, 38
    defs = lin("g1", S((0, "#D9A066"), (0.5, "#B87A42"), (1, "#7E4E25"))) + lin("g2", S((0, "#F0C28C"), (1, "#C98F55")))
    body = shadow(200, 40, 200, 6, 0.45)
    body += '<rect x="0" y="12" width="400" height="26" rx="10" fill="url(#g1)"/>'
    body += '<rect x="0" y="12" width="400" height="6" rx="3" fill="url(#g2)"/>'
    for i in range(7):
        y = 20 + i * 2.6 + rnd.uniform(-0.6, 0.6)
        pts = [(x, y + 1.2 * math.sin(x / (30 + i * 4) + i)) for x in range(8, 393, 16)]
        body += f'<path d="{smooth_path(pts, False)}" stroke="#6E4120" stroke-opacity="{rnd.uniform(0.25, 0.45):.2f}" stroke-width="1" fill="none"/>'
    body += '<ellipse cx="300" cy="27" rx="12" ry="3" fill="#6E4120" opacity="0.35"/>'
    save("board", h, base, 24, body, defs, "لوح التقديم", "Serving board", "stage")


def wrap_paper():
    h = 260
    defs = lin("g1", S((0, "#F4E4C8"), (1, "#D8BE94")))
    body = '<path d="M14,30 L200,6 L386,30 L386,260 L14,260 Z" fill="url(#g1)"/>'
    for x in range(30, 380, 36):
        body += f'<rect x="{x}" y="40" width="14" height="220" fill="#C2410C" opacity="0.18"/>'
    body += '<path d="M14,30 L200,6 L386,30" stroke="#B89466" stroke-width="2" fill="none"/>'
    save("wrap_paper", h, 260, 0, body, defs, "ورق التغليف", "Wrapping paper", "stage")


# ------------------------------------------------------------------ build

for i, (k, c) in enumerate(BUNS.items()):
    bun_top(k, c, 10 + i)
    bun_bottom(k, c, 20 + i)

patty("patty_beef", "لحمة بقر", "Beef patty", 1, ["#7A4127", "#4F2716", "#2B140A"],
      ["#2A1208", "#3A1A0C", "#8C5236", "#A0583A", "#C97A52"], 340)
patty("patty_chicken_crispy", "دجاج كرسبي", "Crispy chicken", 2, ["#F7C46E", "#DB8F35", "#A65A1C"],
      ["#FFE0A0", "#FFF0C8", "#B8691E", "#8E4A14"], 420, x0=2, x1=398, ytop=9, ybot=60, bump=5.5, crust=2.2)
patty("patty_veggie", "نباتي", "Veggie patty", 3, ["#8C8A3E", "#636227", "#3F3E17"],
      ["#2F2E10", "#A3A04E"], 160, extra=veggie_bits)

cheese_slice("cheese_cheddar", "شيدر", "Cheddar", 4, "#FFD24A", "#F39A0B", "#D97A00")
cheese_slice("cheese_swiss", "سويسري", "Swiss", 5, "#FFF0B8", "#EFCB64", "#C9A23A", holes=True)
cheese_slice("cheese_mozzarella", "موزاريلا", "Mozzarella", 6, "#FFFFFA", "#EFE5CF", "#CDBFA0", melty=True)
halloumi()

lettuce()
tomato()
rings_row("onion", "بصل", "Onion", 7, 5, ("#FBF0FA", "#E3BEE0"), "#FFFFFF", "#B36AA8", stack=8)
pickles()
rings_row("jalapeno", "هالبينو", "Jalapeño", 8, 6, ("#5DBB46", "#2F7D24"), "#BFE59A", "#22601A", wdt=70, thick=11, seeds="#FFF6D6", stack=8)
mushroom()

sauce("sauce_ketchup", "كاتشب", "Ketchup", 11, "#E0352A", "#9E150D")
sauce("sauce_mayo", "مايونيز", "Mayonnaise", 12, "#FFF9E6", "#EADBB0", outline="#CDB67E", gloss=0.8)
sauce("sauce_garlic", "صوص الثوم", "Garlic sauce", 13, "#FFFFF5", "#E9E1CA", outline="#C9BB93", flecks=["#7FA83A", "#5E8A26"], gloss=0.8)
sauce("sauce_bbq", "باربكيو", "BBQ", 14, "#6E3418", "#341405", gloss=0.6)
sauce("sauce_spicy", "سبايسي", "Spicy", 15, "#F25C24", "#B3260A", flecks=["#7A0F05", "#FFC07A"])
sauce("sauce_mustard", "خردل", "Mustard", 16, "#FFD43B", "#DDA200")
sauce("sauce_house", "صوص المطعم", "House sauce", 17, "#F7B27A", "#D56E36", flecks=["#6E9A2A", "#FFFFFF"])

bacon()
egg()
onion_rings_fried()
avocado()
board()
wrap_paper()

with open(f"{OUT}/manifest.json", "w", encoding="utf-8") as fh:
    json.dump(manifest, fh, ensure_ascii=False, indent=2)
print(f"studio pack: {len(manifest['burger'])} burger layers → {OUT}")
