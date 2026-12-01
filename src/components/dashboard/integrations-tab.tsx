"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Check, Copy, Download, KeyRound, Loader2, RefreshCw, Send, Trash2, Webhook } from "lucide-react";
import { SsoSettings } from "./sso-settings";
import { EVENT_LABELS, SCOPE_LABELS, type ApiScope, type WebhookEvent } from "@/lib/integrations-shared";

interface KeyRow { id: string; name: string; prefix: string; scopes: string; createdAt: string; lastUsedAt: string | null; expiresAt: string | null; revokedAt: string | null }
interface EndpointRow { id: string; url: string; description: string | null; events: string; active: boolean; consecutiveFailures: number; lastSuccessAt: string | null; lastFailureAt: string | null; disabledReason: string | null }
interface DeliveryRow { id: string; endpointId: string; event: string; status: string; attempts: number; responseStatus: number | null; error: string | null; createdAt: string; nextAttemptAt: string | null }
interface SocialRow { articleId: string; network: string; status: string; url: string | null; error: string | null; attempts: number; createdAt: string }
interface Data { scopes: ApiScope[]; events: WebhookEvent[]; keys: KeyRow[]; endpoints: EndpointRow[]; deliveries: DeliveryRow[]; social: { networks: string[]; recent: SocialRow[] } | null }

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—");

function CopyBox({ label, value, note }: { label: string; value: string; note: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/40" role="alert">
      <p className="font-medium">{label}</p>
      <div className="mt-2 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded bg-background px-2 py-1 font-mono text-xs">{value}</code>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            void navigator.clipboard.writeText(value);
            setDone(true);
          }}
        >
          {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          <span className="sr-only">Copy</span>
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

/**
 * Integrations: API keys for /api/v1, signed webhooks, and the audit-log
 * download. For tenant admins (their institution) and the platform admin.
 */
export function IntegrationsTab() {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [shown, setShown] = useState<{ label: string; value: string; note: string } | null>(null);
  const [keyForm, setKeyForm] = useState<{ name: string; scopes: ApiScope[]; days: string }>({ name: "", scopes: ["articles:read"], days: "365" });
  const [hookForm, setHookForm] = useState<{ url: string; description: string; events: WebhookEvent[] }>({ url: "", description: "", events: ["article.published"] });
  const [range, setRange] = useState({ since: "", until: "" });

  async function load() {
    try {
      setData(await apiFetch<Data>("/api/integrations"));
    } catch (e: any) {
      toast.error(e.message || "Couldn't load integrations");
    }
  }
  useEffect(() => {
    void Promise.resolve().then(load);
  }, []);

  async function act<T = any>(tag: string, body: Record<string, unknown>): Promise<T | null> {
    setBusy(tag);
    try {
      const res = await apiFetch<T>("/api/integrations", { method: "POST", body: JSON.stringify(body) });
      await load();
      return res;
    } catch (e: any) {
      toast.error(String(e.message || "Something went wrong").replace(/^\w+: /, ""));
      return null;
    } finally {
      setBusy(null);
    }
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading integrations…
      </div>
    );
  }

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const exportHref = `/api/integrations?export=audit.csv${range.since ? `&since=${range.since}` : ""}${range.until ? `&until=${range.until}` : ""}`;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold">Integrations</h2>
        <p className="text-sm text-muted-foreground">Connect your own systems: API keys for reading your data, webhooks that tell your systems when something changes, sign-in with your institution's accounts, and your audit log as a download.</p>
      </div>

      {shown && <CopyBox {...shown} />}

      {/* API keys */}
      <Card>
        <CardHeader className="pb-2">
          <h3 className="flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4" /> API keys</h3>
          <p className="text-sm text-muted-foreground">
            Send a key as <code className="font-mono text-xs">Authorization: Bearer ep_…</code> to <code className="font-mono text-xs">/api/v1/articles</code>, <code className="font-mono text-xs">/api/v1/audit-log</code> or <code className="font-mono text-xs">/api/v1/me</code>. Each key only sees your institution. Keys are shown once; we keep only a fingerprint.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end"
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await act<{ key: string }>("key", { action: "create_key", name: keyForm.name, scopes: keyForm.scopes, ...(keyForm.days ? { expiresInDays: Number(keyForm.days) } : {}) });
              if (res) {
                setShown({ label: `New key “${keyForm.name}”`, value: res.key, note: "Copy it now and store it in your system's secret settings. It will not be shown again." });
                setKeyForm({ ...keyForm, name: "" });
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="key-name">Key name</Label>
              <Input id="key-name" required minLength={2} maxLength={80} placeholder="e.g. Library repository sync" value={keyForm.name} onChange={(e) => setKeyForm({ ...keyForm, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="key-days">Expires after</Label>
              <select id="key-days" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={keyForm.days} onChange={(e) => setKeyForm({ ...keyForm, days: e.target.value })}>
                <option value="90">90 days</option>
                <option value="365">1 year</option>
                <option value="730">2 years</option>
                <option value="">Never</option>
              </select>
            </div>
            <Button type="submit" disabled={busy === "key" || keyForm.scopes.length === 0}>{busy === "key" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create key"}</Button>
            <fieldset className="sm:col-span-3">
              <legend className="mb-1 text-sm font-medium">Permissions</legend>
              <div className="flex flex-wrap gap-4">
                {data.scopes.map((s) => (
                  <label key={s} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={keyForm.scopes.includes(s)} onCheckedChange={() => setKeyForm({ ...keyForm, scopes: toggle(keyForm.scopes, s) })} />
                    {SCOPE_LABELS[s]}
                  </label>
                ))}
              </div>
            </fieldset>
          </form>

          {data.keys.length === 0 ? (
            <p className="text-sm text-muted-foreground">No keys yet.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {data.keys.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{k.name} <code className="ml-1 font-mono text-xs text-muted-foreground">ep_{k.prefix}_…</code></p>
                    <p className="text-xs text-muted-foreground">{k.scopes.split(" ").join(", ")} · created {when(k.createdAt)} · last used {when(k.lastUsedAt)}{k.expiresAt ? ` · expires ${when(k.expiresAt)}` : ""}</p>
                  </div>
                  {k.revokedAt ? (
                    <Badge variant="secondary">Revoked</Badge>
                  ) : (
                    <Button size="sm" variant="outline" disabled={busy === `rk-${k.id}`} onClick={() => confirm(`Revoke “${k.name}”? Systems using it will stop working at once.`) && act(`rk-${k.id}`, { action: "revoke_key", id: k.id })}>
                      Revoke
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Webhooks */}
      <Card>
        <CardHeader className="pb-2">
          <h3 className="flex items-center gap-2 font-semibold"><Webhook className="h-4 w-4" /> Webhooks</h3>
          <p className="text-sm text-muted-foreground">
            We send a signed JSON message to your https address when something happens. Check the <code className="font-mono text-xs">Eleventh-Press-Signature</code> header with your signing secret. Failed messages are retried with growing gaps for up to a day or more.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await act<{ secret: string }>("hook", { action: "create_endpoint", url: hookForm.url, description: hookForm.description || undefined, events: hookForm.events });
              if (res) {
                setShown({ label: "Signing secret for the new webhook", value: res.secret, note: "Store it with your receiving system. You can show it again or replace it later." });
                setHookForm({ ...hookForm, url: "", description: "" });
              }
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="hook-url">Address (https)</Label>
                <Input id="hook-url" type="url" required placeholder="https://your-system.example.org/hooks/eleventh-press" value={hookForm.url} onChange={(e) => setHookForm({ ...hookForm, url: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hook-desc">Description (optional)</Label>
                <Input id="hook-desc" maxLength={200} placeholder="e.g. Repository deposit" value={hookForm.description} onChange={(e) => setHookForm({ ...hookForm, description: e.target.value })} />
              </div>
            </div>
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Send me</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {data.events.map((ev) => (
                  <label key={ev} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={hookForm.events.includes(ev)} onCheckedChange={() => setHookForm({ ...hookForm, events: toggle(hookForm.events, ev) })} />
                    {EVENT_LABELS[ev]}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button type="submit" disabled={busy === "hook" || hookForm.events.length === 0}>{busy === "hook" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add webhook"}</Button>
          </form>

          {data.endpoints.map((ep) => (
            <div key={ep.id} className="rounded-lg border border-border p-4 text-sm" data-testid="webhook-endpoint">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="break-all font-medium">{ep.url}</p>
                  <p className="text-xs text-muted-foreground">
                    {ep.description ? `${ep.description} · ` : ""}last success {when(ep.lastSuccessAt)}
                    {ep.consecutiveFailures ? ` · ${ep.consecutiveFailures} failure${ep.consecutiveFailures === 1 ? "" : "s"} in a row` : ""}
                  </p>
                  {ep.disabledReason && <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">{ep.disabledReason}. Fix the receiving system, then switch it back on.</p>}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {ep.events.split(" ").map((e) => <Badge key={e} variant="outline" className="text-[11px]">{e}</Badge>)}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <Switch checked={ep.active} onCheckedChange={(v) => act(`on-${ep.id}`, { action: "update_endpoint", id: ep.id, active: v })} aria-label="Webhook switched on" />
                  {ep.active ? "On" : "Off"}
                </label>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={!!busy} onClick={async () => {
                  const r = await act<{ delivered: boolean; status: number | null; error: string | null }>(`t-${ep.id}`, { action: "send_test", id: ep.id });
                  if (r) r.delivered ? toast.success(`Test delivered (HTTP ${r.status})`) : toast.error(`Test not delivered: ${r.error ?? "no answer"}`);
                }}>
                  <Send className="h-3.5 w-3.5" /> Send test
                </Button>
                <Button size="sm" variant="outline" disabled={!!busy} onClick={async () => {
                  const r = await act<{ secret: string }>(`s-${ep.id}`, { action: "reveal_secret", id: ep.id });
                  if (r) setShown({ label: "Signing secret", value: r.secret, note: "Viewing a secret is recorded in the audit log." });
                }}>Show secret</Button>
                <Button size="sm" variant="outline" disabled={!!busy} onClick={async () => {
                  if (!confirm("Replace the signing secret? Messages will be signed with the new one at once, so update your receiving system straight away.")) return;
                  const r = await act<{ secret: string }>(`r-${ep.id}`, { action: "rotate_secret", id: ep.id });
                  if (r) setShown({ label: "New signing secret", value: r.secret, note: "The old secret no longer works." });
                }}><RefreshCw className="h-3.5 w-3.5" /> Replace secret</Button>
                <Button size="sm" variant="outline" disabled={!!busy} onClick={() => confirm("Delete this webhook and its delivery history?") && act(`d-${ep.id}`, { action: "delete_endpoint", id: ep.id })}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </Button>
              </div>
            </div>
          ))}

          {data.deliveries.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold">Recent deliveries</h4>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <caption className="sr-only">The last 50 webhook deliveries</caption>
                  <thead className="border-b border-border text-muted-foreground">
                    <tr><th scope="col" className="p-2 font-medium">Event</th><th scope="col" className="p-2 font-medium">Status</th><th scope="col" className="p-2 font-medium">Tries</th><th scope="col" className="p-2 font-medium">Sent</th><th scope="col" className="p-2 font-medium"><span className="sr-only">Action</span></th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.deliveries.map((d) => (
                      <tr key={d.id}>
                        <td className="p-2 font-mono">{d.event}</td>
                        <td className="p-2">
                          <Badge variant={d.status === "DELIVERED" ? "secondary" : d.status === "FAILED" ? "destructive" : "outline"}>{d.status === "PENDING" ? "Waiting to retry" : d.status === "DELIVERED" ? "Delivered" : "Failed"}</Badge>
                          {d.error && <span className="ml-2 text-muted-foreground">{d.error}</span>}
                        </td>
                        <td className="p-2">{d.attempts}</td>
                        <td className="p-2">{when(d.createdAt)}</td>
                        <td className="p-2 text-right">
                          {d.status !== "DELIVERED" && (
                            <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act(`re-${d.id}`, { action: "retry", deliveryId: d.id })}>Retry now</Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <SsoSettings onSecret={setShown} />

      {data.social && (
        <Card data-testid="social-posting">
          <CardHeader className="pb-2">
            <h3 className="flex items-center gap-2 font-semibold"><Send className="h-4 w-4" /> Automatic social posts</h3>
            <p className="text-sm text-muted-foreground">
              When an article in the platform&apos;s own journals is published, a short post with its title, authors and DOI link goes to the connected accounts (once per article; failed posts are retried daily, up to 3 times).
            </p>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex flex-wrap gap-2">
              {["BLUESKY", "MASTODON"].map((n) => (
                <Badge key={n} variant={data.social!.networks.includes(n) ? "secondary" : "outline"}>
                  {n === "BLUESKY" ? "Bluesky" : "Mastodon"}: {data.social!.networks.includes(n) ? "connected" : "not connected"}
                </Badge>
              ))}
            </div>
            {data.social.networks.length < 2 && (
              <p className="text-xs text-muted-foreground">
                To connect: Bluesky needs <code className="font-mono">BLUESKY_IDENTIFIER</code> and an app password in <code className="font-mono">BLUESKY_APP_PASSWORD</code>; Mastodon needs <code className="font-mono">MASTODON_INSTANCE</code> and an access token with only the write:statuses permission in <code className="font-mono">MASTODON_ACCESS_TOKEN</code>. Add them in the hosting settings (Production) and redeploy.
              </p>
            )}
            {data.social.recent.length > 0 && (
              <ul className="divide-y divide-border rounded-lg border border-border text-xs">
                {data.social.recent.map((r) => (
                  <li key={`${r.articleId}-${r.network}`} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <Badge variant={r.status === "POSTED" ? "secondary" : "destructive"}>{r.network === "BLUESKY" ? "Bluesky" : "Mastodon"} · {r.status === "POSTED" ? "posted" : `failed (${r.attempts} tries)`}</Badge>
                    <span className="text-muted-foreground">{when(r.createdAt)}</span>
                    {r.url && <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">View post ↗</a>}
                    {r.error && <span className="text-muted-foreground">{r.error}</span>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Audit export */}
      <Card>
        <CardHeader className="pb-2">
          <h3 className="flex items-center gap-2 font-semibold"><Download className="h-4 w-4" /> Audit log</h3>
          <p className="text-sm text-muted-foreground">Download your institution&apos;s audit log as a spreadsheet (CSV, up to 10,000 rows, newest first), or read it from <code className="font-mono text-xs">/api/v1/audit-log</code> with a key that has the audit permission. Each download is itself recorded.</p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="audit-since">From (optional)</Label>
            <Input id="audit-since" type="date" value={range.since} onChange={(e) => setRange({ ...range, since: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-until">Until (optional)</Label>
            <Input id="audit-until" type="date" value={range.until} onChange={(e) => setRange({ ...range, until: e.target.value })} />
          </div>
          <Button asChild variant="outline">
            <a href={exportHref} download>
              <Download className="h-4 w-4" /> Download CSV
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
