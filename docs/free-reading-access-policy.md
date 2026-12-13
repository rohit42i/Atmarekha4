# Free chapter access policy

All published Atma Rekha and Pal Do Pal Ke Lamhe chapters are free to read.

## Application rules

- Do not add membership checks to either public chapter reader.
- Do not show lock badges or membership purchase prompts for published chapters.
- Reader accounts remain optional for reading; account-only features may continue to require sign-in.
- Draft, unpublished and removed chapters remain private.
- Admins retain access to unpublished content through their authenticated admin tools.

## Backend rules

- Public read policies apply only to published chapter-page rows.
- Atma Rekha soft-deleted chapters remain private.
- Public media Workers must reject draft and unpublished chapter media.
- Public readers cannot upload, replace or delete media.
- Admin access remains authenticated and separately authorized.

## Billing safety

- New paid membership subscription creation is disabled.
- Historical subscription and payment records are retained.
- Do not cancel, alter or delete existing Razorpay mandates or subscriptions as part of free-reading changes.
- Payment-provider billing must be inspected and reconciled separately before any cancellation request.

## Required regression checks

- Anonymous access to a published Atma Rekha Chapter 9 page succeeds.
- Anonymous access to a published PDPKL page succeeds.
- Draft Atma Rekha and PDPKL media remain inaccessible.
- Anonymous media upload attempts fail.
- Neither reader shows a lock modal, membership badge or purchase CTA.
- The legacy membership page cannot initiate checkout.
- Signup and public reference copy consistently state 17+.
