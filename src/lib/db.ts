import { PrismaClient } from '@prisma/client'
import { encryptUserFields, decryptUserFields } from './field-encryption'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Force a fresh client if the schema version has changed (cache-busting)
const SCHEMA_VERSION = "v6-field-encryption";
const cachedVersion = (globalForPrisma as any).__epipSchemaVersion;
if (cachedVersion !== SCHEMA_VERSION) {
  if (globalForPrisma.prisma) {
    try { globalForPrisma.prisma.$disconnect(); } catch {}
  }
  globalForPrisma.prisma = undefined;
  (globalForPrisma as any).__epipSchemaVersion = SCHEMA_VERSION;
}

// Without an explicit connection_limit, Prisma defaults to
// num_physical_cpus * 2 + 1 connections PER PrismaClient instance. On
// Vercel, every concurrent serverless invocation gets its own instance (and
// thus its own pool), so under real concurrency this multiplies fast and
// exhausts Postgres — that's the root cause behind
// "Timed out fetching a new connection from the connection pool" seen in
// production. Capping each instance to a small pool relies on
// POSTGRES_PRISMA_URL already being Vercel's pooled (PgBouncer-backed)
// connection string, not the direct one — the pooler is what makes many
// small per-instance pools safe to fan out from many function instances.
function pooledDatasourceUrl(): string | undefined {
  const base = process.env.POSTGRES_PRISMA_URL;
  if (!base) return undefined;
  const url = new URL(base);
  if (!url.searchParams.has("connection_limit")) {
    url.searchParams.set("connection_limit", process.env.PRISMA_CONNECTION_LIMIT || "3");
  }
  if (!url.searchParams.has("pool_timeout")) {
    url.searchParams.set("pool_timeout", "10");
  }
  return url.toString();
}

const rawClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['warn', 'error'],
    datasourceUrl: pooledDatasourceUrl(),
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = rawClient

/** The client without the extensions below, for code that runs inside them (webhooks). */
export const rawDb = rawClient

/**
 * Field-level encryption for User's OAuth token columns
 * (src/lib/field-encryption.ts) — transparent to every existing call
 * site: reads decrypt, writes encrypt, and rows written before this
 * feature shipped keep reading back as plaintext unchanged. Applied via
 * a Prisma Client Extension rather than touching each of the ~6 call
 * sites that read/write these fields individually, so no route code
 * needed to change.
 */
const baseDb = rawClient.$extends({
  name: 'field-encryption',
  query: {
    user: {
      async create({ args, query }) {
        encryptUserFields(args.data)
        return decryptUserFields(await query(args))
      },
      async update({ args, query }) {
        encryptUserFields(args.data)
        return decryptUserFields(await query(args))
      },
      async updateMany({ args, query }) {
        encryptUserFields(args.data)
        return query(args)
      },
      async findUnique({ args, query }) {
        return decryptUserFields(await query(args))
      },
      async findFirst({ args, query }) {
        return decryptUserFields(await query(args))
      },
      async findMany({ args, query }) {
        const results = await query(args)
        return results.map((r) => decryptUserFields(r))
      },
    },
  },
}).$extends({
  name: 'audit-log-tenant-tagging',
  query: {
    auditLog: {
      /**
       * Whitelabel Phase 7 — every one of the ~46 `db.auditLog.create(...)`
       * call sites across the app writes a plain `{ userId, action,
       * entityType, entityId, articleId?, metadata? }` shape with no
       * tenant awareness at all. Rather than touch every one of those
       * sites (each a different route/job file, high risk of drift or a
       * missed case), this extension derives `tenantId` transparently at
       * the query layer — same technique field-encryption uses above for
       * User. A call site that ever does pass `tenantId` explicitly wins;
       * this only fills in what's missing.
       */
      async create({ args, query }) {
        const data = args.data as { tenantId?: string | null; articleId?: string | null; userId?: string | null };
        if (data.tenantId === undefined) {
          data.tenantId = await resolveAuditTenantId(data.articleId, data.userId)
        }
        return query(args)
      },
    },
  },
})

/**
 * Enterprise webhooks (src/lib/webhooks.ts): an article whose status changes
 * through db.article.create/update sends the matching event to the tenant's
 * subscribed endpoints. Done here, like the audit tenant tagging above, so no
 * route has to remember to call it. updateMany is not covered (it has no
 * single article); no route changes article status that way today.
 */
export const db = baseDb.$extends({
  name: 'article-webhook-events',
  query: {
    article: {
      async update({ args, query }) {
        const next = (args.data as { status?: unknown }).status
        if (typeof next !== 'string') return query(args)
        const before = await rawClient.article.findUnique({ where: args.where, select: { id: true, status: true } }).catch(() => null)
        const result = await query(args)
        if (before && before.status !== next) {
          const { emitArticleEvent } = await import('./webhooks')
          await emitArticleEvent(before.id, next)
          if (next === 'PUBLISHED') scheduleSocialPost(before.id)
        }
        return result
      },
      async create({ args, query }) {
        const result = await query(args)
        const status = (args.data as { status?: unknown }).status
        const id = (result as { id?: string }).id
        if (typeof status === 'string' && id) {
          const { emitArticleEvent } = await import('./webhooks')
          await emitArticleEvent(id, status)
        }
        return result
      },
    },
  },
})

/** Posts a newly published article to the connected social accounts, after the response (or straight away outside a request). */
function scheduleSocialPost(articleId: string) {
  const run = () => import('./social-posting').then((m) => m.postPublishedArticle(articleId)).catch((e) => console.error('[social] could not post', e))
  import('next/server')
    .then(({ after }) => {
      try {
        after(run)
      } catch {
        void run()
      }
    })
    .catch(() => void run())
}

async function resolveAuditTenantId(articleId?: string | null, userId?: string | null): Promise<string | null> {
  if (articleId) {
    const article = await rawClient.article.findUnique({
      where: { id: articleId },
      select: { journal: { select: { tenantId: true } } },
    })
    if (article?.journal.tenantId) return article.journal.tenantId
  }
  if (userId) {
    const user = await rawClient.user.findUnique({ where: { id: userId }, select: { tenantId: true } })
    if (user?.tenantId) return user.tenantId
  }
  return null
}
