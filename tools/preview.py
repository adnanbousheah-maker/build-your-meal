"""Compose preview SVGs from a pack: a stacked burger, a filled drink, and a contact sheet."""
import json
import re
import sys

PACK = sys.argv[1]
OUT = sys.argv[2]
m = json.load(open(f"{PACK}/manifest.json"))


def inner(path):
    s = open(f"{PACK}/{path}").read()
    defs = re.search(r"<defs>(.*?)</defs>", s, re.S).group(1)
    body = re.sub(r"^.*?</defs>", "", s, flags=re.S).replace("</svg>", "")
    return defs, body


def uniq(defs, body, tag):
    # make gradient ids unique when composing
    for gid in re.findall(r'id="([^"]+)"', defs):
        defs = defs.replace(f'id="{gid}"', f'id="{gid}_{tag}"')
        body = body.replace(f"url(#{gid})", f"url(#{gid}_{tag})")
    return defs, body


def burger(stack, name):
    """stack: bottom -> top layer keys. Each layer's top edge sits at the
    running height; stack_height says how much it raises the next layer."""
    W = m["canvas_width"]
    layers, y, alld = [], 0, ""
    for i, k in enumerate(stack):
        e = m["burger"][k]
        layers.append((k, e, y))
        y += e["stack_height"]
    total = y + 170
    out = ""
    for i, (k, e, yb) in enumerate(layers):
        d, b = uniq(*inner(e["file"]), f"{i}")
        alld += d
        top = total - 10 - yb - e["base"]
        out += f'<g transform="translate(0,{top})">{b}</g>'
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {total}" width="{W}" height="{total}">'
           f'<rect width="100%" height="100%" fill="#FFF8EE"/><defs>{alld}</defs>{out}</svg>')
    open(f"{OUT}/{name}.svg", "w").write(svg)


def drink(fills, overlays, toppings, name):
    back = m["drink"]["glass_back"]
    cap, (x0, y0), (x1, _), (x2, yb), (x3, _) = back["capacity_ml"], *back["interior"]
    W, H = back["size"]
    d1, b_back = inner(back["file"])
    pts = " ".join(f"{x},{y}" for x, y in back["interior"])
    bands, level = "", yb
    for k, ml in fills:
        hpx = (yb - y0) * ml / cap
        bands += f'<rect x="0" y="{level-hpx:.1f}" width="{W}" height="{hpx:.1f}" fill="{m["drink"][k]["color"]}"/>'
        level -= hpx
    ov = "".join(inner(m["drink"][k]["file"])[1] for k in overlays)
    tp = ""
    for k in toppings:
        e = m["drink"][k]
        tp += f'<g transform="translate(0,{y0 - e["size"][1] + 22})">{inner(e["file"])[1]}</g>'
    _, front = inner(m["drink"]["glass_front"]["file"])
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -60 {W} {H+60}" width="{W}" height="{H+60}">'
           f'<rect x="0" y="-60" width="100%" height="100%" fill="#FFF8EE"/>'
           f'<defs><clipPath id="in"><polygon points="{pts}"/></clipPath></defs>'
           f'{b_back}<g clip-path="url(#in)">{bands}{ov}</g>{front}{tp}</svg>')
    open(f"{OUT}/{name}.svg", "w").write(svg)


def sheet(name):
    keys = [k for k in m["burger"]]
    cols, cw, ch = 4, 420, 200
    rows = (len(keys) + cols - 1) // cols
    out, alld = "", ""
    for i, k in enumerate(keys):
        e = m["burger"][k]
        d, b = uniq(*inner(e["file"]), f"s{i}")
        alld += d
        x, y = (i % cols) * cw + 10, (i // cols) * ch + 10
        out += (f'<g transform="translate({x},{y + (150 - e["height"]) / 2})">{b}</g>'
                f'<text x="{x+200}" y="{y+180}" font-family="Noto Sans, DejaVu Sans" font-size="18" '
                f'text-anchor="middle" fill="#333">{e["name"]["en"]} · {k}</text>')
    Wt, Ht = cols * cw, rows * ch
    open(f"{OUT}/{name}.svg", "w").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {Wt} {Ht}" width="{Wt}" height="{Ht}">'
        f'<rect width="100%" height="100%" fill="#FFF8EE"/><defs>{alld}</defs>{out}</svg>')


burger(["board", "bun_sesame_bottom", "sauce_garlic", "lettuce", "patty_beef", "cheese_cheddar",
        "tomato", "onion", "pickles", "sauce_ketchup", "bun_sesame_top"], "preview_classic")
burger(["board", "bun_brioche_bottom", "sauce_house", "patty_beef", "cheese_cheddar", "patty_beef",
        "cheese_swiss", "beef_bacon", "onion_rings_fried", "egg", "bun_brioche_top"], "preview_monster")
burger(["board", "bun_black_bottom", "sauce_spicy", "lettuce", "patty_chicken_crispy", "cheese_halloumi",
        "jalapeno", "avocado", "mushroom", "bun_black_top"], "preview_black")
drink([("syrup_caramel", 20), ("milk", 220), ("espresso", 60)], ["ice"], ["caramel_drizzle"], "preview_iced_caramel_latte")
drink([("lemon_mint", 300)], ["ice"], ["mint_leaves", "lemon_slice"], "preview_limonana")
sheet("contact_sheet")
print("ok")
