# SADRE OFFICIAL — Proxy Rental Website Starter

This is a responsive front-end starter inspired by the screenshot supplied in chat.

## Included
- Responsive home page and proxy IP series product cards
- Search and rental duration selector (1, 2, 4, 6 days)
- Login/register modal UI
- Orders, wallet, support and admin preview panels
- Sample product catalog and demo rent-request interaction

## Important: demo vs production
This package is a **front-end preview**, not a live rental business system. Login, payments, wallet balances, order creation, stock reservation, admin permissions, support tickets and actual proxy delivery are NOT connected. Product prices and stock are sample data. Do not accept payments or customer passwords using this preview.

For a real full-stack launch, connect:
1. Secure authentication (password hashing, email verification, rate limiting, session cookies).
2. Database (e.g. Cloudflare D1) for users, products, inventory, orders, wallet ledger and support tickets.
3. Payment gateway account and server-side webhook verification. Never trust browser-side payment success.
4. Your legitimate upstream proxy/IP provider API for inventory and delivery. Only advertise IPs you control or are authorized to rent.
5. Server-side admin role checks, audit logs, backups, privacy policy, terms, refund and acceptable-use policy.

## Free Cloudflare Pages deployment
1. Create/sign in to a Cloudflare account: https://dash.cloudflare.com/
2. Create a GitHub account/repository: https://github.com/
3. Upload `index.html`, `style.css`, and `app.js` to the repository root.
4. In Cloudflare Dashboard, open Workers & Pages → Create application → Pages → Connect to Git.
5. Select the repository. Use `main` as production branch, build command `exit 0`, and build output directory `/` (or `.` if dashboard requires it).
6. Deploy. Cloudflare gives a `*.pages.dev` address.
7. For updates, commit/push changed files to GitHub; Pages redeploys from the connected repository.

Cloudflare Pages official docs:
- Static HTML: https://developers.cloudflare.com/pages/framework-guides/deploy-anything/
- Pages overview: https://developers.cloudflare.com/pages/
- Pages Functions: https://developers.cloudflare.com/pages/functions/
- D1: https://developers.cloudflare.com/d1/

Note: Cloudflare's current documentation recommends Workers for new full-stack apps. Pages can host this static preview; server-side features need Functions/Workers and database bindings. Function requests have free-tier quotas; check current limits before launch.
