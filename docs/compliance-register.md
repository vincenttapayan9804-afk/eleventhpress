# Compliance Register

Private area for the platform owner (SUPER_ADMIN, platform site only):
Dashboard → Platform Administration → **Compliance Register**.

It holds the records behind the Trust page and the CSA STAR self-assessments:

- **Policy Library** — 19 starting drafts (`src/lib/compliance-policy-drafts.ts`),
  loaded on request as DRAFTs. A policy is adopted only by the owner, and only
  when no `[CONFIRM: …]` note is left in its text (checked on screen and on the
  server). Adopting dates it and sets the next review (default 12 months).
  Recording a review is the owner's own act; the register never creates one.
- **Devices** — one checklist per laptop/phone used for platform work.
- **Reminders** — a weekly in-app/email nudge from `/api/cron/sweep-all`
  when a review or device check is due within 30 days or overdue.

Public side: `GET /api/trust/register` feeds the Trust page's "Policy register".
It returns titles, versions and dates of **adopted, public** policies only —
never a draft, a policy's text, or anything about devices. An overdue review is
shown as overdue.

Every change is written to the audit log (`entityType: COMPLIANCE`).

Each draft lists the STAR question IDs (`covers`) whose answer relies on it, for
the yearly STAR refresh. Later phases add the risk, supplier, key, exercise,
incident and AI registers to the same area.

## Phase 2: records, suppliers, keys, access reviews and exercises

One generic table (`ComplianceRecord`) holds six kinds. Field definitions live in `src/lib/compliance-records.ts`; starting records in `src/lib/compliance-record-seeds.ts`.

| Kind | What it is | How it is dated |
| --- | --- | --- |
| Risk | The risk register | Owner confirms, then records a review each year |
| Assessment | DPIA, AI impact assessment, threat model | Same |
| Supplier | Outside services that handle data | Same. A confirmed supplier the owner marks public appears on the Trust page as a sub-processor (name, purpose, data, place only) |
| Key | Key and secret inventory (names only, never values) | "Record rotation" |
| Access review | Yearly check of who holds an administrator or editor role. A button loads the live list | Entered with the date it was done; cannot be edited afterwards |
| Exercise | Restore drill, incident walk-through | Entered with the date it was done; cannot be edited afterwards |

Rules:
- Starting records load as drafts and cannot be confirmed while any `[CONFIRM: …]` note or required field is open (checked on screen and on the server).
- Editing a confirmed record sends it back to draft until the owner confirms the new wording.
- Only the latest access review and the latest exercise of each type count for "is it due". Reminders for them start once at least one policy is adopted.
- "Adopt all ready policies" adopts every draft with no open notes in one owner act, each dated, recorded as a review and written to the audit log. Drafts with notes are skipped.
- Not built yet: automatic re-encryption when the field-encryption key changes (the plan is that people reconnect linked accounts) and role grants that expire by themselves.

## Phase 3: incidents, alerts, AI guards and model checksums

No new database tables. Everything below is honest about what it does and does not do.

- **Incident register** (`INCIDENT` kind in `ComplianceRecord`). Logged once resolved, with the date it was noticed, severity, what happened, who was affected and what changed. The resolved date cannot be earlier than the noticed date or in the future. Entries cannot be edited. The page shows the count, the count by severity, and the average days to resolve. There is no yearly reminder: incidents are logged when they happen.
- **Daily anomaly alerts** (`src/lib/security-alerts.ts`, run from `/api/cron/sweep-all`). Fixed, count-based rules over the last 24 hours of the audit log: 25 failed sign-ins, 8 against one account, 10 password-reset requests, any role change, 5 deletions, 10 flagged AI requests. The platform owner gets one in-app (and, by preference, email) notice a day at most. It sends counts only, never addresses. It does not block anything or learn a baseline.
- **AI guard and usage log** (`src/lib/ai-guard.ts`, wrapped around `chatJSON` and `streamChat`). Inputs are checked for common prompt-injection phrases. A hit is logged (`AI_INPUT_FLAGGED`) and the model is told to treat the text as material, not instructions; it is never blocked, because real manuscripts can quote these phrases. Replies are checked for secret-looking strings and for repeating the instructions, and flagged (`AI_OUTPUT_FLAGGED`). Each call writes one `AI_CALL` entry with provider, model, timing and sizes. **The text of questions and answers is not in this log.** The pattern list covers common wording only; it is a safety net, not a guarantee.
- **Model checksums** (`models.lock.json`, `src/lib/model-integrity.ts`, `scripts/pin-models.ts`, `scripts/verify-models.ts`). The lock file ships empty: no model is pinned yet, and nothing here invents a hash. After the embedding model first downloads on a machine you trust, run `bun scripts/pin-models.ts Xenova/all-MiniLM-L6-v2 <folder with the model files> <revision note>` and commit the lock file. From then on, the embedding model is used only if its files match; otherwise the platform falls back to the built-in hashed vectors and logs why. The speech model (Kokoro) is covered the same way: pin it with `bun scripts/pin-models.ts onnx-community/Kokoro-82M-v1.0-ONNX <folder> <revision note>`. If a pinned speech model does not match, narration reports it as unavailable rather than using it.
- **Still needs you (not code):** separate preview and production databases (a Vercel and database dashboard change); the first real restore drill and incident walk-through; a paid penetration test.

## Phase 4 hardening

- **Temporary role grants** (`src/lib/role-expiry.ts`). When an admin gives a role with special access, they can choose "7 days", "30 days", "90 days" or "1 year" (API: `expiresInDays`, 1 to 365). The account remembers the role it had before. The daily job puts it back on that role, signs it out everywhere so the old role stops working at once, records `ROLE_EXPIRED` in the audit log and tells the person. Nothing expires unless asked: a normal role change stays permanent and clears any pending timer. Reader and Author cannot be given a time limit.
- **Changing the field-encryption key without losing data** (`src/lib/field-key-rotation.ts`). To rotate: (1) set `FIELD_ENCRYPTION_KEY_PREVIOUS` to the old key, (2) set `FIELD_ENCRYPTION_KEY` to a new 64-character hex key, (3) deploy. Old values keep working, and the daily job re-seals every stored account token (and any old plaintext one) with the new key and records `FIELD_KEYS_REENCRYPTED` with counts only. (4) When a later run reports nothing re-encrypted and nothing unreadable, remove the old key. A value no key can open is left as it is and counted, never overwritten.

## One-time adoption of the starting policies (28 November 2026)

At the platform owner's written instruction, `scripts/adopt-ready-policies.ts` adopts every ready policy draft once, during the first production deploy after it is merged. It runs only on production (`VERCEL_ENV=production`, see `productionOnly` in `scripts/build-maintenance.ts`), because preview builds share the production database. It follows the same rules as the "Adopt all ready policies" button: drafts with an open `[CONFIRM: …]` note are never adopted, and policies the owner has adopted, retired or edited are left alone. Unedited drafts are first brought up to the latest text. Each adoption is recorded under the owner's account with a review note saying how it was made.

The platform owner is a super admin with no tenant or in the platform's own tenant (`PLATFORM_OWNER_WHERE`). Daily security alerts and compliance reminders use the same rule; before this they looked only for accounts with no tenant, which matches nobody on the live site.
