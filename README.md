# Pasampo

Pasampo is a Lusaka classifieds prototype. Buyers browse and contact sellers for free. Sellers and buyers arrange item payments and handovers directly; Pasampo does not collect sale payments or deduct commissions.

## Prototype

Live GitHub Pages URL:

```txt
https://lukundos-dev.github.io/Pasampo/
```

Open the site locally with:

```bash
python3 -m http.server 8765
```

Then visit:

```txt
http://localhost:8765/
```

## Current Features

- Firebase email/password and Google sign-in retained for the live design release
- Supabase authentication migration implemented but gated off pending setup
- Public browsing with category, area and price filters
- Searchable Lusaka location picker, matching seller area dropdown, and grid/list views
- Large product galleries with thumbnails, full-size viewer, price and seller contact panels
- Listing photos, direct Call and WhatsApp links, and safety tips
- Optional accounts for saved ads and local message drafts
- Seller activation flow and seller-only store dashboard
- Seller store name, tagline, bio, colour, logo, cover and contact phone
- Create and edit ads, update prices, mark sold, renew and remove ads
- Free plan limit of 5 active ads, with Premium planned at K500/month for 30
- Plans page and boost entry points; paid services cannot be activated yet
- Account-specific listings, store settings, favourites, report previews and inbox
- Authentication session changes clear private screens and drafts
- Static HTML prototype ready for GitHub Pages

## Account Handling

The release uses `authProvider: 'firebase'` in `assets/supabase-config.js`,
as explicitly requested when publishing the design. `assets/firebase-auth.js`
uses the existing Firebase project and keeps legacy account-owned cache keys.
Google and email/password sign-in remain Firebase-backed. The Supabase Auth
bridge returns without initialising when Firebase is selected.

The following Supabase flow is staged for a later, separate rollout. Change
the provider only after completing `supabase/AUTH_SETUP.md` and real inbox tests.

`assets/supabase-auth.js` uses the pinned Supabase SDK (2.119.0, with CDN integrity checking) for sessions, refresh, email confirmation, login, logout and password recovery. Restored identities are checked against Auth with `getUser` before private UI opens. The SDK persists its refreshable session under `pasampo-supabase-auth`.

`assets/account-session.js` holds the confirmed user in memory. Local prototype data uses a separate `supabase:<user-id>` namespace. Old Firebase caches remain untouched and are not automatically imported. The user confirmed the old accounts were test accounts, so no password/account import is planned. New Supabase accounts must be created. No role, paid entitlement or ID approval is taken from user metadata.

PKCE confirmation/reset links should be opened in the same browser that requested them. Recovery presents a new-password form and signs out globally after the password changes. If verification fails, private screens are cleared. Database authorization remains enforced by RLS, not by browser state.

Browser caches are not a permission system or a shared database. Real identity approval, review totals and administrative roles must be verified by a backend. Current accounts cannot award themselves ID approval or a Verified badge. Public sample ads are labelled and carry no trust or contact claims. Document submission is disabled until private storage and review are connected. Reports and messages are explicitly local previews, with no moderation or delivery promise.

Identity checks and earned reputation remain separate: an approved NRC/passport review gives ID checked status; the earned review badge also requires 100 reviews averaging at least 4 stars. Paying for a check never buys the reputation badge.

## Backend Direction

Supabase project: `gsjegblcprvzhdbhhnap` (eu-central-1). The initial public
catalogue is connected through `assets/supabase-catalogue.js`. Its configuration
contains a publishable browser key, not a secret key.

`supabase/schema.sql` records the initial schema applied to the hosted project.
Stores and listings have row-level security. Visitors can read active ads from
published stores only; browser writes and access to store owner IDs are denied.
No identity documents or customer information are stored in these public tables.
The database is initially empty; sample ads and device-only ads remain labelled
prototype content. The first load reads up to 100 cloud ads. Pagination is a
later step before launch.

This is a read-only connection, not a completed backend migration. Creating stores
and ads still saves to the current account on this device. Firebase remains the
login provider for this release. Supabase dashboard configuration and an
end-to-end email test are required before switching login. Ownership rules, server-side quotas,
private uploads and moderation must be implemented before shared seller publishing.

Run catalogue tests with `node --test tests/supabase-catalogue.test.cjs`.
Set `PASAMPO_LIVE_SUPABASE=1` to include the live read and access-denial checks.

The remaining backend work covers shared profiles/stores, SMS verification, private ID storage, listing photos and administrator functions. See [supabase/AUTH_SETUP.md](supabase/AUTH_SETUP.md) for the authentication rollout checklist.

Lenco will collect seller-service payments only. Server-side confirmation must succeed before activating boosts or plans. No Lenco secret belongs in static HTML or JavaScript. The proposed K20 weekly boost is not on sale yet.

See [PHASE_2_PLAN.md](PHASE_2_PLAN.md) for the remaining build order.

Run the account regression checks with Node.js:

```bash
node --test tests/account-session.test.cjs tests/firebase-auth.test.cjs tests/supabase-auth.test.cjs tests/supabase-catalogue.test.cjs
```

Live email delivery, confirmation and recovery require testing with an inbox owner. Automated tests do not send emails or alter real passwords.

## Deployment

The November visual refactor uses `assets/design-system.css` for shared colour,
type, spacing and controls while preserving Pasampo red. It replaces the old
inline decorative styles and reveal animations. Navigation, account menus, form
labels, cards, plans and footer share the new system. Desktop/mobile hero images
are original generated editorial artwork, not real listings or reference-site
assets. The compressed JPEGs total less than 400KB.

No backend, authentication provider, payment status, ad quota or verification
rule was changed by this visual update. Existing deployment limitations remain.

The design release retains Firebase while the authentication migration remains
gated. It keeps Lusaka-only areas, separate sample-ad counts and no
maps or unsupported trust/market-price claims. Icons in `assets/icons` are
Lucide Static 0.468.0; its licence is included in that directory.

This project is currently a static website. GitHub Pages can serve it from the repository root using `index.html`.

Recommended GitHub Pages settings:

- Source: `Deploy from a branch`
- Branch: `main`
- Folder: `/root`

To publish updates:

```bash
git add index.html pasampo.html assets README.md PHASE_2_PLAN.md tests supabase
git commit -m "Update Pasampo prototype"
git push
```

For a custom domain, add a `CNAME` file containing the domain name, then configure DNS with your domain provider.
