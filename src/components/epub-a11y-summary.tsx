"use client";

import { Accessibility, CircleAlert, CircleCheck } from "lucide-react";

export interface A11yReportLite {
  standard: string;
  method: string;
  checkedAt: string;
  passed: boolean;
  checks: { id: string; label: string; ok: boolean; detail?: string }[];
}

/** The published result of the EPUB accessibility checks (src/lib/epub-a11y-check.ts), shown beside the EPUB download. */
export function EpubA11ySummary({ report }: { report: A11yReportLite | null | undefined }) {
  if (!report?.checks?.length) return null;
  const ok = report.checks.filter((c) => c.ok).length;
  return (
    <details className="mt-2 rounded-md border border-border px-3 py-2 text-xs" data-testid="epub-a11y">
      <summary className="flex cursor-pointer items-center gap-1.5 font-medium">
        <Accessibility className="h-3.5 w-3.5" aria-hidden />
        EPUB accessibility: {report.passed ? "all checks passed" : `${ok} of ${report.checks.length} checks passed`}
      </summary>
      <ul className="mt-2 space-y-1">
        {report.checks.map((c) => (
          <li key={c.id} className="flex items-start gap-1.5">
            {c.ok ? <CircleCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Passed" /> : <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-label="Needs attention" />}
            <span>
              {c.label}
              {c.detail && <span className="block text-muted-foreground">{c.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-muted-foreground">
        {report.standard}. {report.method} Checked {new Date(report.checkedAt).toLocaleDateString("en-GB", { dateStyle: "medium" })}.
      </p>
    </details>
  );
}
