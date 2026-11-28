import type { MediaChart, MediaFigure, MediaImageCredit } from "@/lib/media/types";
import { CitedText } from "@/components/media/cited-text";

/**
 * A figure inside a newsroom story: a credited photograph or illustration, or
 * a chart drawn from the story's own cited numbers. Rendered on the server as
 * plain HTML and CSS (no chart library, no client JavaScript):
 *
 * - colours come from the --newsviz-* tokens (validated for both themes);
 * - every mark carries its value as a direct label, and a native tooltip;
 * - every chart has a "Show the data" table, so nothing relies on colour alone.
 */

const SERIES = ["var(--newsviz-1)", "var(--newsviz-2)", "var(--newsviz-3)"];

export function ImageCreditLine({ image }: { image: MediaImageCredit }) {
  return (
    <span>
      {image.credit}
      {" · "}
      {image.sourceUrl ? (
        <a href={image.sourceUrl} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-primary">
          {image.licence}
        </a>
      ) : (
        image.licence
      )}
    </span>
  );
}

function Bars({ chart }: { chart: Extract<MediaChart, { kind: "bars" }> }) {
  const max = chart.max ?? Math.max(...chart.items.map((i) => i.value));
  // Room beside the longest bar for its value label, sized from the longest label.
  const labelRoom = `${Math.max(...chart.items.map((i) => i.display.length)) * 0.62 + 1}em`;
  return (
    <div className="space-y-2.5">
      {chart.items.map((item, index) => {
        // A group heading goes above the first item of each group.
        const header = item.group && item.group !== chart.items[index - 1]?.group ? item.group : null;
        const pct = Math.max(0.6, (item.value / max) * 100);
        return (
          <div key={`${item.group ?? ""}${item.label}`}>
            {header && <p className="mb-1.5 mt-3 text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground first:mt-0">{header}</p>}
            <div className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[minmax(9rem,30%)_1fr] sm:gap-3">
              <span className={`text-sm leading-snug ${item.emphasis ? "font-semibold text-foreground" : "text-foreground/80"}`}>{item.label}</span>
              <div className="flex min-w-0 items-center" title={`${item.label}: ${item.display}`}>
                {/* The track leaves room for the value label, so the longest bar and its label both fit. */}
                <div className="flex items-center gap-2" style={{ width: `calc(100% - ${labelRoom})` }}>
                  <div
                    className="h-5 shrink-0 rounded-r-[4px]"
                    style={{ width: `${pct}%`, minWidth: 4, background: item.emphasis ? SERIES[0] : "var(--newsviz-context)" }}
                  />
                  <span className={`whitespace-nowrap text-sm tabular-nums ${item.emphasis ? "font-semibold text-foreground" : "text-foreground/80"}`}>{item.display}</span>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Split({ chart }: { chart: Extract<MediaChart, { kind: "split" }> }) {
  const total = chart.parts.reduce((a, p) => a + p.value, 0);
  return (
    <div>
      <div className="flex h-9 w-full gap-[2px] overflow-hidden rounded-[4px]">
        {chart.parts.map((p, i) => (
          <div key={p.label} title={`${p.label}: ${p.display}`} style={{ width: `${(p.value / total) * 100}%`, background: SERIES[i % SERIES.length] }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {chart.parts.map((p, i) => (
          <li key={p.label} className="flex items-center gap-2">
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: SERIES[i % SERIES.length] }} />
            <span className="text-foreground/80">{p.label}</span>
            <span className="font-semibold tabular-nums text-foreground">{p.display}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Dots({ chart }: { chart: Extract<MediaChart, { kind: "dots" }> }) {
  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="img" aria-label={`${chart.filled} of ${chart.total}`}>
        {Array.from({ length: chart.total }, (_, i) => (
          <span
            key={i}
            className="h-4 w-4 rounded-full sm:h-5 sm:w-5"
            style={i < chart.filled ? { background: SERIES[0] } : { background: "transparent", boxShadow: "inset 0 0 0 1.5px var(--newsviz-context)" }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: SERIES[0] }} />
          <span className="text-foreground/80">{chart.filledLabel}</span>
          <span className="font-semibold tabular-nums">{chart.filled}</span>
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-3 w-3 rounded-full" style={{ boxShadow: "inset 0 0 0 1.5px var(--newsviz-context)" }} />
          <span className="text-foreground/80">{chart.restLabel}</span>
          <span className="font-semibold tabular-nums">{chart.total - chart.filled}</span>
        </li>
      </ul>
    </div>
  );
}

function Timeline({ chart }: { chart: Extract<MediaChart, { kind: "timeline" }> }) {
  return (
    <ol className="relative ml-1 space-y-4 border-l-2 pl-6" style={{ borderColor: "var(--newsviz-context)" }}>
      {chart.events.map((e) => (
        <li key={`${e.year}${e.label}`} className="relative">
          <span
            aria-hidden
            className="absolute -left-[1.98rem] top-1 h-3.5 w-3.5 rounded-full ring-4 ring-background"
            style={{ background: e.emphasis ? SERIES[1] : SERIES[0] }}
          />
          <p className="font-display text-base font-semibold tabular-nums">{e.year}</p>
          <p className="text-sm leading-relaxed text-foreground/80">{e.label}</p>
        </li>
      ))}
    </ol>
  );
}

function DataTable({ chart }: { chart: MediaChart }) {
  if (chart.kind === "timeline") return null;
  const rows: [string, string][] =
    chart.kind === "bars"
      ? chart.items.map((i) => [i.group ? `${i.group}: ${i.label}` : i.label, i.display])
      : chart.kind === "split"
        ? chart.parts.map((p) => [p.label, p.display])
        : [
            [chart.filledLabel, String(chart.filled)],
            [chart.restLabel, String(chart.total - chart.filled)],
          ];
  const unit = chart.kind === "dots" ? "Count" : chart.unit;
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">Show the data</summary>
      <table className="mt-2 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th className="py-1.5 pr-4 font-medium">Item</th>
            <th className="py-1.5 font-medium">{unit}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k} className="border-b border-border/60">
              <td className="py-1.5 pr-4">{k}</td>
              <td className="py-1.5 tabular-nums">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function StoryFigure({ figure }: { figure: MediaFigure }) {
  if (figure.type === "image") {
    return (
      <figure className="not-prose">
        <img
          src={figure.src}
          alt={figure.alt}
          width={figure.width}
          height={figure.height}
          loading="lazy"
          decoding="async"
          className={
            figure.height > figure.width
              ? "mx-auto max-h-[34rem] w-auto rounded-xl border border-border object-contain"
              : "w-full rounded-xl border border-border object-cover"
          }
        />
        <figcaption className="mt-2.5 space-y-1 text-[0.82rem] leading-relaxed text-muted-foreground">
          {figure.title && <span className="block font-semibold text-foreground">{figure.title}</span>}
          <span className="block">
            <CitedText text={figure.caption} />
          </span>
          <span className="block text-xs">
            <ImageCreditLine image={figure.image} />
          </span>
        </figcaption>
      </figure>
    );
  }

  const { chart } = figure;
  return (
    <figure className="rounded-xl border border-border bg-card p-5 sm:p-6" aria-label={figure.alt}>
      {figure.title && <p className="font-display text-lg font-semibold leading-snug">{figure.title}</p>}
      <div className="mt-4">
        {chart.kind === "bars" && <Bars chart={chart} />}
        {chart.kind === "split" && <Split chart={chart} />}
        {chart.kind === "dots" && <Dots chart={chart} />}
        {chart.kind === "timeline" && <Timeline chart={chart} />}
      </div>
      <DataTable chart={chart} />
      <figcaption className="mt-4 border-t border-border pt-3 text-[0.82rem] leading-relaxed text-muted-foreground">
        <CitedText text={figure.caption} />
        <span className="mt-1 block text-xs">Chart: Eleventh Press newsroom. Source: {figure.source}.</span>
      </figcaption>
    </figure>
  );
}
