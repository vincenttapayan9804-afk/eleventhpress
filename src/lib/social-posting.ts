/**
 * Automatic posts to Bluesky and Mastodon when an article on the platform's
 * own journals is published. Off until the accounts are connected in the
 * hosting settings:
 *   BLUESKY_IDENTIFIER (handle, e.g. eleventhpress.bsky.social), BLUESKY_APP_PASSWORD
 *     (an app password, never the account password), optional BLUESKY_SERVICE
 *   MASTODON_INSTANCE (e.g. https://mastodon.social), MASTODON_ACCESS_TOKEN
 *     (an application token with the write:statuses scope only)
 * Each article is posted at most once per network (SocialPost table); failed
 * posts are retried by the daily maintenance run, up to 3 times.
 */

export const NETWORKS = ["BLUESKY", "MASTODON"] as const;
export type Network = (typeof NETWORKS)[number];
export const MAX_ATTEMPTS = 3;

export function configuredNetworks(env: Record<string, string | undefined> = process.env): Network[] {
  const out: Network[] = [];
  if (env.BLUESKY_IDENTIFIER && env.BLUESKY_APP_PASSWORD) out.push("BLUESKY");
  if (env.MASTODON_INSTANCE && env.MASTODON_ACCESS_TOKEN && /^https:\/\//.test(env.MASTODON_INSTANCE)) out.push("MASTODON");
  return out;
}

export interface PostArticle {
  id: string;
  title: string;
  authors: string[];
  doi: string | null;
  url: string;
  abstract?: string;
}

/** Counts user-perceived characters (Bluesky's limit is 300 graphemes). */
export function graphemes(s: string): number {
  const Seg = (Intl as any).Segmenter;
  return Seg ? [...new Seg("en", { granularity: "grapheme" }).segment(s)].length : [...s].length;
}

function shorten(s: string, max: number): string {
  if (graphemes(s) <= max) return s;
  const Seg = (Intl as any).Segmenter;
  const parts: string[] = Seg ? [...new Seg("en", { granularity: "grapheme" }).segment(s)].map((x: { segment: string }) => x.segment) : [...s];
  return parts.slice(0, Math.max(0, max - 1)).join("").trimEnd() + "…";
}

function byline(authors: string[]): string {
  const a = authors.filter(Boolean);
  if (!a.length) return "";
  return a.length === 1 ? a[0] : a.length === 2 ? `${a[0]} and ${a[1]}` : `${a[0]} et al.`;
}

/** The post text: headline, authors, link. Fits Bluesky (300) and Mastodon (500). */
export function composePost(a: PostArticle, limit: number): { text: string; link: string } {
  const link = a.doi ? `https://doi.org/${a.doi}` : a.url;
  const by = byline(a.authors);
  const tail = `${by ? `\nby ${by}` : ""}\n\n${link}\n#OpenAccess #PeerReviewed`;
  const head = "New article: ";
  const room = limit - graphemes(head) - graphemes(tail);
  return { text: `${head}${shorten(a.title, Math.max(20, room))}${tail}`, link };
}

/** Bluesky needs the link marked up as a "facet" with byte offsets. */
export function linkFacet(text: string, link: string) {
  const start = Buffer.byteLength(text.slice(0, text.indexOf(link)), "utf8");
  return [{ index: { byteStart: start, byteEnd: start + Buffer.byteLength(link, "utf8") }, features: [{ $type: "app.bsky.richtext.facet#link", uri: link }] }];
}

async function postJson(url: string, body: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-JSON error page
  }
  if (!res.ok) throw new Error(`${res.status} ${json?.error ?? json?.message ?? text.slice(0, 120)}`.trim());
  return json;
}

export async function postToBluesky(a: PostArticle, env: Record<string, string | undefined> = process.env): Promise<{ id: string; url: string }> {
  const service = (env.BLUESKY_SERVICE || "https://bsky.social").replace(/\/+$/, "");
  const session = await postJson(`${service}/xrpc/com.atproto.server.createSession`, { identifier: env.BLUESKY_IDENTIFIER, password: env.BLUESKY_APP_PASSWORD });
  const { text, link } = composePost(a, 300);
  const record = {
    $type: "app.bsky.feed.post",
    text,
    createdAt: new Date().toISOString(),
    langs: ["en"],
    facets: linkFacet(text, link),
    embed: { $type: "app.bsky.embed.external", external: { uri: link, title: a.title.slice(0, 300), description: (a.abstract ?? "").slice(0, 300) } },
  };
  const out = await postJson(`${service}/xrpc/com.atproto.repo.createRecord`, { repo: session.did, collection: "app.bsky.feed.post", record }, { authorization: `Bearer ${session.accessJwt}` });
  const rkey = String(out.uri ?? "").split("/").pop();
  return { id: out.uri, url: `https://bsky.app/profile/${session.handle ?? env.BLUESKY_IDENTIFIER}/post/${rkey}` };
}

export async function postToMastodon(a: PostArticle, env: Record<string, string | undefined> = process.env): Promise<{ id: string; url: string }> {
  const instance = env.MASTODON_INSTANCE!.replace(/\/+$/, "");
  const { text } = composePost(a, 500);
  const out = await postJson(`${instance}/api/v1/statuses`, { status: text, visibility: "public", language: "en" }, { authorization: `Bearer ${env.MASTODON_ACCESS_TOKEN}`, "idempotency-key": `ep-article-${a.id}` });
  return { id: String(out.id), url: String(out.url ?? "") };
}

/** Posts one article to every connected network it hasn't been posted to yet. Never throws. */
export async function postPublishedArticle(articleId: string): Promise<{ posted: Network[]; failed: Network[] }> {
  const result = { posted: [] as Network[], failed: [] as Network[] };
  const networks = configuredNetworks();
  if (!networks.length) return result;
  try {
    const { rawDb } = await import("./db");
    const { APP_BASE_URL } = await import("./site");
    const { parseAuthors } = await import("./article");
    const art = await rawDb.article.findUnique({ where: { id: articleId }, select: { id: true, title: true, status: true, doi: true, authors: true, abstract: true, journal: { select: { tenantId: true } } } });
    if (!art || art.status !== "PUBLISHED") return result;
    // Only the platform's own journals: these are Eleventh Press's accounts, not the portals'.
    if (art.journal.tenantId) {
      const t = await rawDb.tenant.findUnique({ where: { id: art.journal.tenantId }, select: { isPlatform: true } });
      if (!t?.isPlatform) return result;
    }
    const input: PostArticle = { id: art.id, title: art.title, doi: art.doi, url: `${APP_BASE_URL}/article/${art.id}`, abstract: art.abstract, authors: parseAuthors(art.authors).map((x) => x.name) };
    for (const network of networks) {
      const prior = await rawDb.socialPost.findUnique({ where: { articleId_network: { articleId: art.id, network } } });
      if (prior && (prior.status === "POSTED" || prior.attempts >= MAX_ATTEMPTS)) continue;
      try {
        const done = network === "BLUESKY" ? await postToBluesky(input) : await postToMastodon(input);
        await rawDb.socialPost.upsert({
          where: { articleId_network: { articleId: art.id, network } },
          create: { articleId: art.id, network, status: "POSTED", attempts: 1, remoteId: done.id, url: done.url, postedAt: new Date() },
          update: { status: "POSTED", attempts: { increment: 1 }, remoteId: done.id, url: done.url, postedAt: new Date(), error: null },
        });
        result.posted.push(network);
      } catch (e) {
        const error = (e instanceof Error ? e.message : String(e)).slice(0, 300);
        await rawDb.socialPost.upsert({
          where: { articleId_network: { articleId: art.id, network } },
          create: { articleId: art.id, network, status: "FAILED", attempts: 1, error },
          update: { status: "FAILED", attempts: { increment: 1 }, error },
        });
        result.failed.push(network);
      }
    }
  } catch (e) {
    console.error("[social] posting failed", e);
  }
  return result;
}

/** Daily retry of failed posts (up to MAX_ATTEMPTS each). */
export async function retryFailedSocialPosts(): Promise<{ retried: number }> {
  if (!configuredNetworks().length) return { retried: 0 };
  const { rawDb } = await import("./db");
  const rows = await rawDb.socialPost.findMany({ where: { status: "FAILED", attempts: { lt: MAX_ATTEMPTS } }, select: { articleId: true }, distinct: ["articleId"], take: 50 });
  for (const r of rows) await postPublishedArticle(r.articleId);
  return { retried: rows.length };
}
