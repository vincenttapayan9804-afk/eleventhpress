"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, X } from "lucide-react";
import { useCompare } from "./phase1-ui";

export interface CompareColumn {
  ref: string;
  title: string;
  href: string;
  subtitle: string;
  officialUrl: string;
  officialLabel: string;
}
export interface CompareRow {
  label: string;
  values: (string | null)[];
}

/**
 * A side-by-side table. Missing facts read "Not stated": nothing is guessed.
 * Each column can be removed; the URL is the source of truth, so a
 * comparison can be shared as a link.
 */
export function CompareTable({ kind, columns, rows, basePath, param }: { kind: "OPP" | "ORG"; columns: CompareColumn[]; rows: CompareRow[]; basePath: string; param: string }) {
  const router = useRouter();
  const tray = useCompare(kind);
  const drop = (ref: string) => {
    const left = columns.filter((c) => c.ref !== ref).map((c) => c.ref);
    const t = tray.items.find((i) => i.ref === ref);
    if (t) tray.toggle(t);
    router.push(left.length ? `${basePath}?${param}=${left.join(",")}` : basePath);
  };
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" data-testid="compare-table">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Side-by-side comparison</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 w-36 bg-background p-3 text-left align-bottom text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span className="sr-only">Detail</span>
            </th>
            {columns.map((c) => (
              <th key={c.ref} scope="col" className="min-w-[180px] rounded-t-xl border-x border-t border-border/70 bg-card p-3 text-left align-top font-normal">
                <div className="flex items-start gap-2">
                  <Link href={c.href} className="min-w-0 flex-1 font-display text-base leading-snug hover:text-primary">{c.title}</Link>
                  <button type="button" onClick={() => drop(c.ref)} aria-label={`Remove ${c.title}`} className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{c.subtitle}</p>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={r.label}>
              <th scope="row" className={`sticky left-0 z-10 bg-background p-3 text-left align-top text-xs font-semibold text-muted-foreground ${ri ? "border-t border-border/50" : ""}`}>{r.label}</th>
              {r.values.map((v, i) => (
                <td key={columns[i].ref} className={`border-x border-border/70 bg-card p-3 align-top leading-relaxed ${ri ? "border-t border-t-border/50" : ""}`}>
                  {v ? <span className="whitespace-pre-line">{v}</span> : <span className="text-muted-foreground">Not stated</span>}
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row" className="sticky left-0 z-10 bg-background p-3" />
            {columns.map((c) => (
              <td key={c.ref} className="rounded-b-xl border-x border-b border-t border-border/70 border-t-border/50 bg-card p-3">
                <a href={c.officialUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                  {c.officialLabel} <ArrowUpRight className="size-3.5" />
                </a>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
