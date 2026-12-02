# Report 07 — Security Audit

Two parts: (A) risks found in the audited repositories, which tell us what to avoid and which code
must never be adopted as-is; (B) the security requirements and mitigations for our platform.
No secrets or credentials were collected; no `.env` files were found committed in any repository,
and a scan for JWT-looking literals in QRMenu found none.

## A. Findings in the audited repositories

### Critical

**C1 — QRMenu: anonymous read of every active order of every restaurant (cross-tenant PII leak).**
Evidence: `supabase/rls.sql` and migrations 026/028 define
`create policy "orders_anon_select_active" on orders for select to anon using (archived_at is null
and status is distinct from 'finish')` — no restaurant condition. Migration 033 adds
`customer_name`, `customer_phone` and `delivery_address` to `orders`. Anyone holding the public anon
key (it is in the browser bundle by design) can list live orders with names, phones and addresses
across all tenants.
*Lesson:* never expose tables to anonymous roles; public access goes through server endpoints that
return only what the caller is entitled to (for example one order by an unguessable token).

**C2 — QRMenu: client-controlled prices reach the card payment.**
Evidence: `orders_public_insert … with check (true)` lets anonymous clients insert any order JSON;
`supabase/functions/create-checkout-session` builds Stripe `unit_amount` from `order.items[].price`
as written by the client. A customer can pay 0.01 for anything.
*Lesson:* the server re-prices from the published menu snapshot; the client total is display-only.

### High

**H1 — Thaliq: 4-digit staff PIN without rate limiting or lockout.**
Evidence: `src/app/actions/staff-auth.ts` accepts `/^\d{4}$/` PINs; no attempt counter, throttle or
lockout found. 10,000 combinations per role are brute-forceable. Positive: PINs are scrypt-hashed and
compared in constant time; sessions are HMAC-signed httpOnly cookies.
*Lesson:* PINs only on registered devices, per-device and per-account rate limits, lockout with
manager unlock, audit every failed attempt.

**H2 — AtlasQR: RLS written but not active (false sense of isolation).**
Evidence: migrations enable RLS with `tenant_isolation` policies based on
`atlas_current_business_id()`, but the API never sets `app.current_business_id` and connects as the
table owner (no `FORCE`, no restricted role). The project's own traceability document lists
"Restricted-role RLS runtime" as not done.
*Lesson:* RLS must be FORCED, run under a NOBYPASSRLS role, set per transaction, and proven by tests
(Nexlabz does this).

**H3 — Vulnerable Next.js versions.**
Evidence (lockfile audits): Next `16.0.0–16.4.4` is affected by advisories including
"Unauthenticated Remote Code Execution on windows-hosted servers", "Remote Code Execution in Image
Optimization API when AVIF files are used", "Remote Code Execution in next/og ImageResponse" and a
draft-mode cache leak; fixed in **16.4.6**. Affected: Elitale (16.2.10), Thaliq (16.3.1), AtlasQR
(^16.3.3), Guifast (16.1.0). Next.js SaaS Starter is pinned to a 15.6 canary with high advisories.
*Lesson:* any adopted code is upgraded before first use; automated dependency updates + audit in CI.
(Our demo uses 16.4.6 and audits clean.)

### Medium

| ID | Finding | Evidence | Lesson |
|---|---|---|---|
| M1 | Restaurant Mgmt System scopes tenants only for authenticated users | `app/Models/Scopes/TenantScope.php` applies `where restaurant_id` only `if (auth()->check())` | Public endpoints must scope explicitly and be tested |
| M2 | App-level-only isolation in very large code bases (Satisfecho 19k-line module, Smart Menu, Elitale) | No DB second lock | One forgotten filter = leak; add RLS as a second lock |
| M3 | Predictable/colliding order numbers | QRMenu `order_number = floor(random()*900)+100` | Per-branch daily sequence for display + UUID/token for access |
| M4 | No login rate limiting / no CSRF tokens in Next.js SaaS Starter | No limiter in auth actions; relies on SameSite | Rate limit auth; CSRF tokens or Origin checks on mutations |
| M5 | Dependency debt | Guifast 6 critical/68 high; AtlasQR 4/27; Next.js SaaS Starter 2/35; Elitale 3/24 | Upgrade before reuse |

### Low / informational

- **cross-spawn < 7.1.0** ("command injection on Windows when spawning batch files") appears in
  almost every JS repo via ESLint/build tooling. Dev-only on Linux, but trivial to update.
- Elitale's README publishes demo logins and payment identifiers for its demo — acceptable for a
  demo, but a reminder never to publish real ones.
- Satisfecho was not dependency-audited (Python/Angular workspace); Restaurant Mgmt System not
  audited (Composer).

### Good patterns worth copying (ideas, and code where MIT)

| Pattern | Where | Licence |
|---|---|---|
| FORCE RLS + restricted role + `withTenant()` + isolation tests | Nexlabz | MIT ✅ |
| Argon2id, opaque hashed session tokens, CSRF double-submit, session revocation | AtlasQR | MIT ✅ |
| CSP with nonces, double CSRF (cookie + Origin), DB-backed rate limiting | Smart Menu | Proprietary — idea only |
| Server-side re-pricing and atomic coupon redemption | Thaliq | No licence — idea only |
| Storage RLS by tenant folder; client-side image downscale before upload | Thaliq | idea only |
| Captcha after failed logins, table PIN with rate limiting | Satisfecho | AGPL — idea only |

## B. Security requirements for our platform

| Area | Requirement |
|---|---|
| **Authentication** | Better Auth (or equivalent) with email/phone + password; passwords hashed with Argon2id (or scrypt/bcrypt with high cost); optional OTP; 2FA mandatory for platform admins and recommended for owners. |
| **Sessions** | Opaque, hashed session tokens stored server-side; httpOnly, Secure, SameSite=Lax cookies; rotation on privilege change; revocation list; device list in account settings. |
| **Staff PIN** | Valid only on registered devices; 5 failed attempts → 15-min lock; manager unlock; audit log. |
| **Authorisation** | Central `can()` with role/permission sets; every server action checks tenant membership and permission; deny by default. |
| **Tenant isolation** | App checks + FORCE RLS under a NOBYPASSRLS role + transaction-local tenant + isolation tests per table in CI. No anonymous table access. |
| **Orders & pricing** | Server re-prices with the shared engine against the immutable menu version; idempotency keys; max items/size limits; client totals ignored. |
| **Public endpoints** | Order status by unguessable token; table PIN or session token for table ordering; rate limits per IP/table/branch. |
| **SQL injection** | ORM query builders only; raw SQL through parameterised `sql` templates; lint rule against string-built SQL. (No string-concatenated SQL was found in the audited JS repos.) |
| **XSS** | React escaping; no `dangerouslySetInnerHTML` except JSON-LD built by a serializer; sanitise rich text (menu descriptions) with an allow-list; CSP with nonces. |
| **CSRF** | SameSite cookies + Origin/Referer check on every mutation + CSRF token for cookie-auth APIs. |
| **File uploads** | Server-validated type (magic bytes) and size; re-encode images to WebP; strip EXIF; random object keys under `tenant_id/`; signed URLs; no SVG uploads from tenants (or sanitise). |
| **Payments** | Never handle raw card data (hosted fields/redirect); verify webhook signatures; amounts from server; reconcile payments daily; store provider secrets encrypted per tenant. |
| **Secrets** | Environment variables in the hosting provider; no secrets in the repo (secret scanning in CI); rotate on staff change; separate keys per environment. |
| **Rate limiting** | Edge WAF + per-route limits (login, OTP, PIN, place order, public search). |
| **Audit logs** | Append-only `audit_events` (who, tenant, action, entity, before/after, IP, device); visible to owners; retained ≥ 12 months. |
| **Dependencies** | Renovate/Dependabot; `pnpm audit` gate (no critical/high in production deps); licence gate (no AGPL/unknown). |
| **Database access** | App role without superuser/BYPASSRLS; migrations by a separate role; point-in-time backups; restore drills; least-privilege read replicas for reports. |
| **Headers** | HSTS, CSP, X-Content-Type-Options, frame-ancestors none (except KDS embedding if needed), Referrer-Policy. |
| **Privacy** | Collect the minimum customer data (name + phone for pickup); retention limits; export/delete on request. Jordan's personal data protection law and any payment-network rules must be reviewed with counsel before launch. ⚖️ |
| **Monitoring** | Sentry for errors, alerts on spikes of 401/403/429, failed PINs, payment mismatches. |

## C. Top risks for the project itself (and their owner)

1. **Cross-tenant data exposure** — mitigated by the two-lock design and CI isolation tests (engineering lead).
2. **Price/payment manipulation** — server re-pricing + webhook verification (engineering lead).
3. **Staff account abuse on shared tablets** — device-bound PINs, lockouts, audit (product + engineering).
4. **Copying unlicensed/AGPL code by accident** — licence gate in CI + clean-room rule (CTO).
5. **Dependency vulnerabilities in adopted starters** — upgrade before adoption, automated updates (engineering).
