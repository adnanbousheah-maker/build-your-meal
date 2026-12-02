/**
 * Tiny, safe expression language for rules in the menu data (upsells, fun
 * titles). No eval, no property access, whitelisted functions only.
 *
 *   count == 1
 *   free_delivery_threshold - subtotal <= 1500 && subtotal < free_delivery_threshold
 *   !has_combo
 *   count(category=='cheese') >= 3
 *   has('jalapeno') && has('sauce_spicy')
 *
 * `count(pred)` counts items for which `pred` holds (item fields shadow vars);
 * `has(key)` is true when any item's key or asset equals `key`.
 */

export type Value = number | string | boolean;
export type Item = Record<string, Value>;

export interface ExprScope {
  vars: Record<string, Value>;
  items?: readonly Item[];
}

type Node =
  | { t: "num"; v: number }
  | { t: "str"; v: string }
  | { t: "bool"; v: boolean }
  | { t: "var"; name: string }
  | { t: "un"; op: "!" | "-"; arg: Node }
  | { t: "bin"; op: string; l: Node; r: Node }
  | { t: "call"; fn: string; args: Node[] };

export class ExprError extends Error {}

type Tok = { k: "num" | "str" | "id" | "op"; v: string; at: number };

const OPS = ["&&", "||", "==", "!=", "<=", ">=", "<", ">", "+", "-", "*", "/", "!", "(", ")", ","];

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const m = /^[0-9]*\.?[0-9]+/.exec(src.slice(i))!;
      out.push({ k: "num", v: m[0], at: i });
      i += m[0].length;
      continue;
    }
    if (c === "'" || c === '"') {
      const end = src.indexOf(c, i + 1);
      if (end < 0) throw new ExprError(`unterminated string at ${i}`);
      out.push({ k: "str", v: src.slice(i + 1, end), at: i });
      i = end + 1;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))!;
      out.push({ k: "id", v: m[0], at: i });
      i += m[0].length;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new ExprError(`unexpected "${c}" at ${i}`);
    out.push({ k: "op", v: op, at: i });
    i += op.length;
  }
  return out;
}

const PREC: Record<string, number> = {
  "||": 1,
  "&&": 2,
  "==": 3,
  "!=": 3,
  "<": 4,
  ">": 4,
  "<=": 4,
  ">=": 4,
  "+": 5,
  "-": 5,
  "*": 6,
  "/": 6,
};

const FUNCTIONS = new Set(["count", "has"]);

export function parse(src: string): Node {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const next = () => toks[p++];
  const expectOp = (v: string) => {
    const t = next();
    if (!t || t.k !== "op" || t.v !== v) throw new ExprError(`expected "${v}"`);
  };

  const primary = (): Node => {
    const t = next();
    if (!t) throw new ExprError("unexpected end");
    if (t.k === "num") return { t: "num", v: Number(t.v) };
    if (t.k === "str") return { t: "str", v: t.v };
    if (t.k === "op" && (t.v === "!" || t.v === "-")) return { t: "un", op: t.v, arg: unary() };
    if (t.k === "op" && t.v === "(") {
      const e = expr(0);
      expectOp(")");
      return e;
    }
    if (t.k === "id") {
      if (t.v === "true" || t.v === "false") return { t: "bool", v: t.v === "true" };
      const nt = peek();
      if (nt && nt.k === "op" && nt.v === "(") {
        if (!FUNCTIONS.has(t.v)) throw new ExprError(`unknown function ${t.v}`);
        next();
        const args: Node[] = [];
        if (!(peek()?.k === "op" && peek()?.v === ")")) {
          args.push(expr(0));
          while (peek()?.k === "op" && peek()?.v === ",") {
            next();
            args.push(expr(0));
          }
        }
        expectOp(")");
        return { t: "call", fn: t.v, args };
      }
      return { t: "var", name: t.v };
    }
    throw new ExprError(`unexpected "${t.v}" at ${t.at}`);
  };
  const unary = (): Node => primary();

  const expr = (minPrec: number): Node => {
    let left = unary();
    for (;;) {
      const t = peek();
      if (!t || t.k !== "op" || PREC[t.v] === undefined || PREC[t.v] < minPrec) break;
      next();
      const right = expr(PREC[t.v] + 1);
      left = { t: "bin", op: t.v, l: left, r: right };
    }
    return left;
  };

  const ast = expr(0);
  if (p < toks.length) throw new ExprError(`unexpected "${toks[p].v}" at ${toks[p].at}`);
  return ast;
}

function num(v: Value): number {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function evalNode(n: Node, vars: Record<string, Value>, items: readonly Item[]): Value {
  switch (n.t) {
    case "num":
    case "str":
    case "bool":
      return n.v;
    case "var":
      return vars[n.name] ?? 0;
    case "un": {
      const v = evalNode(n.arg, vars, items);
      return n.op === "!" ? !v : -num(v);
    }
    case "bin": {
      if (n.op === "&&") return Boolean(evalNode(n.l, vars, items)) && Boolean(evalNode(n.r, vars, items));
      if (n.op === "||") return Boolean(evalNode(n.l, vars, items)) || Boolean(evalNode(n.r, vars, items));
      const a = evalNode(n.l, vars, items);
      const b = evalNode(n.r, vars, items);
      switch (n.op) {
        case "==":
          return typeof a === typeof b ? a === b : num(a) === num(b);
        case "!=":
          return typeof a === typeof b ? a !== b : num(a) !== num(b);
        case "<":
          return num(a) < num(b);
        case ">":
          return num(a) > num(b);
        case "<=":
          return num(a) <= num(b);
        case ">=":
          return num(a) >= num(b);
        case "+":
          return num(a) + num(b);
        case "-":
          return num(a) - num(b);
        case "*":
          return num(a) * num(b);
        default:
          return num(b) === 0 ? 0 : num(a) / num(b);
      }
    }
    case "call": {
      if (n.fn === "has") {
        const key = String(evalNode(n.args[0] ?? { t: "str", v: "" }, vars, items));
        return items.some((it) => it.key === key || it.asset === key);
      }
      // count(pred): number of items where pred holds; count() = number of items
      const pred = n.args[0];
      if (!pred) return items.length;
      return items.filter((it) => Boolean(evalNode(pred, { ...vars, ...it }, items))).length;
    }
  }
}

const cache = new Map<string, Node>();

export function compile(src: string): Node {
  let ast = cache.get(src);
  if (!ast) {
    ast = parse(src);
    cache.set(src, ast);
  }
  return ast;
}

export function evaluate(src: string, scope: ExprScope): Value {
  return evalNode(compile(src), scope.vars, scope.items ?? []);
}

/** Rule check that never throws: an invalid expression is simply false. */
export function test(src: string, scope: ExprScope): boolean {
  try {
    return Boolean(evaluate(src, scope));
  } catch {
    return false;
  }
}

/** For editors: null when valid, otherwise the error message. */
export function validateExpr(src: string): string | null {
  try {
    parse(src);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}
