/** Short random id (crypto when available). */
export function newId(): string {
  const c = typeof crypto !== "undefined" ? crypto : undefined;
  if (c?.randomUUID) return c.randomUUID().replaceAll("-", "").slice(0, 16);
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
