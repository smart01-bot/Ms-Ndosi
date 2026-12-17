# Ms Ndosi — Snack Store

A small static snack storefront for crisps, bites and snack-time favourites. Built with HTML, CSS and vanilla JavaScript; no Node build step or Jekyll required.

## Current setup
- WhatsApp: +255 784 984 384
- Store catalogue starts empty until real products, descriptions, prices and photos are supplied.
- Owner catalogue manager: `/admin/` using Decap CMS, following the Diane.store approach.
- Private Google Sheet order register: Google Apps Script in `apps-script/Code.gs`.
- Hosting target: Cloudflare Workers Builds, deploying this repository's static assets from `main`.
- No online payments or customer account system.

## Local preview
Run `python -m http.server 8000` from the repository root and open http://localhost:8000.

## Admin setup
1. Create a new, separate Decap/Turbo CMS site for Ms Ndosi.
2. Replace `REPLACE_WITH_MS_NDOSI_TURBO_SITE_ID` in `admin/config.yml` with that site's own ID. Do not reuse Diane.store's site ID.
3. Ensure the CMS is authorized for this repository and uses branch `main`.
4. Open `/admin/` on the deployed site to sign in and manage Product Library → All Products.
5. Upload product photos through the CMS image field. Keep product visibility disabled until details are ready.

## Google Sheets order register
1. Create a private Google Sheet under the owner's account.
2. Open Extensions → Apps Script, paste `apps-script/Code.gs`, and save.
3. Run `setupOrderRegister()` once and authorize it.
4. Deploy as a Web App, executing as the Sheet owner and allowing public access.
5. Copy the deployed `/exec` URL to `orderRegisterUrl` in `assets/js/config.js`.

The endpoint is write-only and does not return sheet rows. A stored row means an order was prepared for WhatsApp, not that the customer sent the message or the order was accepted. Confirm it in WhatsApp before treating it as confirmed.

## Cloudflare Workers Builds
This is an assets-only Cloudflare Worker, not a Pages project. The repository includes `wrangler.jsonc`, which tells Wrangler to serve static assets from the repository root. In Workers & Pages, connect this GitHub repository as a Worker, use production branch `main`, leave the optional build command blank, retain deploy command `npx wrangler deploy`, and leave the root directory at the repository root. `.assetsignore` excludes the maintainer README and Apps Script source from public static assets. The `workers.dev` URL is shown in the Worker Overview / Domains area.

## Before launch
Replace placeholder copy with confirmed products, product photos, prices, delivery/pickup details, opening hours and payment instructions. Test a complete order on a phone and verify both the WhatsApp message and private Sheet row.
