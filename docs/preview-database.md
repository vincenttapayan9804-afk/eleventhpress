# Separate database for preview deployments

## Why

Every branch pushed to GitHub gets a preview deployment. Until 30 November 2026
those builds ran `prisma db push` and the maintenance steps against the **live**
database, so an unmerged branch could change the live schema. That is now
blocked in code (`scripts/build-db.ts`): a preview build only generates the
Prisma client and never writes during the build.

Preview deployments still **read and write the live database while people use
them**, because they share its connection settings. The steps below give them
their own database. They are done in the Vercel and database dashboards, not in
code.

## Steps (about 15 minutes)

1. **Make a preview database.** In the database provider's console, create a
   branch of the live database (a copy that does not affect it), for example
   named `preview`. Copy its two connection strings: pooled and direct.
2. **Point previews at it.** In Vercel → Project → Settings → Environment
   Variables, edit `POSTGRES_PRISMA_URL` and `POSTGRES_URL_NON_POOLING`:
   untick **Preview** on the existing (live) values, then add new values with
   only **Preview** ticked, using the preview database's strings. Leave
   Production untouched.
3. **Allow previews to update their own database.** Add
   `PREVIEW_DB_ISOLATED` = `1`, with only **Preview** ticked.
4. **Check.** Push any branch. The build log should say
   `[build-db] preview build with its own database: schema push and maintenance`.
   Open the preview and confirm it does not show anything created on the live
   site after the branch was made.
5. **Record it.** In Compliance → Records, note the change on the supplier
   record for the database, and tell me so the Trust page and the STAR answers
   can be updated.

Never put the live connection strings back on Preview while
`PREVIEW_DB_ISOLATED=1` is set: preview builds would then push their schema to
the live database again.

## First restore drill

Follow "Database restore" and "Restore drill" in `docs/incident-response.md`,
restoring to a **new branch**, never over the live database. Time it from start
to a verified sign-in on a preview pointed at the restored branch, then record
it in Compliance → Records → Exercise (type: restore drill) with the time taken.
The recovery target is 4 hours or less.
