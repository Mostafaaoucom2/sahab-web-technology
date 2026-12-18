# Security notes — sahab-web-technology

## Secrets
- The only key in this repository is the Supabase **publishable** (public) key. It is designed to be visible in the browser.
- No `service_role` key, no SMTP password, no GoatCounter token and no other secret lives in this repository or in any built file. The GoatCounter token is stored in the Supabase table `site_secrets` and read by the admin dashboard only.
- Never commit `.env` files or key material: `.gitignore` blocks `.env*`, `*.pem`, `*.key`, `*.p12`.

## Database access (Supabase project toqxoobcldvwksmjotus)
- Row Level Security is enabled on every table. Verified 2026-12-18: a second signed-in account reading `orders` (including another user's order id), `profiles` and `site_secrets` gets zero rows.
- Anonymous access to every table returns `401 42501` (no table grants for `anon`), so a visitor without a session cannot read anything even if a policy were misconfigured.
- **Rule for every new table:** enable RLS in the same migration that creates it, add the owner-only policy (`user_id = auth.uid()`), grant nothing to `anon`. A table created without RLS is a data leak, not a bug.

## Headers
- `Referrer-Policy` is set with `<meta name="referrer" content="strict-origin-when-cross-origin">` on every page.
- `frame-ancestors` / `X-Frame-Options` cannot be enforced on GitHub Pages: those directives are ignored inside a `<meta>` tag and Pages does not allow custom response headers. Real clickjacking protection needs a proxy in front of the site (Cloudflare free plan with the domain pointed at it). Until then the site must not be treated as clickjacking-proof.
