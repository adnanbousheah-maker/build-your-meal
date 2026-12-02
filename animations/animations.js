/* Build-Your-Meal animation helpers. Framework-agnostic (vanilla DOM), so the
   React app can wrap them or port them 1:1. Requires animations.css.

   BYO.registerPack(manifest, svgs)   svgs = { key: "<svg…>" }
   new BYO.Stack(el, { width })       burger stage
   new BYO.Glass(el, vesselKey)       drink stage ("glass" | "cup" | "mug")
   BYO.fx.*                           one-shot effects                        */
(function (global) {
  const BYO = { pack: null, svgs: {} };
  const reduce = () => global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dir = (el) => (getComputedStyle(el).direction === "rtl" ? -1 : 1);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce() ? 0 : ms));

  BYO.registerPack = (manifest, svgs) => { BYO.pack = manifest; BYO.svgs = svgs; };

  function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function once(el, cls) {
    return new Promise((res) => {
      const done = () => { el.removeEventListener("animationend", done); res(); };
      el.addEventListener("animationend", done); restart(el, cls);
      if (reduce()) setTimeout(res, 5);
    });
  }

  /* ------------------------------------------------------------- Stack */
  class Stack {
    constructor(el, opts = {}) {
      this.el = el; this.layers = [];
      this.width = opts.width || el.clientWidth || 320;
      this.scale = this.width / ((BYO.pack && BYO.pack.canvas_width) || 400);
      el.style.position = "relative";
      this.inner = document.createElement("div");
      this.inner.style.cssText = "position:absolute;left:0;right:0;bottom:0;top:0";
      el.appendChild(this.inner);
    }
    get level() { return this.layers.reduce((s, l) => s + l.meta.stack_height, 0); }
    _make(key) {
      const meta = BYO.pack.burger[key];
      if (!meta) throw new Error("unknown layer " + key);
      const node = document.createElement("div");
      node.className = "byo-layer"; node.dataset.key = key;
      node.style.cssText = `position:absolute;left:50%;width:${this.width}px;margin-left:${-this.width / 2}px;` +
        `height:${meta.height * this.scale}px;pointer-events:auto`;
      node.innerHTML = BYO.svgs[key];
      const svg = node.firstElementChild; svg.setAttribute("width", "100%"); svg.setAttribute("height", "100%");
      return { key, meta, node };
    }
    _place(l, level) {
      // base line of the layer sits on the current level
      l.node.style.bottom = (level - (l.meta.height - l.meta.base)) * this.scale + "px";
    }
    layout() { let lv = 0; this.layers.forEach((l, i) => { this._place(l, lv); l.node.style.zIndex = i + 1; lv += l.meta.stack_height; }); }
    async add(key, anim = "drop") {
      const l = this._make(key); this._place(l, this.level); l.node.style.zIndex = this.layers.length + 1;
      this.layers.push(l); this.inner.appendChild(l.node);
      const cat = l.meta.category;
      if (anim === "none") return l;
      if (cat === "bun_top") { await once(l.node, "byo-slam"); fx.crumbs(this.el, this.width / 2, this.el.clientHeight - this.level * this.scale); }
      else if (cat === "sauce") { await once(l.node, "byo-melt"); }
      else if (cat === "cheese") { await once(l.node, "byo-drop"); }
      else { await once(l.node, "byo-drop"); if (cat === "veg") restart(l.node, "byo-wiggle"); }
      restart(this.inner, "byo-impact");
      return l;
    }
    async remove(index = this.layers.length - 1) {
      const l = this.layers[index]; if (!l) return;
      await once(l.node, "byo-fly-out"); l.node.remove(); this.layers.splice(index, 1); this.layout();
    }
    clear() { this.layers.forEach((l) => l.node.remove()); this.layers = []; }
    async build(keys, gap = 380) { for (const k of keys) { this.add(k); await wait(gap); } }
    ghost(key) {  // training hint: where the next layer goes
      const l = this._make(key); this._place(l, this.level); l.node.classList.add("byo-ghost");
      l.node.style.zIndex = 999; this.inner.appendChild(l.node); return () => l.node.remove();
    }
    heightCm() { return Math.round(this.level / 10); }
  }

  /* ------------------------------------------------------------- Glass */
  const VESSELS = { glass: ["glass_back", "glass_front"], cup: ["cup_back", "cup_front"], mug: ["mug_back", "mug_front"] };
  class Glass {
    constructor(el, vessel = "glass") {
      this.el = el; this.vessel = vessel; [this.backKey, this.frontKey] = VESSELS[vessel];
      const back = BYO.pack.drink[this.backKey];
      this.cap = back.capacity_ml; this.interior = back.interior; [this.W, this.H] = back.size;
      this.top = Math.min(...this.interior.map((p) => p[1])); this.bottom = Math.max(...this.interior.map((p) => p[1]));
      this.ml = 0; this.opaque = !!back.opaque; this.id = "g" + Math.random().toString(36).slice(2, 7);
      const pts = this.interior.map((p) => p.join(",")).join(" ");
      const inner = (k) => BYO.svgs[k].replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
      el.style.position = "relative";
      el.innerHTML =
        `<svg viewBox="0 -90 ${this.W} ${this.H + 90}" width="100%" height="100%" style="overflow:visible">` +
        `<defs><clipPath id="${this.id}"><polygon points="${pts}"/></clipPath></defs>` +
        `<g>${inner(this.backKey)}</g><g clip-path="url(#${this.id})"><g class="liq"></g><g class="ov"></g></g>` +
        `<g class="front">${inner(this.frontKey)}</g><g class="tops"></g><g class="fx"></g></svg>`;
      this.svg = el.firstElementChild; this.liq = this.svg.querySelector(".liq"); this.ov = this.svg.querySelector(".ov");
      this.tops = this.svg.querySelector(".tops"); this.fxg = this.svg.querySelector(".fx");
      this.surface = null;
      if (this.opaque) {  // side view can't see inside a mug/cup: show the drink in the opening
        const xs = this.interior.map((p) => p[0]); const cx = (Math.min(...xs) + Math.max(...xs)) / 2, rx = (Math.max(...xs) - Math.min(...xs)) / 2;
        this.tops.insertAdjacentHTML("afterbegin", `<ellipse class="mouth" cx="${cx}" cy="${this.top - 6}" rx="${rx}" ry="11" fill="transparent"/>`);
        this.mouth = this.tops.querySelector(".mouth");
      }
    }
    _y(ml) { return this.bottom - (this.bottom - this.top) * (ml / this.cap); }
    pour(liquidKey, ml, ms = 1400) {
      const color = BYO.pack.drink[liquidKey].color;
      const from = this.ml, to = Math.min(this.cap, from + ml); this.ml = to;
      const NS = "http://www.w3.org/2000/svg";
      const band = document.createElementNS(NS, "rect");
      band.setAttribute("x", 0); band.setAttribute("width", this.W); band.setAttribute("fill", color);
      this.liq.appendChild(band);
      // stream from above
      const stream = document.createElementNS(NS, "rect");
      stream.setAttribute("x", this.W / 2 - 7); stream.setAttribute("y", -80); stream.setAttribute("width", 14);
      stream.setAttribute("rx", 7); stream.setAttribute("fill", color); stream.setAttribute("height", this._y(from) + 80);
      stream.classList.add("byo-stream"); stream.style.setProperty("--d", ms + "ms"); this.fxg.appendChild(stream);
      // wavy surface
      if (!this.surface) {
        this.surface = document.createElementNS(NS, "path");
        let d = "M-120,0"; for (let x = -120; x <= this.W + 240; x += 30) d += ` q15,-8 30,0`;
        d += ` V30 H-120 Z`; this.surface.setAttribute("d", d); this.surface.classList.add("byo-wave");
        this.ov.appendChild(this.surface);
      }
      this.surface.setAttribute("fill", color);
      if (this.mouth) { this.mouth.style.transition = `fill ${ms}ms`; this.mouth.setAttribute("fill", color); }
      const t0 = performance.now(), dur = reduce() ? 1 : ms;
      return new Promise((res) => {
        const step = (t) => {
          const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
          const yTop = this._y(from + (to - from) * e), yBot = this._y(from);
          band.setAttribute("y", yTop); band.setAttribute("height", Math.max(0, yBot - yTop + 1));
          this.surface.setAttribute("transform", `translate(0 ${yTop - 4})`);
          stream.setAttribute("height", Math.max(0, yTop + 80));
          if (k < 1) requestAnimationFrame(step); else { setTimeout(() => stream.remove(), 300); res(); }
        };
        requestAnimationFrame(step);
      });
    }
    async ice(n = 6) {
      const NS = "http://www.w3.org/2000/svg";
      for (let i = 0; i < n; i++) {
        const g = document.createElementNS(NS, "g");
        const x = rnd(this.W * 0.3, this.W * 0.6), y = rnd(this.top + 60, this.bottom - 60), r = rnd(-20, 20);
        g.innerHTML = `<g class="byo-ice" style="--r:${r}deg;transform-box:fill-box;transform-origin:center"><rect x="${x}" y="${y}" width="54" height="50" rx="10" fill="#fff" fill-opacity=".45" stroke="#fff" stroke-width="3"/></g>`;
        this.ov.appendChild(g); fx.splash(this.el, (x / this.W) * this.el.clientWidth, (this._y(this.ml) / (this.H + 90)) * this.el.clientHeight + 20);
        await wait(140);
      }
    }
    topping(key) {
      const e = BYO.pack.drink[key]; const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("transform", `translate(0 ${this.top - e.size[1] + 22})`);
      g.innerHTML = `<g class="${key === "whipped_cream" || key === "foam_cap" ? "byo-swirl" : "byo-drop"}" style="transform-box:fill-box">${BYO.svgs[key].replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "")}</g>`;
      this.tops.appendChild(g);
    }
    bubbles(on = true, n = 18) {
      this.ov.querySelectorAll(".bub").forEach((b) => b.remove()); if (!on) return;
      for (let i = 0; i < n; i++) {
        const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("cx", rnd(this.W * 0.28, this.W * 0.72)); c.setAttribute("cy", this.bottom - 6); c.setAttribute("r", rnd(2, 5));
        c.setAttribute("fill", "none"); c.setAttribute("stroke", "#fff"); c.setAttribute("stroke-width", 2);
        c.classList.add("bub", "byo-bubble"); c.style.setProperty("--x", rnd(-10, 10) + "px");
        c.style.setProperty("--d", rnd(1.6, 3.2) + "s"); c.style.animationDelay = rnd(0, 2.5) + "s"; this.ov.appendChild(c);
      }
    }
    steam(on = true) {
      this.fxg.querySelectorAll(".stm").forEach((b) => b.remove()); if (!on) return;
      [0.38, 0.5, 0.62].forEach((p, i) => {
        const s = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const x = this.W * p; s.setAttribute("d", `M${x},${this.top - 6} q-14,-22 0,-44 q14,-22 0,-44`);
        s.setAttribute("stroke", "#bdb3a8"); s.setAttribute("stroke-width", 7); s.setAttribute("fill", "none"); s.setAttribute("stroke-linecap", "round");
        s.classList.add("stm", "byo-steam"); s.style.animationDelay = i * 0.6 + "s"; s.style.transformBox = "fill-box"; this.fxg.appendChild(s);
      });
    }
    reset() { this.ml = 0; this.liq.innerHTML = ""; this.ov.innerHTML = ""; this.fxg.innerHTML = ""; this.surface = null;
      [...this.tops.children].forEach((c) => c !== this.mouth && c.remove()); if (this.mouth) this.mouth.setAttribute("fill", "transparent"); }
  }

  /* ------------------------------------------------------------- one-shot effects */
  function particle(host, cls, x, y, vars, style = "") {
    const p = document.createElement("i"); p.className = cls;
    p.style.cssText = `left:${x}px;top:${y}px;${style}`;
    Object.entries(vars).forEach(([k, v]) => p.style.setProperty(k, v));
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.appendChild(p); p.addEventListener("animationend", () => p.remove()); return p;
  }
  const COLORS = ["#C2410C", "#F5B301", "#16A34A", "#2563EB", "#E11D48", "#FFFFFF"];
  const fx = {
    restart, once,
    confetti(host, n = 60) {
      const x = host.clientWidth / 2, y = host.clientHeight * 0.45;
      for (let i = 0; i < n; i++) particle(host, "byo-confetti", x, y,
        { "--x": rnd(-180, 180) + "px", "--y": rnd(-200, 160) + "px", "--r": rnd(-540, 540) + "deg" },
        `background:${COLORS[i % COLORS.length]};animation-delay:${rnd(0, 120)}ms`);
    },
    crumbs(host, x, y, n = 14) {
      for (let i = 0; i < n; i++) particle(host, "byo-crumb", x + rnd(-120, 120), y, { "--x": rnd(-60, 60) + "px", "--y": rnd(-50, -10) + "px", "--r": rnd(-200, 200) + "deg" }, "background:#E7B26A");
    },
    sparks(host, n = 16) {
      for (let i = 0; i < n; i++) particle(host, "byo-spark", rnd(host.clientWidth * 0.2, host.clientWidth * 0.8), host.clientHeight - 30, { "--x": rnd(-40, 40) + "px" }, `animation-delay:${rnd(0, 600)}ms`);
    },
    splash(host, x, y, n = 8) {
      for (let i = 0; i < n; i++) particle(host, "byo-splash", x, y, { "--x": rnd(-40, 40) + "px" }, "background:#cfe9f5");
    },
    chip(host, text, x, y) { const c = particle(host, "byo-chip", x ?? host.clientWidth / 2, y ?? host.clientHeight / 2, {}); c.textContent = text; },
    countTo(el, from, to, fmt = (v) => v.toFixed(3), ms = 500) {
      const t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / (reduce() ? 1 : ms)); el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); else restart(el, "byo-tick"); };
      requestAnimationFrame(step);
    },
    flyTo(src, dst, html) {
      const a = src.getBoundingClientRect(), b = dst.getBoundingClientRect();
      const n = document.createElement("div"); n.innerHTML = html;
      n.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;z-index:9999;pointer-events:none;transition:transform .7s cubic-bezier(.5,-.3,.7,1),opacity .7s`;
      document.body.appendChild(n);
      requestAnimationFrame(() => { n.style.transform = `translate(${b.left - a.left + b.width / 2 - a.width / 2}px,${b.top - a.top}px) scale(.12)`; n.style.opacity = ".4"; });
      return new Promise((r) => setTimeout(() => { n.remove(); restart(dst, "byo-bump"); r(); }, reduce() ? 0 : 720));
    },
    ok: (el) => once(el, "byo-ok"),
    bad: (el) => { restart(el, "byo-flash-bad"); return once(el, "byo-shake"); },
    async stars(el, n, total = 3) {
      el.innerHTML = Array.from({ length: total }, (_, i) => `<span style="font-size:42px;display:inline-block;opacity:${i < n ? 1 : .2};filter:${i < n ? "none" : "grayscale(1)"}">⭐</span>`).join("");
      const s = [...el.children]; for (let i = 0; i < s.length; i++) { s[i].classList.add("byo-star"); s[i].style.animationDelay = i * 220 + "ms"; }
    },
    ring(svgCircle, seconds) {
      const len = 2 * Math.PI * svgCircle.r.baseVal.value; svgCircle.style.setProperty("--len", len); svgCircle.style.setProperty("--d", seconds + "s");
      restart(svgCircle, "byo-ring");
    },
    slot(reel, items, final, itemH = 64, spins = 3) {
      reel.innerHTML = [...Array(spins)].flatMap(() => items).concat(items).map((t) => `<div style="height:${itemH}px;display:flex;align-items:center;justify-content:center">${t}</div>`).join("");
      reel.style.setProperty("--to", -((spins * items.length + final) * itemH) + "px");
      return once(reel, "byo-reel");
    },
    dir,
  };

  BYO.Stack = Stack; BYO.Glass = Glass; BYO.fx = fx; BYO.wait = wait;
  global.BYO = BYO;
})(window);
