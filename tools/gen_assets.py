"""Generate the default 'flat-warm' SVG asset pack for the build-your-meal demo.

Every burger layer shares one canvas width (W=400) and is drawn side-view,
centred, with the same light direction (top-left). The manifest records each
layer's height and how much it adds to the stack, so the app can stack any
pack without code changes.
"""
import json
import math
import os
import random
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "assets/packs/flat-warm"
W = 400
random.seed(7)

os.makedirs(f"{OUT}/burger", exist_ok=True)
os.makedirs(f"{OUT}/drink", exist_ok=True)

manifest = {
    "pack_id": "flat-warm",
    "name": {"ar": "دافئ مسطّح", "en": "Flat Warm"},
    "version": 1,
    "license": "Original work, owned by the project. Free to use and modify.",
    "canvas_width": W,
    "light": "top-left",
    "burger": {},
    "drink": {},
}


def svg(h, body, defs=""):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {h}" '
        f'width="{W}" height="{h}">'
        f"<defs>{defs}</defs>{body}</svg>"
    )


def lg(id_, stops, x1=0, y1=0, x2=0, y2=1):
    s = "".join(
        f'<stop offset="{o}" stop-color="{c}"{f" stop-opacity=\"{a}\"" if a is not None else ""}/>'
        for o, c, a in [(st + (None,))[:3] for st in stops]
    )
    return f'<linearGradient id="{id_}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'


def save(group, key, h, stack, body, defs="", ar="", en="", category="", extra=None):
    path = f"{group}/{key}.svg"
    # gradient ids must be unique per asset: many SVGs are inlined in one page
    defs = defs.replace('id="g"', f'id="{key}-g"'); body = body.replace("url(#g)", f"url(#{key}-g)")
    with open(f"{OUT}/{path}", "w") as f:
        f.write(svg(h, body, defs))
    entry = {
        "file": path,
        "height": h,
        "stack_height": stack,
        "name": {"ar": ar, "en": en},
        "category": category,
    }
    if extra:
        entry.update(extra)
    manifest[group][key] = entry


def wavy(x0, x1, y, amp, n, jitter=0.0, phase=0.0):
    pts = []
    steps = n * 8
    for i in range(steps + 1):
        x = x0 + (x1 - x0) * i / steps
        yy = y + amp * math.sin(phase + i / steps * n * 2 * math.pi) + random.uniform(-jitter, jitter)
        pts.append((x, yy))
    return pts


def poly(pts):
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)


# ---------------------------------------------------------------- buns
def bun_top(key, ar, en, c1, c2, cut, seeds=None, gloss=0.25):
    h = 150
    defs = lg("g", [(0, c1), (1, c2)])
    body = (
        '<path d="M18,138 C18,38 100,6 200,6 C300,6 382,38 382,138 '
        'Q382,150 368,150 L32,150 Q18,150 18,138 Z" fill="url(#g)"/>'
        f'<path d="M24,136 L376,136 Q380,148 366,148 L34,148 Q20,148 24,136Z" fill="{cut}"/>'
        f'<ellipse cx="135" cy="48" rx="70" ry="20" fill="#fff" opacity="{gloss}" transform="rotate(-14 135 48)"/>'
    )
    if seeds:
        for _ in range(34):
            for _try in range(30):
                x = random.uniform(40, 360)
                y = random.uniform(16, 118)
                # inside dome (approx ellipse)
                if ((x - 200) / 170) ** 2 + ((y - 140) / 128) ** 2 < 0.92:
                    break
            r = random.uniform(-40, 40)
            body += (
                f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="6" ry="3" fill="{seeds}" '
                f'transform="rotate({r:.0f} {x:.1f} {y:.1f})"/>'
            )
    save("burger", key, h, 140, body, defs, ar, en, "bun_top")


def bun_bottom(key, ar, en, c1, c2, cut):
    h = 72
    defs = lg("g", [(0, c1), (1, c2)])
    body = (
        '<path d="M24,10 L376,10 Q388,10 386,24 L380,54 Q376,70 352,70 L48,70 '
        'Q24,70 20,54 L14,24 Q12,10 24,10Z" fill="url(#g)"/>'
        f'<rect x="16" y="4" width="368" height="18" rx="9" fill="{cut}"/>'
    )
    save("burger", key, h, 66, body, defs, ar, en, "bun_bottom")


bun_top("bun_sesame_top", "خبز سمسم (فوق)", "Sesame bun (top)", "#F2B65E", "#C4752A", "#F6DCAE", seeds="#FFF4DA")
bun_bottom("bun_sesame_bottom", "خبز سمسم (تحت)", "Sesame bun (bottom)", "#D98C3C", "#B36623", "#F6DCAE")
bun_top("bun_brioche_top", "بريوش (فوق)", "Brioche (top)", "#E7943A", "#9E5219", "#F7D9A0", gloss=0.38)
bun_bottom("bun_brioche_bottom", "بريوش (تحت)", "Brioche (bottom)", "#D47F2C", "#9A5019", "#F7D9A0")
bun_top("bun_black_top", "خبز أسود (فوق)", "Black bun (top)", "#4A4A4A", "#151515", "#5C5650", seeds="#F3EFE6", gloss=0.18)
bun_bottom("bun_black_bottom", "خبز أسود (تحت)", "Black bun (bottom)", "#3A3A3A", "#161616", "#5C5650")


# ---------------------------------------------------------------- patties
def lumpy_slab(y0, y1, amp, jitter, x0=16, x1=384):
    top = wavy(x0 + 20, x1 - 20, y0, amp, 9, jitter)
    bot = wavy(x1 - 20, x0 + 20, y1, amp, 9, jitter)
    d = f"M{x0+20},{y0} "
    d += " ".join(f"L{x:.1f},{y:.1f}" for x, y in top)
    d += f" Q{x1},{y0} {x1},{(y0+y1)/2} Q{x1},{y1} {x1-20},{y1} "
    d += " ".join(f"L{x:.1f},{y:.1f}" for x, y in bot)
    d += f" Q{x0},{y1} {x0},{(y0+y1)/2} Q{x0},{y0} {x0+20},{y0} Z"
    return d


def patty(key, ar, en, c1, c2, speck, dark):
    h = 66
    defs = lg("g", [(0, c1), (1, c2)])
    body = f'<path d="{lumpy_slab(8, 58, 2.2, 1.4)}" fill="url(#g)"/>'
    for _ in range(70):
        x, y = random.uniform(30, 370), random.uniform(16, 52)
        r = random.uniform(1.2, 3.2)
        col = speck if random.random() < 0.55 else dark
        body += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{col}" opacity="0.75"/>'
    body += '<path d="M44,18 Q200,10 356,18" stroke="#fff" stroke-opacity="0.18" stroke-width="5" fill="none" stroke-linecap="round"/>'
    save("burger", key, h, 52, body, defs, ar, en, "protein")


patty("patty_beef", "لحمة بقر", "Beef patty", "#7E4428", "#3F1E10", "#A0623E", "#2A120A")
patty("patty_chicken_crispy", "دجاج كرسبي", "Crispy chicken", "#EAA845", "#B06A1C", "#F8D27A", "#8E4E12")
patty("patty_veggie", "نباتي", "Veggie patty", "#7C8A44", "#4A5426", "#B7C36A", "#D88A3A")


# ---------------------------------------------------------------- cheese
def cheese(key, ar, en, c1, c2, holes=None):
    h = 56
    defs = lg("g", [(0, c1), (1, c2)])
    # slab with drips
    d = "M10,6 L390,6 L394,14 Q396,44 384,46 Q374,46 372,22 "
    drips = [(320, 40), (250, 30), (180, 44), (110, 28)]
    x_prev = 372
    for x, depth in drips:
        d += f"L{x+16},20 Q{x+14},{depth+4} {x},{depth+4} Q{x-14},{depth+4} {x-16},20 "
        x_prev = x - 16
    d += "L28,22 Q26,48 16,46 Q4,44 6,14 Z"
    edge = ' stroke="#E0D2B4" stroke-width="1.5"' if c1.upper().startswith("#FFF") else ""
    body = f'<path d="{d}" fill="url(#g)"{edge}/>'
    body += '<rect x="20" y="8" width="360" height="4" rx="2" fill="#fff" opacity="0.35"/>'
    if holes:
        for x in (70, 150, 230, 300):
            body += f'<ellipse cx="{x}" cy="14" rx="9" ry="4" fill="{holes}"/>'
    save("burger", key, h, 12, body, defs, ar, en, "cheese")


cheese("cheese_cheddar", "شيدر", "Cheddar", "#FFC23D", "#F39A12")
cheese("cheese_swiss", "سويسري", "Swiss", "#FBEBA8", "#EBCF6E", holes="#D8B955")
cheese("cheese_mozzarella", "موزاريلا", "Mozzarella", "#FFFBF0", "#EFE6D0")

# halloumi: grilled slabs
h = 40
defs = lg("g", [(0, "#FBF6EA"), (1, "#E6DCC4")])
body = ""
for i, x in enumerate((22, 142, 262)):
    body += f'<rect x="{x}" y="6" width="116" height="28" rx="7" fill="url(#g)"/>'
    for gx in range(x + 14, x + 110, 22):
        body += f'<path d="M{gx},8 L{gx+10},32" stroke="#8A5A2B" stroke-width="5" stroke-linecap="round" opacity="0.8"/>'
save("burger", "cheese_halloumi", h, 28, body, defs, "حلوم مشوي", "Grilled halloumi", "cheese")


# ---------------------------------------------------------------- veg
# lettuce
h = 50
defs = lg("g", [(0, "#A6DE5C"), (1, "#4C9A2A")])
top = wavy(12, 388, 14, 7, 14, 1.5)
bot = wavy(388, 12, 36, 6, 11, 1.5, phase=1.3)
body = f'<polygon points="{poly(top + bot)}" fill="url(#g)"/>'
for x in range(40, 380, 46):
    body += f'<path d="M{x},34 Q{x+8},22 {x+20},14" stroke="#D9F3A8" stroke-width="2.5" fill="none" opacity="0.8"/>'
save("burger", "lettuce", h, 22, body, defs, "خس", "Lettuce", "veg")

# tomato
h = 36
defs = lg("g", [(0, "#F0524A"), (1, "#B71C1C")])
body = ""
for x, w in ((24, 186), (190, 186)):
    body += f'<rect x="{x}" y="6" width="{w}" height="24" rx="12" fill="url(#g)"/>'
    body += f'<rect x="{x+14}" y="12" width="{w-28}" height="11" rx="5.5" fill="#FF8A73"/>'
    for sx in range(x + 30, x + w - 20, 26):
        body += f'<ellipse cx="{sx}" cy="17.5" rx="4" ry="2.5" fill="#FFE08A"/>'
save("burger", "tomato", h, 22, body, defs, "بندورة", "Tomato", "veg")

# onion rings (raw)
h = 24
body = ""
for cx in (90, 200, 310):
    body += f'<ellipse cx="{cx}" cy="12" rx="78" ry="8" fill="none" stroke="#8E4A8C" stroke-width="5"/>'
    body += f'<ellipse cx="{cx}" cy="12" rx="70" ry="5" fill="none" stroke="#F3E6F2" stroke-width="3"/>'
save("burger", "onion", h, 10, body, "", "بصل", "Onion", "veg")

# pickles
h = 22
body = ""
for cx in (68, 156, 244, 332):
    body += f'<ellipse cx="{cx}" cy="11" rx="46" ry="8" fill="#5E8E25"/>'
    body += f'<ellipse cx="{cx}" cy="11" rx="38" ry="5" fill="#B9D86E"/>'
    for k in (-18, 0, 18):
        body += f'<circle cx="{cx+k}" cy="11" r="1.8" fill="#6E9A2E"/>'
save("burger", "pickles", h, 10, body, "", "مخلل", "Pickles", "veg")

# jalapeno
h = 22
body = ""
for cx in (60, 140, 220, 300, 360):
    body += f'<ellipse cx="{cx}" cy="11" rx="34" ry="8" fill="#2F8A2A"/>'
    body += f'<ellipse cx="{cx}" cy="11" rx="26" ry="5" fill="#9ED36B"/>'
    body += f'<circle cx="{cx-6}" cy="11" r="2" fill="#F6F0C8"/><circle cx="{cx+6}" cy="11" r="2" fill="#F6F0C8"/>'
save("burger", "jalapeno", h, 10, body, "", "هالبينو", "Jalapeño", "veg")

# mushrooms (slice cross-section)
h = 34
body = ""
for cx in (80, 200, 320):
    body += (
        f'<path d="M{cx-62},18 Q{cx-60},4 {cx},4 Q{cx+60},4 {cx+62},18 Q{cx+40},22 {cx+18},22 '
        f'L{cx+16},30 Q{cx},33 {cx-16},30 L{cx-18},22 Q{cx-40},22 {cx-62},18Z" fill="#E7D2B3" stroke="#9C7048" stroke-width="3"/>'
    )
save("burger", "mushroom", h, 18, body, "", "فطر", "Mushroom", "veg")

# avocado
h = 26
body = ""
for cx in (70, 160, 250, 336):
    body += f'<ellipse cx="{cx}" cy="13" rx="50" ry="10" fill="#3E5E1A"/>'
    body += f'<ellipse cx="{cx}" cy="12" rx="45" ry="7.5" fill="#B6D45A"/>'
    body += f'<ellipse cx="{cx}" cy="11" rx="30" ry="4" fill="#E2EE9A"/>'
save("burger", "avocado", h, 12, body, "", "أفوكادو", "Avocado", "extra")

# ---------------------------------------------------------------- extras
# bacon
h = 34
body = ""
for k, y in enumerate((10, 22)):
    pts = wavy(16, 384, y, 4, 6, 0, phase=k)
    d = "M" + " L".join(f"{x:.1f},{yy:.1f}" for x, yy in pts)
    body += f'<path d="{d}" stroke="#9E2F1E" stroke-width="12" fill="none" stroke-linecap="round"/>'
    body += f'<path d="{d}" stroke="#F1BE97" stroke-width="3.5" fill="none" stroke-linecap="round" opacity="0.9"/>'
save("burger", "beef_bacon", h, 18, body, "", "بيكون بقري", "Beef bacon", "extra")

# fried egg
h = 44
pts = wavy(14, 386, 22, 4, 5, 2)
body = (
    '<path d="M14,30 Q8,14 40,14 Q120,6 200,10 Q300,6 362,14 Q394,16 386,30 Q380,38 340,36 '
    'Q200,42 60,36 Q18,38 14,30Z" fill="#FFFDF6" stroke="#EADFC6" stroke-width="2"/>'
    '<path d="M150,16 Q152,-2 200,-2 Q248,-2 250,16 Z" fill="#FFB300" transform="translate(0,6)"/>'
    '<ellipse cx="185" cy="10" rx="12" ry="4" fill="#fff" opacity="0.5"/>'
)
save("burger", "egg", h, 24, body, "", "بيضة مقلية", "Fried egg", "extra")

# fried onion rings
h = 44
body = ""
for cx in (90, 200, 310):
    body += f'<ellipse cx="{cx}" cy="22" rx="56" ry="14" fill="none" stroke="#B8701F" stroke-width="14"/>'
    body += f'<ellipse cx="{cx}" cy="22" rx="56" ry="14" fill="none" stroke="#EDB24E" stroke-width="8" stroke-dasharray="6 5"/>'
save("burger", "onion_rings_fried", h, 28, body, "", "حلقات بصل مقلية", "Fried onion rings", "extra")


# ---------------------------------------------------------------- sauces
def sauce(key, ar, en, col, hi):
    h = 30
    d = "M20,6 L380,6 Q386,6 384,12 "
    for x in range(350, 30, -40):
        depth = random.choice((18, 23, 28))
        d += f"L{x+10},12 Q{x+9},{depth} {x},{depth} Q{x-9},{depth} {x-10},12 "
    d += "L16,12 Q14,6 20,6Z"
    stroke = ' stroke="#E2D3B0" stroke-width="1.5"' if col.upper().startswith(("#FFF", "#FAF")) else ""
    body = f'<path d="{d}" fill="{col}"{stroke}/><rect x="40" y="7" width="300" height="2.5" rx="1.2" fill="{hi}" opacity="0.6"/>'
    save("burger", key, h, 6, body, "", ar, en, "sauce")


sauce("sauce_ketchup", "كاتشب", "Ketchup", "#C62828", "#FF8A80")
sauce("sauce_mayo", "مايونيز", "Mayonnaise", "#FFF4CF", "#FFFFFF")
sauce("sauce_garlic", "صوص الثوم", "Garlic sauce", "#FAFAF0", "#FFFFFF")
sauce("sauce_bbq", "باربكيو", "BBQ", "#6D2C12", "#B5653B")
sauce("sauce_spicy", "سبايسي", "Spicy", "#E8541C", "#FFAB7A")
sauce("sauce_mustard", "خردل", "Mustard", "#F2BE0B", "#FFE580")
sauce("sauce_house", "صوص المطعم", "House sauce", "#F09B55", "#FFD2A8")

# board (stage base, not an ingredient)
h = 40
defs = lg("g", [(0, "#C8925A"), (1, "#8C5A2E")])
body = '<rect x="0" y="6" width="400" height="30" rx="10" fill="url(#g)"/>'
for y in (14, 22, 29):
    body += f'<path d="M14,{y} Q200,{y-3} 386,{y}" stroke="#7A4A22" stroke-width="1.5" fill="none" opacity="0.5"/>'
save("burger", "board", h, 0, body, defs, "لوح التقديم", "Serving board", "stage")


# ---------------------------------------------------------------- drinks
# Glass: viewBox 300x420. Liquids are drawn by the app inside `interior`
# (bottom-up, height proportional to ml/capacity), clipped to the polygon.
GW, GH = 300, 420
interior = [[46, 46], [254, 46], [232, 392], [68, 392]]


def dsave(key, body, defs="", ar="", en="", category="", extra=None, w=GW, h=GH):
    path = f"drink/{key}.svg"
    with open(f"{OUT}/{path}", "w") as f:
        f.write(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f"<defs>{defs}</defs>{body}</svg>"
        )
    e = {"file": path, "name": {"ar": ar, "en": en}, "category": category}
    if extra:
        e.update(extra)
    manifest["drink"][key] = e


ip = poly([tuple(p) for p in interior])
dsave(
    "glass_back",
    f'<polygon points="{ip}" fill="#EAF4F8" opacity="0.55"/>',
    ar="كاسة (خلف)", en="Glass (back)", category="vessel",
    extra={"vessel": "glass_tall", "capacity_ml": 400, "interior": interior, "size": [GW, GH]},
)
dsave(
    "glass_front",
    '<path d="M40,40 L260,40 L236,398 Q236,404 228,404 L72,404 Q64,404 64,398 Z" fill="none" '
    'stroke="#B9D3DE" stroke-width="5" stroke-linejoin="round"/>'
    '<path d="M70,60 L86,380" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.45"/>'
    '<path d="M96,60 L104,200" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.35"/>'
    '<ellipse cx="150" cy="40" rx="110" ry="7" fill="none" stroke="#CFE3EA" stroke-width="4"/>',
    ar="كاسة (أمام)", en="Glass (front)", category="vessel",
    extra={"vessel": "glass_tall", "size": [GW, GH]},
)

liquids = {
    "espresso": ("إسبريسو", "Espresso", "#3B1F12", "shot", 30),
    "milk": ("حليب", "Milk", "#F4EDE1", "base", 50),
    "milk_foam": ("رغوة حليب", "Milk foam", "#FFF9EF", "base", 50),
    "water": ("ماء", "Water", "#DDEFF7", "base", 50),
    "syrup_caramel": ("سيروب كراميل", "Caramel syrup", "#C47A2C", "syrup", 15),
    "syrup_vanilla": ("سيروب فانيلا", "Vanilla syrup", "#F1DFAE", "syrup", 15),
    "chocolate_sauce": ("صوص شوكولاتة", "Chocolate sauce", "#5A2E1A", "syrup", 15),
    "lemon_mint": ("ليمون ونعنع", "Lemon & mint", "#C9E07A", "base", 50),
    "orange_juice": ("عصير برتقال", "Orange juice", "#FFA726", "base", 50),
    "strawberry_puree": ("بيوريه فراولة", "Strawberry purée", "#E53950", "syrup", 20),
}
for k, (ar, en, col, cat, step) in liquids.items():
    # swatch file so the picker has an icon; the glass fill uses `color`
    dsave(
        k,
        f'<circle cx="60" cy="60" r="52" fill="{col}" stroke="#00000022" stroke-width="3"/>'
        '<ellipse cx="42" cy="40" rx="16" ry="9" fill="#fff" opacity="0.35"/>',
        ar=ar, en=en, category="liquid",
        extra={"color": col, "kind": cat, "step_ml": step}, w=120, h=120,
    )

# ice cubes overlay (drawn inside the glass, above liquids)
body = ""
for x, y, r in ((80, 120, -12), (150, 110, 8), (190, 170, -6), (100, 210, 14), (160, 260, -10), (120, 320, 6)):
    body += (
        f'<rect x="{x}" y="{y}" width="56" height="52" rx="10" fill="#FFFFFF" fill-opacity="0.45" '
        f'stroke="#FFFFFF" stroke-opacity="0.9" stroke-width="3" transform="rotate({r} {x+28} {y+26})"/>'
    )
dsave("ice", body, ar="ثلج", en="Ice", category="solid", extra={"size": [GW, GH], "overlay": True})

# whipped cream (sits on top rim)
body = (
    '<path d="M48,60 Q40,30 80,30 Q86,4 120,14 Q140,-12 170,10 Q200,0 214,24 Q258,24 252,60 Z" '
    'fill="#FFFDF8" stroke="#EDE3D2" stroke-width="3"/>'
    '<path d="M90,40 Q120,30 150,40 M160,30 Q190,22 220,40" stroke="#EDE3D2" stroke-width="3" fill="none"/>'
)
dsave("whipped_cream", body, ar="كريمة مخفوقة", en="Whipped cream", category="topping",
      extra={"size": [GW, 70], "anchor": "rim"}, w=GW, h=70)

# caramel drizzle
body = '<path d="M60,40 Q90,10 120,40 T180,40 T240,40" stroke="#B5651D" stroke-width="7" fill="none" stroke-linecap="round"/>'
body += '<path d="M80,30 Q130,60 170,28 Q200,50 230,30" stroke="#C47A2C" stroke-width="5" fill="none" stroke-linecap="round"/>'
dsave("caramel_drizzle", body, ar="رشّة كراميل", en="Caramel drizzle", category="topping",
      extra={"size": [GW, 70], "anchor": "rim"}, w=GW, h=70)

# mint leaves
body = ""
for x, r in ((110, -30), (150, 10), (190, 40)):
    body += (
        f'<path d="M{x},50 Q{x-24},20 {x},4 Q{x+24},20 {x},50Z" fill="#3FA34D" transform="rotate({r} {x} 50)"/>'
        f'<path d="M{x},48 L{x},10" stroke="#B6E3A8" stroke-width="2" transform="rotate({r} {x} 50)"/>'
    )
dsave("mint_leaves", body, ar="ورق نعنع", en="Mint leaves", category="topping",
      extra={"size": [GW, 70], "anchor": "rim"}, w=GW, h=70)

# lemon slice on rim
body = (
    '<circle cx="230" cy="40" r="32" fill="#F7D435"/><circle cx="230" cy="40" r="26" fill="#FFF3A6"/>'
    + "".join(
        f'<path d="M230,40 L{230+24*math.cos(a):.1f},{40+24*math.sin(a):.1f}" stroke="#F7D435" stroke-width="2.5"/>'
        for a in [i * math.pi / 4 for i in range(8)]
    )
)
dsave("lemon_slice", body, ar="شريحة ليمون", en="Lemon slice", category="topping",
      extra={"size": [GW, 80], "anchor": "rim"}, w=GW, h=80)

# cinnamon dust
body = "".join(
    f'<circle cx="{random.uniform(70,230):.1f}" cy="{random.uniform(20,50):.1f}" r="{random.uniform(1.2,2.6):.1f}" fill="#8B4A1E"/>'
    for _ in range(60)
)
dsave("cinnamon", body, ar="قرفة", en="Cinnamon", category="topping",
      extra={"size": [GW, 70], "anchor": "rim"}, w=GW, h=70)

# ================================================================ MORE BURGER ITEMS
bun_top("bun_potato_top", "خبز بطاطا (فوق)", "Potato bun (top)", "#F7CF7A", "#D99A3E", "#FBE7C0", gloss=0.3)
bun_bottom("bun_potato_bottom", "خبز بطاطا (تحت)", "Potato bun (bottom)", "#EDB862", "#C98A35", "#FBE7C0")
bun_top("bun_wholewheat_top", "خبز أسمر (فوق)", "Whole-wheat (top)", "#B8834F", "#7A5230", "#E8CFA8", seeds="#E9D7B5", gloss=0.15)
bun_bottom("bun_wholewheat_bottom", "خبز أسمر (تحت)", "Whole-wheat (bottom)", "#A8764A", "#6E4A2A", "#E8CFA8")
patty("patty_kofta", "كفتة", "Kofta patty", "#8A4A2C", "#4E2615", "#5E8E3A", "#2A120A")
patty("patty_lamb", "لحمة خاروف", "Lamb patty", "#86452F", "#46200F", "#B0704A", "#2A120A")
patty("patty_fish", "سمك مقلي", "Fried fish", "#F0C060", "#C08530", "#FBE39A", "#9A6420")
cheese("cheese_american", "جبنة أمريكية", "American cheese", "#FFD56B", "#F2B532")
cheese("cheese_pepper_jack", "بيبر جاك", "Pepper jack", "#FFF1C6", "#EAD38C")

# shawarma chicken strips
h = 36
body = ""
for i in range(9):
    x = 22 + i * 40
    body += (f'<path d="M{x},26 Q{x+6},6 {x+26},10 Q{x+44},14 {x+40},28 Q{x+20},34 {x},26Z" '
             f'fill="#D9913F" stroke="#9C5A1E" stroke-width="2.5"/>'
             f'<path d="M{x+8},20 Q{x+20},14 {x+34},18" stroke="#F3C27A" stroke-width="3" fill="none"/>')
save("burger", "chicken_shawarma", h, 22, body, "", "شاورما دجاج", "Chicken shawarma", "protein")

# caramelized onions
h = 30
body = ""
for i in range(26):
    x = 20 + i * 14
    y = 12 + random.uniform(-3, 3)
    body += f'<path d="M{x},{y} q8,-8 16,0 q8,8 16,0" stroke="#A8642A" stroke-width="5" fill="none" stroke-linecap="round"/>'
    body += f'<path d="M{x+2},{y-1} q7,-6 14,0" stroke="#D9964E" stroke-width="2" fill="none" stroke-linecap="round"/>'
save("burger", "onion_caramelized", h, 12, body, "", "بصل مكرمل", "Caramelized onion", "veg")

# crispy fried onions
h = 28
body = "".join(
    f'<path d="M{random.uniform(18,370):.0f},{random.uniform(6,20):.0f} q{random.uniform(4,10):.0f},{random.uniform(-6,6):.0f} {random.uniform(10,20):.0f},0" '
    f'stroke="{random.choice(["#C98632","#E0A24A","#A8642A"])}" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
    for _ in range(90))
save("burger", "onion_crispy", h, 12, body, "", "بصل مقرمش", "Crispy onions", "veg")

# rocca / arugula
h = 34
body = ""
for i in range(16):
    x = 18 + i * 23
    r = random.uniform(-25, 25)
    body += (f'<path d="M{x},24 q6,-16 14,-10 q-2,-10 8,-8 q4,-8 10,2 q6,10 -6,16 Z" fill="{random.choice(["#4E8F2E","#5FA33A","#3E7A24"])}" '
             f'transform="rotate({r:.0f} {x+14} 20)"/>')
save("burger", "rocca", h, 14, body, "", "جرجير", "Rocca", "veg")

# coleslaw
h = 32
body = '<path d="M18,22 Q30,6 80,10 Q200,2 320,10 Q376,8 384,22 Q380,30 340,28 L60,28 Q20,30 18,22Z" fill="#F7F3E3" stroke="#E5DCC0" stroke-width="1.5"/>'
for _ in range(70):
    x, y = random.uniform(30, 370), random.uniform(10, 24)
    c = random.choice(["#8BC34A", "#B388D9", "#FF9F43", "#E9F5C9"])
    body += f'<path d="M{x:.0f},{y:.0f} l{random.uniform(-7,7):.0f},{random.uniform(-2,2):.0f}" stroke="{c}" stroke-width="2.2" stroke-linecap="round"/>'
save("burger", "coleslaw", h, 18, body, "", "كول سلو", "Coleslaw", "veg")

# grilled pineapple
h = 30
body = ""
for cx in (90, 200, 310):
    body += f'<rect x="{cx-52}" y="6" width="104" height="18" rx="9" fill="#F9D24A" stroke="#C99A1A" stroke-width="2.5"/>'
    for gx in range(cx - 36, cx + 40, 18):
        body += f'<path d="M{gx},8 L{gx+8},22" stroke="#9A6420" stroke-width="3.5" stroke-linecap="round"/>'
save("burger", "pineapple", h, 18, body, "", "أناناس مشوي", "Grilled pineapple", "extra")

# hash brown
h = 40
d = lumpy_slab(8, 32, 1.6, 1.2)
body = f'<path d="{d}" fill="#E5A947"/>'
for _ in range(60):
    x, y = random.uniform(30, 370), random.uniform(12, 30)
    body += f'<path d="M{x:.0f},{y:.0f} l{random.uniform(6,14):.0f},{random.uniform(-2,2):.0f}" stroke="#F6D27A" stroke-width="2" stroke-linecap="round"/>'
save("burger", "hash_brown", h, 24, body, "", "هاش براون", "Hash brown", "extra")

# beetroot slices
h = 22
body = ""
for cx in (68, 156, 244, 332):
    body += f'<ellipse cx="{cx}" cy="11" rx="46" ry="8" fill="#8E1E4A"/><ellipse cx="{cx}" cy="11" rx="34" ry="4.5" fill="none" stroke="#C2457A" stroke-width="2"/>'
save("burger", "beetroot", h, 10, body, "", "شمندر", "Beetroot", "veg")

# turkey slices (folded)
h = 30
body = ""
for cx in (90, 200, 310):
    body += f'<path d="M{cx-58},22 Q{cx-40},4 {cx},8 Q{cx+40},4 {cx+58},22 Q{cx},30 {cx-58},22Z" fill="#E8B9A3" stroke="#C98E74" stroke-width="2"/>'
save("burger", "turkey_slices", h, 16, body, "", "شرائح حبش", "Turkey slices", "protein")

for k, ar, en, col, hi in (
    ("sauce_honey_mustard", "عسل وخردل", "Honey mustard", "#E9B52E", "#FFE08A"),
    ("sauce_tahini", "طحينة", "Tahini", "#E8D3A8", "#FFF3DA"),
    ("sauce_sriracha", "سريراتشا", "Sriracha", "#D9351E", "#FF8A70"),
    ("sauce_ranch", "رانش", "Ranch", "#F6F2E6", "#FFFFFF"),
    ("sauce_truffle", "مايونيز ترافل", "Truffle mayo", "#D9C9A0", "#F3EAD0"),
    ("sauce_buffalo", "بافلو", "Buffalo", "#E2701E", "#FFB27A"),
):
    sauce(k, ar, en, col, hi)

# wrapping paper (end-of-build animation)
h = 260
body = ('<path d="M0,60 L400,60 L380,260 L20,260 Z" fill="#F4E4C8"/>'
        '<path d="M0,60 L200,0 L400,60" fill="#EAD5AE"/>'
        '<path d="M0,60 L400,60" stroke="#D6BC8C" stroke-width="3"/>'
        + "".join(f'<circle cx="{40+i*40}" cy="{120+(i%2)*60}" r="6" fill="#C2410C" opacity="0.25"/>' for i in range(9)))
save("burger", "wrap_paper", h, 0, body, "", "ورق التغليف", "Wrapping paper", "stage")

# ================================================================ MORE DRINKS
# paper cup (hot)
CW, CH = 300, 420
cup_int = [[62, 70], [238, 70], [222, 392], [78, 392]]
dsave("cup_back", f'<polygon points="{poly([tuple(p) for p in cup_int])}" fill="#3A2A22"/>',
      ar="كوب ورق (خلف)", en="Paper cup (back)", category="vessel",
      extra={"vessel": "paper_cup", "capacity_ml": 350, "interior": cup_int, "size": [CW, CH], "opaque": True})
dsave("cup_front",
      '<path d="M56,62 L244,62 L226,404 L74,404 Z" fill="#FFF8EE" stroke="#E4D3B8" stroke-width="3"/>'
      '<rect x="66" y="180" width="168" height="110" fill="#C2410C"/>'
      '<rect x="48" y="44" width="204" height="24" rx="8" fill="#F1E3CC" stroke="#E4D3B8" stroke-width="3"/>'
      '<path d="M80,70 L92,392" stroke="#fff" stroke-width="8" opacity="0.4" stroke-linecap="round"/>',
      ar="كوب ورق (أمام)", en="Paper cup (front)", category="vessel",
      extra={"vessel": "paper_cup", "size": [CW, CH], "_note": "opaque cup: show liquid only on the top surface while filling"})
# mug
mug_int = [[60, 80], [220, 80], [220, 380], [60, 380]]
dsave("mug_back", f'<polygon points="{poly([tuple(p) for p in mug_int])}" fill="#2E1F18"/>',
      ar="مج (خلف)", en="Mug (back)", category="vessel",
      extra={"vessel": "mug", "capacity_ml": 300, "interior": mug_int, "size": [CW, CH], "opaque": True})
dsave("mug_front",
      '<rect x="50" y="70" width="180" height="322" rx="22" fill="#F7F2EA" stroke="#DCCFBE" stroke-width="4"/>'
      '<path d="M230,140 Q292,140 292,220 Q292,300 230,300" stroke="#F7F2EA" stroke-width="26" fill="none"/>'
      '<path d="M230,140 Q292,140 292,220 Q292,300 230,300" stroke="#DCCFBE" stroke-width="4" fill="none"/>'
      '<rect x="70" y="90" width="16" height="280" rx="8" fill="#fff" opacity="0.6"/>',
      ar="مج (أمام)", en="Mug (front)", category="vessel", extra={"vessel": "mug", "size": [CW, CH]})

more_liquids = {
    "hot_chocolate": ("هوت شوكليت", "Hot chocolate", "#6B3A22", "base", 50),
    "matcha": ("ماتشا", "Matcha", "#8DB255", "base", 30),
    "mango": ("مانجا", "Mango", "#FFB52E", "base", 50),
    "cola": ("كولا", "Cola", "#3A1A0E", "base", 50),
    "sparkling_water": ("ماء فوّار", "Sparkling water", "#E6F4FA", "base", 50),
    "karak_tea": ("شاي كرك", "Karak tea", "#C8955E", "base", 50),
    "black_tea": ("شاي", "Black tea", "#8A3B12", "base", 50),
    "cold_brew": ("كولد برو", "Cold brew", "#4A2614", "base", 50),
    "syrup_hazelnut": ("سيروب بندق", "Hazelnut syrup", "#A9713A", "syrup", 15),
    "blue_curacao_syrup": ("سيروب بلو", "Blue syrup", "#1E9BD7", "syrup", 15),
    "passion_fruit": ("باشن فروت", "Passion fruit", "#F2A81D", "syrup", 20),
}
for k, (ar, en, col, cat, step) in more_liquids.items():
    dsave(k, f'<circle cx="60" cy="60" r="52" fill="{col}" stroke="#00000022" stroke-width="3"/>'
             '<ellipse cx="42" cy="40" rx="16" ry="9" fill="#fff" opacity="0.35"/>',
          ar=ar, en=en, category="liquid", extra={"color": col, "kind": cat, "step_ml": step}, w=120, h=120)

def topping(key, ar, en, body, h=70):
    dsave(key, body, ar=ar, en=en, category="topping", extra={"size": [GW, h], "anchor": "rim"}, w=GW, h=h)

topping("marshmallows", "مارشميلو", "Marshmallows", "".join(
    f'<rect x="{x}" y="{y}" width="30" height="24" rx="8" fill="{c}" stroke="#E8D9D0" stroke-width="2"/>'
    for x, y, c in ((80, 34, "#FFFFFF"), (112, 26, "#FFE3EC"), (146, 34, "#FFFFFF"), (178, 24, "#FFE3EC"), (200, 38, "#FFFFFF"))))
topping("choc_chips", "رقائق شوكولاتة", "Chocolate chips", "".join(
    f'<path d="M{x},{y} l6,-10 l6,10 Z" fill="#4A2412"/>' for x, y in
    [(random.uniform(70, 220), random.uniform(30, 52)) for _ in range(22)]))
topping("cocoa_powder", "كاكاو", "Cocoa powder", "".join(
    f'<circle cx="{random.uniform(70,230):.0f}" cy="{random.uniform(26,50):.0f}" r="{random.uniform(1,2.4):.1f}" fill="#5A2E1A"/>' for _ in range(90)))
topping("sprinkles", "سبرينكلز", "Sprinkles", "".join(
    f'<rect x="{random.uniform(70,225):.0f}" y="{random.uniform(26,50):.0f}" width="9" height="3" rx="1.5" fill="{random.choice(["#FF5E7E","#FFD23F","#3BCEAC","#4D96FF","#FFFFFF"])}" transform="rotate({random.uniform(0,180):.0f} 150 40)"/>' for _ in range(40)))
topping("orange_slice", "شريحة برتقال", "Orange slice",
        '<circle cx="230" cy="40" r="32" fill="#FB8C00"/><circle cx="230" cy="40" r="26" fill="#FFCC80"/>' +
        "".join(f'<path d="M230,40 L{230+24*math.cos(a):.1f},{40+24*math.sin(a):.1f}" stroke="#FB8C00" stroke-width="2.5"/>' for a in [i*math.pi/4 for i in range(8)]), h=80)
topping("strawberry", "فراولة", "Strawberry",
        '<path d="M214,20 Q246,16 248,40 Q244,70 230,74 Q214,68 210,42 Q210,22 214,20Z" fill="#E53950"/>'
        '<path d="M214,22 L222,10 L230,20 L238,10 L246,22 Z" fill="#3FA34D"/>' +
        "".join(f'<circle cx="{x}" cy="{y}" r="1.6" fill="#FFE08A"/>' for x, y in ((220,34),(232,30),(240,40),(224,48),(236,54),(228,62))), h=80)
topping("latte_art_heart", "رسمة قلب", "Latte art heart",
        '<ellipse cx="150" cy="40" rx="100" ry="12" fill="#C8955E"/>'
        '<path d="M150,50 Q120,36 132,30 Q142,26 150,34 Q158,26 168,30 Q180,36 150,50Z" fill="#FFF8EE"/>')
topping("foam_cap", "رغوة", "Foam cap",
        '<path d="M50,52 Q60,26 100,34 Q150,18 200,32 Q244,26 252,52 Z" fill="#FFF9EF" stroke="#EADFC8" stroke-width="3"/>')

# steam (for hot drinks; animate in app)
dsave("steam", "".join(
    f'<path d="M{x},120 q-14,-24 0,-48 q14,-24 0,-48" stroke="#FFFFFF" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.7"/>'
    for x in (110, 150, 190)), ar="بخار", en="Steam", category="effect", extra={"size": [GW, 130], "anchor": "rim"}, w=GW, h=130)
# bubbles (sparkling; animate in app)
dsave("bubbles", "".join(
    f'<circle cx="{random.uniform(80,220):.0f}" cy="{random.uniform(60,380):.0f}" r="{random.uniform(2,6):.1f}" fill="none" stroke="#FFFFFF" stroke-width="2" opacity="0.85"/>'
    for _ in range(40)), ar="فقاعات", en="Bubbles", category="effect", extra={"size": [GW, GH], "overlay": True})

# Resting point ("base", y in the layer's own SVG where it sits) and
# thickness ("stack_height", how far it raises the next layer). Drips and
# frills hang below the base and overlap the layer underneath.
BASE = {
 "board": (34, 26), "bun_sesame_bottom": (70, 60), "bun_brioche_bottom": (70, 60), "bun_black_bottom": (70, 60),
 "bun_sesame_top": (148, 140), "bun_brioche_top": (148, 140), "bun_black_top": (148, 140),
 "patty_beef": (58, 46), "patty_chicken_crispy": (58, 46), "patty_veggie": (58, 46),
 "cheese_cheddar": (20, 12), "cheese_swiss": (20, 12), "cheese_mozzarella": (20, 12), "cheese_halloumi": (34, 26),
 "lettuce": (34, 18), "tomato": (30, 22), "onion": (19, 9), "pickles": (18, 9), "jalapeno": (18, 9),
 "mushroom": (31, 24), "avocado": (22, 13), "beef_bacon": (30, 20),
 "bun_potato_top": (148, 140), "bun_potato_bottom": (70, 60), "bun_wholewheat_top": (148, 140), "bun_wholewheat_bottom": (70, 60),
 "patty_kofta": (58, 46), "patty_lamb": (58, 46), "patty_fish": (58, 46), "cheese_american": (20, 12), "cheese_pepper_jack": (20, 12),
 "chicken_shawarma": (32, 22), "onion_caramelized": (22, 12), "onion_crispy": (22, 12), "rocca": (28, 14), "coleslaw": (28, 18),
 "pineapple": (24, 18), "hash_brown": (32, 24), "beetroot": (18, 9), "turkey_slices": (26, 16), "wrap_paper": (260, 0), "egg": (37, 24), "onion_rings_fried": (36, 26),
}
for k, e in manifest["burger"].items():
    if k.startswith("sauce_"):
        e["base"], e["stack_height"] = 12, 5
    else:
        e["base"], e["stack_height"] = BASE[k]

with open(f"{OUT}/manifest.json", "w") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)
print("burger:", len(manifest["burger"]), "drink:", len(manifest["drink"]))
