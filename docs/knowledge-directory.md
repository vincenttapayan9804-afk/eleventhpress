# Open International Knowledge Directory

A free, curated directory of opportunities: scholarships, free learning,
research funding, events and eleven more areas. Public at `/directory`.
Checkers work in **Dashboard → Platform Administration → Knowledge Directory**.

Running cost: none. It uses the existing database, pages and audit log. No
paid search, queue, AI or hosting plan.

## What's where

| Piece | File |
| --- | --- |
| Rules (areas, facets, status, checklist, validation, structured data, calendar file, feed, time zones) | `src/lib/knowledge-directory.ts` (tested in `knowledge-directory.test.ts`) |
| Database queries and public/admin shapes | `src/lib/knowledge-directory-server.ts` |
| Starter drafts (no dates or amounts on purpose) | `src/lib/knowledge-directory-starters.ts` |
| Public pages | `src/app/directory/page.tsx`, `src/app/directory/[slug]/page.tsx` |
| Public outputs | `/directory/feed.xml` (RSS), `/directory/<slug>/calendar.ics`, `GET /api/knowledge-directory` (open JSON) |
| Public suggestions | `POST /api/knowledge-directory/submit` (5 an hour per address, spam trap) |
| Review desk API | `/api/admin/knowledge-directory` (+ `/[id]`, `/starters`), platform super admin only |
| Interface | `src/components/directory/*`, `src/components/dashboard/knowledge-directory-tab.tsx` |
| Data | `Opportunity`, `DirectorySource` in `prisma/schema.prisma` |

`DirectorySource` is ready for Phase 2 (automatic collection from official
feeds). Nothing reads from it yet.

## Rules enforced in code

- **Nothing goes live without a person.** Suggestions and starters arrive as
  unpublished drafts.
- **"Officially verified" is gated.** The server refuses it until all eight
  checklist items are filled and an evidence link is set. It stamps the date
  and the checker. After 30 days without a re-check, the listing appears under
  "Re-check due" and the public label drops to "Source-listed" by itself.
- **Status is calculated, never typed.** Open, Upcoming, Closed and Suspended
  come from the dates, so an expired listing can't show as open. Deadlines are
  stored as the end of the day in the organiser's time zone.
- **No endorsement.** Every listing page shows the disclaimer, using the
  site's own name (white-label sites never show Eleventh Press).
- **Privacy.** A suggester's email is never in any public page, feed or API.
  The saved list stays on the visitor's device.
- **Audit.** Every create, save, publish, verify, suspend, reject, archive,
  delete and starter load is written to the audit log (`KNOWLEDGE_DIRECTORY`).
- **Duplicates.** Same title, organiser and deadline (after tidying wording) =
  same fingerprint. Checkers are warned; suggestions are flagged.
- **Live listings can't be deleted**, only archived.

## Editorial policy (DRAFT: needs the owner's approval)

1. **Purpose.** List genuine opportunities that help people learn, research
   and grow, with a preference for free or funded ones.
2. **What we list.** Programmes run by identifiable organisations with an
   official page where people apply.
3. **What we don't list.** Anything that charges to apply without saying so,
   asks for payment details to "secure" a place, guarantees acceptance, has
   no identifiable organiser, or copies another organiser's branding. Paid
   placement is never accepted.
4. **Labels.**
   - *Officially verified*: every key fact checked against the organiser's
     own page, evidence link recorded, re-checked at least every 30 days.
   - *Source-listed*: taken from the organiser's official page or a trusted
     public source and reviewed by a person.
   - *Community-submitted*: suggested by the public, basic review only.
5. **Unknown facts** are shown as "Not stated by the organiser", never guessed.
6. **Corrections.** Reports are checked within 7 days (owner to confirm).
   A listing with a serious doubt is suspended at once while it's checked.
7. **Removal.** Rejected and archived listings leave the site; the record
   stays in the audit log.
8. **No endorsement.** Listing doesn't mean we endorse, accredit or guarantee
   an opportunity. We never charge to apply through the directory.

## Verification checklist (for checkers)

Open the organiser's own page (not a news site or aggregator), then confirm:

1. The official link opens the organiser's real site (check the address).
2. Organiser name matches the site.
3. Who can apply: countries (two-letter codes or WORLDWIDE).
4. Eligibility: level and main requirements, in plain words.
5. Dates: opening, deadline (and the organiser's time zone), or "rolling";
   event start and end for events.
6. Funding: type, what it covers, and the amount in the organiser's words.
7. How to apply: the steps.
8. Participation fee: yes (and how much) or no.
9. Paste the page you checked as the evidence link, then choose
   **Officially verified**. If you couldn't confirm everything, choose
   **Source-listed** instead.

Warning signs (reject or suspend): fee to apply that isn't on the official
site, requests for bank or card details, "guaranteed" places, look-alike web
addresses, no contact details.

## Open decisions for the owner

- Who checks listings, and how many hours a week.
- Approve or edit the editorial policy above (especially the 7-day corrections
  promise).
