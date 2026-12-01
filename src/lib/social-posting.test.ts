import { afterEach, describe, expect, test } from "bun:test";
import { composePost, configuredNetworks, graphemes, linkFacet, postToBluesky, postToMastodon } from "./social-posting";

const art = { id: "a1", title: "Microplastic Loads in Urban Stormwater Biofilters: A Six-City Comparative Audit", authors: ["Ana Cruz", "Ben Reyes", "Carla Santos"], doi: "10.5281/zenodo.123", url: "https://eleventhpress.com/article/a1", abstract: "We measured…" };
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("which networks are connected", () => {
  test("needs both values; Mastodon only over https", () => {
    expect(configuredNetworks({})).toEqual([]);
    expect(configuredNetworks({ BLUESKY_IDENTIFIER: "x.bsky.social", BLUESKY_APP_PASSWORD: "p" })).toEqual(["BLUESKY"]);
    expect(configuredNetworks({ MASTODON_INSTANCE: "http://m.example", MASTODON_ACCESS_TOKEN: "t" })).toEqual([]);
    expect(configuredNetworks({ MASTODON_INSTANCE: "https://mastodon.social", MASTODON_ACCESS_TOKEN: "t" })).toEqual(["MASTODON"]);
  });
});

describe("post text", () => {
  test("headline, byline and DOI link within the limit", () => {
    const { text, link } = composePost(art, 300);
    expect(link).toBe("https://doi.org/10.5281/zenodo.123");
    expect(text.startsWith("New article: Microplastic")).toBe(true);
    expect(text).toContain("by Ana Cruz et al.");
    expect(text).toContain(link);
    expect(graphemes(text)).toBeLessThanOrEqual(300);
  });
  test("very long titles are shortened, never the link", () => {
    const { text, link } = composePost({ ...art, title: "Ö".repeat(600) }, 300);
    expect(graphemes(text)).toBeLessThanOrEqual(300);
    expect(text).toContain("…");
    expect(text).toContain(link);
  });
  test("no DOI: the article page is used", () => {
    expect(composePost({ ...art, doi: null }, 500).link).toBe(art.url);
  });
  test("the Bluesky link facet points at the link's bytes", () => {
    const { text, link } = composePost({ ...art, title: "Ünïcödé title" }, 300);
    const [f] = linkFacet(text, link);
    expect(Buffer.from(text).subarray(f.index.byteStart, f.index.byteEnd).toString()).toBe(link);
  });
});

describe("sending", () => {
  test("Bluesky: signs in with the app password, then creates the post", async () => {
    const calls: { url: string; body: any; auth: string | null }[] = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)), auth: new Headers(init.headers).get("authorization") });
      const json = url.endsWith("createSession") ? { did: "did:plc:abc", accessJwt: "jwt", handle: "ep.bsky.social" } : { uri: "at://did:plc:abc/app.bsky.feed.post/3kxyz" };
      return new Response(JSON.stringify(json), { status: 200 });
    }) as typeof fetch;
    const out = await postToBluesky(art, { BLUESKY_IDENTIFIER: "ep.bsky.social", BLUESKY_APP_PASSWORD: "app-pass" });
    expect(calls[0]).toMatchObject({ url: "https://bsky.social/xrpc/com.atproto.server.createSession", body: { identifier: "ep.bsky.social", password: "app-pass" } });
    expect(calls[1].url).toBe("https://bsky.social/xrpc/com.atproto.repo.createRecord");
    expect(calls[1].auth).toBe("Bearer jwt");
    expect(calls[1].body).toMatchObject({ repo: "did:plc:abc", collection: "app.bsky.feed.post", record: { $type: "app.bsky.feed.post", embed: { external: { uri: "https://doi.org/10.5281/zenodo.123" } } } });
    expect(out.url).toBe("https://bsky.app/profile/ep.bsky.social/post/3kxyz");
  });
  test("Mastodon: one public status with an idempotency key", async () => {
    let seen: { url: string; body: any; headers: Headers } | null = null;
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      seen = { url, body: JSON.parse(String(init.body)), headers: new Headers(init.headers) };
      return new Response(JSON.stringify({ id: "1099", url: "https://mastodon.social/@ep/1099" }), { status: 200 });
    }) as typeof fetch;
    const out = await postToMastodon(art, { MASTODON_INSTANCE: "https://mastodon.social", MASTODON_ACCESS_TOKEN: "tok" });
    expect(seen!.url).toBe("https://mastodon.social/api/v1/statuses");
    expect(seen!.headers.get("authorization")).toBe("Bearer tok");
    expect(seen!.headers.get("idempotency-key")).toBe("ep-article-a1");
    expect(seen!.body).toMatchObject({ visibility: "public", language: "en" });
    expect(out).toEqual({ id: "1099", url: "https://mastodon.social/@ep/1099" });
  });
  test("an error from the network is reported, not swallowed", async () => {
    globalThis.fetch = (async () => new Response(JSON.stringify({ error: "AuthenticationRequired" }), { status: 401 })) as typeof fetch;
    await expect(postToBluesky(art, { BLUESKY_IDENTIFIER: "x", BLUESKY_APP_PASSWORD: "bad" })).rejects.toThrow("401 AuthenticationRequired");
  });
});
