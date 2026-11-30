"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Building2, Loader2 } from "lucide-react";

interface ProviderRow {
  id: string; type: "OIDC" | "SAML"; name: string; enabled: boolean; emailDomains: string; defaultRole: string; autoCreate: boolean; enforce: boolean;
  issuer: string | null; clientId: string | null; hasClientSecret: boolean; samlEntryPoint: string | null; samlIdpIssuer: string | null; hasSamlCert: boolean;
  hasScimToken: boolean; linkedAccounts: number; setup: { redirectUri?: string; metadataUrl?: string; entityId?: string; acsUrl?: string }; scimBaseUrl: string;
}

const EMPTY = { id: "", type: "OIDC" as "OIDC" | "SAML", name: "", emailDomains: "", defaultRole: "AUTHOR", autoCreate: true, enforce: false, enabled: false, issuer: "", clientId: "", clientSecret: "", samlEntryPoint: "", samlIdpIssuer: "", samlIdpCert: "" };

function Field({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <p className="text-xs">
      <span className="text-muted-foreground">{label}: </span>
      <code className="break-all font-mono">{value}</code>
    </p>
  );
}

/** Institutional sign-on (OIDC / SAML) and SCIM provisioning settings, inside Integrations. */
export function SsoSettings({ onSecret }: { onSecret: (s: { label: string; value: string; note: string }) => void }) {
  const [rows, setRows] = useState<ProviderRow[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    try {
      setRows((await apiFetch<{ providers: ProviderRow[] }>("/api/admin/sso")).providers);
    } catch (e: any) {
      toast.error(e.message || "Couldn't load sign-on settings");
    }
  }
  useEffect(() => {
    void Promise.resolve().then(load);
  }, []);

  async function post<T = any>(tag: string, body: Record<string, unknown>): Promise<T | null> {
    setBusy(tag);
    try {
      const r = await apiFetch<T>("/api/admin/sso", { method: "POST", body: JSON.stringify(body) });
      await load();
      return r;
    } catch (e: any) {
      toast.error(String(e.message || "Something went wrong").replace(/^\w+: /, ""));
      return null;
    } finally {
      setBusy(null);
    }
  }

  const edit = (p: ProviderRow) =>
    setForm({ ...EMPTY, id: p.id, type: p.type, name: p.name, emailDomains: p.emailDomains, defaultRole: p.defaultRole, autoCreate: p.autoCreate, enforce: p.enforce, enabled: p.enabled, issuer: p.issuer ?? "", clientId: p.clientId ?? "", samlEntryPoint: p.samlEntryPoint ?? "", samlIdpIssuer: p.samlIdpIssuer ?? "" });
  const editing = rows?.find((r) => r.id === form.id);

  return (
    <Card>
      <CardHeader className="pb-2">
        <h3 className="flex items-center gap-2 font-semibold"><Building2 className="h-4 w-4" /> Institutional sign-on</h3>
        <p className="text-sm text-muted-foreground">
          Let people sign in with their institution&apos;s own account (Microsoft Entra ID, Google Workspace, Okta, Shibboleth and others), using OpenID Connect or SAML. Accounts are only created or linked for addresses at your listed domains, and only on your site. Administrators always keep their password as a way back in.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {rows === null ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        ) : (
          rows.map((p) => (
            <div key={p.id} className="rounded-lg border border-border p-4 text-sm" data-testid="sso-provider">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{p.name}</p>
                <Badge variant="outline">{p.type}</Badge>
                <Badge variant={p.enabled ? "secondary" : "outline"}>{p.enabled ? "On" : "Off"}</Badge>
                {p.enforce && <Badge variant="outline">Required for {p.emailDomains}</Badge>}
                <span className="text-xs text-muted-foreground">{p.linkedAccounts} linked account{p.linkedAccounts === 1 ? "" : "s"}</span>
              </div>
              <div className="mt-2 space-y-1">
                <p className="text-xs font-medium">Give these to your IT team:</p>
                <Field label="Redirect URI" value={p.setup.redirectUri} />
                <Field label="SP entity ID / metadata" value={p.setup.metadataUrl} />
                <Field label="ACS (reply) URL" value={p.setup.acsUrl} />
                <Field label="SCIM base URL" value={p.scimBaseUrl} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => edit(p)}>Edit</Button>
                <Button size="sm" variant="outline" disabled={!!busy} onClick={async () => {
                  const r = await post<{ token: string; note: string }>(`scim-${p.id}`, { action: "scim_token", id: p.id });
                  if (r) onSecret({ label: "SCIM provisioning token", value: r.token, note: r.note });
                }}>{p.hasScimToken ? "Replace SCIM token" : "Create SCIM token"}</Button>
                {p.hasScimToken && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => post(`scimr-${p.id}`, { action: "scim_revoke", id: p.id })}>Revoke SCIM token</Button>}
                <Button size="sm" variant="outline" disabled={!!busy} onClick={() => confirm(`Remove “${p.name}”? People who use it will need their password (or a reset) to sign in.`) && post(`del-${p.id}`, { action: "delete", id: p.id })}>Remove</Button>
              </div>
            </div>
          ))
        )}

        <form
          className="space-y-3 rounded-lg border border-dashed border-border p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const { id, clientSecret, samlIdpCert, ...rest } = form;
            const r = await post("save", { action: "save", ...(id ? { id } : {}), ...rest, ...(clientSecret ? { clientSecret } : {}), ...(samlIdpCert ? { samlIdpCert } : {}) });
            if (r) {
              toast.success(id ? "Sign-on updated" : "Sign-on added. Give the details above to your IT team, test it, then switch it on.");
              setForm(EMPTY);
            }
          }}
        >
          <p className="text-sm font-medium">{form.id ? `Edit “${editing?.name ?? form.name}”` : "Add institutional sign-on"}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="sso-type">Protocol</Label>
              <select id="sso-type" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as "OIDC" | "SAML" })}>
                <option value="OIDC">OpenID Connect</option>
                <option value="SAML">SAML 2.0</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sso-name">Button name</Label>
              <Input id="sso-name" required minLength={2} maxLength={80} placeholder="e.g. University of Mindanao" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sso-domains">Email domains</Label>
              <Input id="sso-domains" required placeholder="university.edu, staff.university.edu" value={form.emailDomains} onChange={(e) => setForm({ ...form, emailDomains: e.target.value })} />
            </div>
          </div>
          {form.type === "OIDC" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="sso-issuer">Issuer URL</Label>
                <Input id="sso-issuer" placeholder="https://login.microsoftonline.com/<tenant>/v2.0" value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sso-client">Client ID</Label>
                <Input id="sso-client" value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sso-secret">Client secret{editing?.hasClientSecret ? " (leave empty to keep)" : ""}</Label>
                <Input id="sso-secret" type="password" autoComplete="off" value={form.clientSecret} onChange={(e) => setForm({ ...form, clientSecret: e.target.value })} />
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sso-entry">Identity provider sign-in (SSO) URL</Label>
                <Input id="sso-entry" placeholder="https://idp.university.edu/idp/profile/SAML2/Redirect/SSO" value={form.samlEntryPoint} onChange={(e) => setForm({ ...form, samlEntryPoint: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sso-idp">Identity provider entity ID</Label>
                <Input id="sso-idp" placeholder="https://idp.university.edu/idp/shibboleth" value={form.samlIdpIssuer} onChange={(e) => setForm({ ...form, samlIdpIssuer: e.target.value })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="sso-cert">Signing certificate (PEM){editing?.hasSamlCert ? " (leave empty to keep)" : ""}</Label>
                <Textarea id="sso-cert" rows={3} className="font-mono text-xs" placeholder="-----BEGIN CERTIFICATE-----" value={form.samlIdpCert} onChange={(e) => setForm({ ...form, samlIdpCert: e.target.value })} />
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-5 text-sm">
            <label className="flex items-center gap-2">
              New accounts get the role
              <select className="h-8 rounded-md border border-input bg-background px-2 text-sm" value={form.defaultRole} onChange={(e) => setForm({ ...form, defaultRole: e.target.value })}>
                <option value="READER">Reader</option>
                <option value="AUTHOR">Author</option>
                <option value="REVIEWER">Reviewer</option>
              </select>
            </label>
            <label className="flex items-center gap-2"><Switch checked={form.autoCreate} onCheckedChange={(v) => setForm({ ...form, autoCreate: v })} /> Create accounts on first sign-in</label>
            <label className="flex items-center gap-2"><Switch checked={form.enforce} onCheckedChange={(v) => setForm({ ...form, enforce: v })} /> Require it (no passwords for these domains)</label>
            <label className="flex items-center gap-2"><Switch checked={form.enabled} onCheckedChange={(v) => setForm({ ...form, enabled: v })} /> Switched on</label>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy === "save"}>{busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : form.id ? "Save changes" : "Add sign-on"}</Button>
            {form.id && <Button type="button" variant="ghost" onClick={() => setForm(EMPTY)}>Cancel</Button>}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
