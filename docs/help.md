# Help page (October 28, 2026)

## Purpose and interface

Public `/help` replaces the navigation/footer's former “How it works” anchor.
The landing overview also links to Help; its existing anchor remains compatible.
The page provides renter/poster instructions, troubleshooting, sublease versus
assignment guidance, search tips, scam prevention/recovery, address-check scope,
and external resources. Native topic links and expandable FAQs work without
accounts or provider calls. No backend, account, listing, or messaging contracts
change. No new dependencies, forms, or personal-data collection are introduced.

Instructions match the current client: role selected at signup, authenticated
browse, filters and exact availability, straight-line distance to Old Main,
sublessee-initiated messaging, and owner editing through Profile. Applications,
agreements, approval, and payments happen separately. Help does not claim these
unimplemented features exist. Loading/provider/validation failures are described
as troubleshooting advice, not new error behavior.

The address section follows the active geographic-only posting policy: matching
an address does not establish postal deliverability, identity, occupancy,
permission, availability, or legitimacy. It adds no verification badge or policy.

## Research

Reviewed online October 28, 2026, before implementation:

- [Penn State housing](https://studentaffairs.psu.edu/student-life/housing):
  lease duration, budgeting while away, and lease review.
- [Penn State Starting Your Search](https://psu.helpscoutdocs.com/article/1147-starting-your-search):
  full costs, location, room preferences, and date/price filtering.
- [Penn State lease review checklist](https://tenant-rights.studentaffairs.psu.edu/assets/uploads/course-content/Lease-Review-Checklist.pdf):
  indexed excerpts distinguish subletting and assignment and describe consent.
  Direct PDF access returned 403, so this was not reviewed in full.
- [Penn State Student Legal Services](https://studentaffairs.psu.edu/support-safety/legal):
  eligibility, review resources, and conflicts when two students are involved.
- [FTC Rental Listing Scams](https://consumer.ftc.gov/articles/rental-listing-scams):
  copied ads, independent contact checks, tours, payment methods, sensitive data,
  and reporting/recovery resources.
- [Student summer-sublet discussion](https://www.reddit.com/r/PennStateUniversity/comments/1bo9b1h/i_need_a_sublet_for_my_apartment_this_summer/):
  anecdotal competition, flexible dates, and incentives.
- [Student-reported housing scam](https://www.reddit.com/r/PennStateUniversity/comments/1l7yrcy/offcampus_housing_spam_be_aware_of_facebook_group/):
  an anecdotal example of impersonated management contacts. No accusations,
  personal details, or discriminatory claims from the thread are reproduced.

The page links relevant sources near guidance. Reddit experiences are explicitly
anecdotal; they do not establish market prices, safety, legal rules, or guarantees.
Legal guidance is general and points to qualified support for individual cases.

## Local setup and verification

Use the existing Apt setup; no additional environment variables are required.
From `Apt/`, run `npm run build --prefix client`, then start the regular server
as described in the README and open `/help` (local port 5183).

Module evidence: production client build passes. This static content/navigation
change adds no business logic requiring a new automated test suite.

Local integration evidence: browser review on the regular app verified the
public Help route, header/footer/landing links, topic navigation to the address
section, FAQ expansion, desktop two-column layout, and stacked narrow layout.
No horizontal overflow was observed at 1707 and 520 CSS pixels. The in-app browser
reported 520 pixels for a requested 390-pixel viewport; smaller widths were not
verified. Existing login was not changed, and no listings/messages were written.

Limits: no public/team deployment, actual lease review, moderation/reporting
workflow, or provider revalidation is included. Existing historical listings may
predate the active address gate. Resource policies, links, and seasonal advice
should be rechecked when the app changes.

## Smooth topic navigation (November 11, 2026)

The six “On this page” anchors now smoothly scroll the document to their existing
section IDs in both desktop and stacked mobile layouts. The CSS applies only
while Help is mounted and when the user has no reduced-motion preference; reduced
motion retains native instant navigation. Native fragment URLs, keyboard links,
and the existing sticky-header clearance are preserved. No JavaScript handlers,
dependencies, or feature interfaces changed.

Verification: client build and lint pass. Local Vite browser review confirmed
computed smooth scrolling and movement through intermediate positions before
settling at the requested section on desktop (1707 CSS pixels) and the stacked
layout (520 CSS pixels). Destinations remained below the sticky header; the narrow
layout had no horizontal overflow. The browser clamped the requested 390-pixel
viewport to 520, so narrower widths and physical mobile devices remain unverified.
No backend or shared deployment was involved.

Desktop anchor clearance now matches the sidebar's sticky top: the global
header-plus-16px scroll padding combines with an 8px section margin. This prevents
returning to “Using the website” from releasing the sticky sidebar by 16px.
Local browser review at 1707px confirmed the sidebar stays at 112px from the
viewport top when switching from Address verification back to Using the website.
The client build passes; mobile keeps its existing 24px section margin.

## Open the guide at the top (November 11, 2026)

Entering `/help` without a topic fragment now resets document scroll to zero
before paint. The homepage’s “New to subletting? Visit Help” link therefore opens
at “Your Subletting Guide” instead of retaining the homepage’s scroll position.
This applies to both desktop and mobile layouts. Explicit topic fragments retain
native anchor navigation and the existing smooth-scroll behavior.

Verification: client build and lint pass. Local browser checks of the homepage
link confirmed `scrollY = 0` and the visible guide heading at 1707px and 520px
widths. The browser clamped the requested 390px viewport to 520px; a physical phone
was not checked. A narrow-layout topic-link check still reached
`#subletting-basics` below the header. The built client is served by the existing
local app; broader-team deployment remains unverified.

## FAQ slide animation (December 1, 2026)

All three FAQ answers on `/help` slide open and closed over 240 ms. The native
disclosure controls support keyboard activation. Reduced motion and browsers
without `::details-content` support use the instant toggle.

From `Apt/client`, run `npm run dev` and open `/help` to try the three FAQs.
The client build, lint, and 20 tests passed. A local Chrome check of the built
route at 1280 and 390 CSS pixels confirmed intermediate heights in both
directions and full answer height when expanded. Enter toggled the disclosure,
Tab reached the answer links when expanded, and emulated reduced motion toggled
instantly. Shared deployment and other browsers were outside this check.
