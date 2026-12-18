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

## Auth settings (Supabase project toqxoobcldvwksmjotus)

Read and set in the dashboard on 2026-12-18:

| Setting | Before | Now |
| --- | --- | --- |
| Minimum password length | 6 | **10** |
| Password requirements | No required characters | **lowercase + uppercase + digits + symbols** |
| Email sending limit | 2 emails/hour | unchanged (default SMTP) |
| Leaked-password protection | off | off — the dashboard says "Only available on Pro plan and above" |
| Captcha protection | off | off — needs Turnstile/hCaptcha keys |
| Confirm email | off | off (a new signup gets a session immediately) |

Other rate limits on the free plan: token refresh 150 / 5 min per IP, OTP and link verifications 30 / 5 min per IP, SMS 30/hour, anonymous sign-ins 30/hour.

### The 2 emails per hour ceiling
Supabase's built-in SMTP sends **2 emails per hour**. That is the real ceiling on "forgot password": the first two resets in an hour reach the customer and the rest silently do not. It also means the reset email is Supabase's default **English** template, because custom templates require custom SMTP.

The fix, when a domain is available:
1. Verify a domain (Resend, Brevo, Postmark — all have a free tier).
2. Supabase → Authentication → Emails → SMTP Settings: host, port 587, username, password, sender `no-reply@thedomain`.
3. Then Authentication → Rate Limits → raise "emails per hour" to match the provider's limit.
4. Then Authentication → Emails → Templates: translate the reset-password template to Arabic.

Until then: password reset works for up to 2 customers per hour, and the email arrives in English.

## Login attempt limits

**Decision (2026-12-18): no app-level account lockout.** Locking an account after N failed sign-ins can lock a real customer out (typo, shared phone, forgotten password), and the gain over the platform limits is small. What is in place instead:

- Supabase per-IP limit: 30 verification attempts per 5 minutes.
- A **honeypot** field on the sign-in and sign-up forms (`#si-hp`, `#su-hp`): invisible to people, filled by bots, and the submit is dropped before it reaches Supabase.
- Password policy: 10 characters minimum with lower + upper + digit + symbol.

## Captcha: deferred for an architectural reason

Cloudflare Turnstile cannot protect this site yet. A static GitHub Pages site has no server to verify the Turnstile token, so a captcha would only be a visual speed bump that any script skips by posting straight to the Supabase auth endpoint. Doing it properly needs: Cloudflare in front of the domain + a small free Worker that verifies the token server-side before the auth call. Until the domain is settled, captcha stays off and this is the reason, not an oversight.

## Unused: per-account lockout (not built)

Supabase does not expose a per-account "wrong password" lockout on the free plan. What is available: captcha protection on the auth endpoints (needs Turnstile keys), the per-IP verification rate limit (30 / 5 min), and the password policy above. A per-account lockout would have to be built in the app (count failed sign-ins in a table and refuse after N), which is not done yet.
