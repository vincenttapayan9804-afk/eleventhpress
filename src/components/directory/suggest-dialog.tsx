"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DIRECTORY_AREAS } from "@/lib/knowledge-directory";

const selectCls =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30";

/** Public "Suggest an opportunity" form. Lands as an unpublished Community-submitted draft. */
export function SuggestDialog({ trigger, publisher }: { trigger: React.ReactNode; publisher: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = Object.fromEntries(fd.entries()) as Record<string, string>;
    setBusy(true);
    setErrors({});
    try {
      await apiFetch("/api/knowledge-directory/submit", { method: "POST", body: JSON.stringify({ ...body, closesAt: body.closesAt || null }) });
      setDone(true);
    } catch (err) {
      const e2 = err as Error & { body?: { issues?: Array<{ path: string[]; message: string }> } };
      const map: Record<string, string> = {};
      for (const i of e2.body?.issues ?? []) map[i.path[0]] = i.message;
      setErrors(map);
      toast.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setTimeout(() => setDone(false), 300); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {done ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto size-10 text-emerald-600" aria-hidden />
            <DialogTitle className="mt-3 font-display text-xl">Thank you</DialogTitle>
            <DialogDescription className="mt-1">{publisher} will check it against the official page before anything is published. Suggestions are never published automatically.</DialogDescription>
            <Button className="mt-5" onClick={() => setOpen(false)}>Done</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl">Suggest an opportunity</DialogTitle>
              <DialogDescription>Share a scholarship, course, grant, event or other opportunity. It's free, and {publisher} reviews every suggestion.</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="grid gap-3" noValidate>
              {([
                ["title", "Name of the opportunity", "text", true],
                ["organiserName", "Organiser", "text", true],
                ["officialUrl", "Official link", "url", true],
              ] as const).map(([name, label, type, required]) => (
                <div key={name} className="space-y-1.5">
                  <Label htmlFor={`sg-${name}`}>{label}</Label>
                  <Input id={`sg-${name}`} name={name} type={type} required={required} placeholder={type === "url" ? "https://" : undefined} aria-invalid={!!errors[name]} />
                  {errors[name] && <p className="text-xs text-rose-600">{errors[name]}</p>}
                </div>
              ))}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="sg-area">Area</Label>
                  <select id="sg-area" name="area" className={selectCls} defaultValue="scholarships">
                    {DIRECTORY_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sg-closes">Deadline (if any)</Label>
                  <Input id="sg-closes" name="closesAt" type="date" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sg-summary">What is it, and who is it for?</Label>
                <Textarea id="sg-summary" name="summary" rows={3} required aria-invalid={!!errors.summary} />
                {errors.summary && <p className="text-xs text-rose-600">{errors.summary}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sg-email">Your email (optional)</Label>
                <Input id="sg-email" name="submitterEmail" type="email" aria-describedby="sg-email-help" />
                <p id="sg-email-help" className="text-xs text-muted-foreground">Only used if we have a question. Never shown publicly.</p>
              </div>
              {/* Honeypot: hidden from people, tempting to bots. */}
              <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              </div>
              <Button type="submit" disabled={busy} className="mt-1">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send suggestion
              </Button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
