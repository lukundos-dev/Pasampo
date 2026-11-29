# Supabase Authentication Rollout

Project: gsjegblcprvzhdbhhnap

Supabase Auth is implemented but disabled for the design release. Firebase
remains live. After finishing this checklist, change authProvider from firebase
to supabase in assets/supabase-config.js and test before publishing that switch.
Old Firebase accounts were confirmed to be test accounts. They are not deleted
or imported. New accounts get a separate local-data namespace.

## 1. Return URLs

Open https://supabase.com/dashboard/project/gsjegblcprvzhdbhhnap/auth/url-configuration

Set Site URL to:

https://lukundos-dev.github.io/Pasampo/

Add redirect URL patterns for the environments you actually use:

- https://lukundos-dev.github.io/Pasampo/**
- http://localhost:8765/**
- http://127.0.0.1:8778/**

The application returns to its current HTML path with auth/intent query parameters.
Do not allow arbitrary public domains or broad production-domain wildcards.
Remove local preview entries when no longer needed.

## 2. Email

Email signup is enabled, signup is allowed, and confirmation is required
(checked against the live public Auth settings on 2026-11-10).

Keep confirmation enabled. Configure SMTP for colleague/pilot accounts:
https://supabase.com/dashboard/project/gsjegblcprvzhdbhhnap/auth/smtp

The default Supabase email service only sends to authorized project-team
addresses. Do not invite customers to the project team to bypass this restriction.
Use an SMTP provider, verify its sender domain, and enter credentials directly
in Supabase, not in this repository or chat. SMTP configuration was not inspected
or changed by this migration.

Set a server-side minimum password length of at least 8 in the email provider
settings. The frontend already requires 8 for new/reset passwords, but this is
not a replacement for the server setting.

Reference: https://supabase.com/docs/guides/auth/auth-smtp

## 3. Optional Google Login

Google is currently disabled (checked live). The button is disabled honestly.
Configure the Google provider in Supabase and Google Cloud. Use this authorized
Google callback:

https://gsjegblcprvzhdbhhnap.supabase.co/auth/v1/callback

Keep the Google client secret only in the provider configuration. Once configured,
set googleEnabled to true in assets/supabase-config.js and test the complete
round trip before publishing. Firebase's Google configuration is not reused
automatically.

## 4. Real Inbox Acceptance Test

With the inbox owner present:

1. Create a new email account. No private dashboard should open before confirmation.
2. Open the confirmation link in the same browser. Verify buyer/seller routing.
3. Sign out, sign in, refresh, and check the same Supabase user is restored.
4. Test another account and check private local data does not appear.
5. Request a reset link, open it in the same browser and choose a new password.
6. Check the old password fails, the new password works and other sessions refresh
   out after global sign-out. Existing access JWTs can remain valid until expiry.
7. Try an expired/reused link. It should not claim success.
8. Test Google separately if enabled.

PKCE links depend on browser-local verification state. Links opened in a different
browser may fail; request another link from the intended browser.

Automated regression tests mock Auth and do not prove email delivery or OAuth.
The live catalogue tests check read access and rejected writes without creating
accounts or sending messages.

## 5. Publish

Publish the reviewed HTML, assets, tests and docs only after acceptance.
Do not include private company documents or credentials. Keep the previous commit
available for rollback. Do not delete the Firebase project as part of this change.

Seller stores, ad edits and messages are still device-only until write policies,
ownership checks, storage and server-side ad quotas are built and tested.
