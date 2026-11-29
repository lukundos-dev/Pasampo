# Pasampo Classifieds Plan

## Agreed Model

- Buyers browse and contact sellers free. Pasampo is not a party to item payments.
- Revenue comes from seller plans, boosts, identity-review services and help selling.
- No item checkout, cart, transaction commission, seller payouts or platform-managed item refunds.
- Free accounts can keep 5 active ads. Premium is planned at K500/month for 30 active ads.
- A 7-day boost at K20 is a proposal to test, not an active payment product.
- ID checked status follows an approved identity review. The separate earned badge needs identity approval plus 100 reviews averaging at least 4 stars. Payment cannot bypass either check.
- Categories remain phones, electronics, cars, shoes, appliances, clothes/fashion and jewellery.

## Current Prototype

The frontend contains account-separated seller workspaces, ad editing, direct phone/WhatsApp contact, saved ads, sold/renew actions, area/price filtering, safety tips, and local report/message previews. Uploaded images are resized and compressed before local persistence. Sample ads are labelled and have no fabricated badges, reviews or contact details.

GitHub Pages remains the frontend host. The design release explicitly retains Firebase login. The Supabase Auth implementation is gated by the authProvider setting until email delivery, return URLs and a real email-flow test are ready. The hosted database has protected stores/listings tables and a tested read-only catalogue connection. Old Firebase accounts were test-only and are not imported. SMS verification, shared seller publishing, messaging, moderation, paid activation and identity-document uploads remain unfinished. Local data must not be presented as shared marketplace statistics.

## Remaining Build Order

1. Complete the Supabase authentication rollout in `supabase/AUTH_SETUP.md`: return URLs, email delivery, confirmation/reset tests and optional Google configuration. Publish only after these checks. Configure a Zambia-capable SMS provider separately.
2. Build profiles, stores, listings and storage buckets with row-level security. Test cross-account isolation and the active-ad limit on the server. Import existing prototype data only with a confirmed owner.
3. Enable real ad publishing and cross-device search. Persist contact/view events with duplicate and abuse controls. Enable shared messaging.
4. Add private NRC/passport submission, administrator review, retention/deletion handling, and approved identity status. Add reports, suspension and ban workflows with administrator permissions.
5. Define honest review eligibility for direct transactions and abuse controls. Compute reputation on the server; reviews must never be bought or self-awarded.
6. Soft-launch free with a small Lusaka seller group. Establish support, complaints handling and actual moderation capacity before promising response times.
7. Integrate Lenco sandbox for seller services through a server function. Verify payment status and amount, account and reference before activation. Make callbacks idempotent; handle pending, failed, duplicate and expired payments.
8. Review company/data registration, tax treatment and legal documents with qualified Zambian advice before public charging. Verify the dates, thresholds and legal claims from the supplied plan before publishing them as policy.
9. Launch seller payments and paid placement after sandbox and operations testing. Keep proposed prices distinct from active products and define service-specific cancellation/refund terms.

## Initial Database Outline

Profiles: owner ID, name, public phone, phone confirmation, identity-review status, server-controlled role.

Stores: owner ID, name, tagline, bio, colour, logo/cover, plan and expiry.

Listings: store ID, title, ZMW price, category, area, condition, photos, active/sold status, renewal time, server-controlled boost expiry and counters.

Reports: listing ID, reporter, reason, moderation status and audit trail.

Seller-service payments: store ID, service, amount, currency, provider reference, provider status and activation record.

Saved ads, conversations/messages, reviews and identity-review records need their own ownership and access rules. Government IDs must never be public listing assets.
