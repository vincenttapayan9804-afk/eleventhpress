import type { ContentSection, Faq, Reference } from "@/lib/resources/types";

/**
 * A newsroom story or long-form blog post in the Media section, written by
 * the editorial team and shipped with the code (src/lib/media/stories.ts).
 *
 * Citation markers such as [1] or [2][3] in any paragraph, bullet, key point
 * or FAQ answer refer to `references` by 1-based position. The page turns
 * them into links to the reference list, and every reference links out to
 * its source.
 */
export interface MediaStory {
  /** URL segment: /media/<slug>. */
  slug: string;
  type: "NEWS" | "BLOG";
  title: string;
  /** One-sentence standfirst under the headline. */
  dek: string;
  /** 140–160 characters, for search results. */
  metaDescription: string;
  keywords: string[];
  category: string;
  /** ISO dates. */
  datePublished: string;
  dateModified: string;
  /** Answer-first summary: the passage answer engines quote. */
  lede: string;
  /** "Key facts" for news (5–6), "Top 10 key takeaways" for blogs (exactly 10). */
  keyPoints: string[];
  sections: ContentSection[];
  faqs: Faq[];
  references: Reference[];
  /**
   * Figures placed in the story: photographs and illustrations (public domain
   * or original to Eleventh Press, each credited) and charts drawn from the
   * story's own cited figures.
   */
  figures?: MediaFigure[];
  /**
   * Cover graphic. With `image`, the cover is an editorial cover built on that
   * picture and shipped as a static file (public/newsroom/<slug>/cover.jpg);
   * without it, an original data card generated at /media/<slug>/cover.
   */
  cover: {
    /** The picture the editorial cover is built on, with its credit. */
    image?: MediaImageCredit;
    /** The headline number, e.g. "3.1%". */
    stat: string;
    /** What the number measures, e.g. "Global growth forecast, 2026". */
    statLabel: string;
    /** Who the number comes from, e.g. "IMF, October 2026". */
    source: string;
    /** Gradient hue (OKLCH-ish degrees) so covers differ across the grid. */
    hue: number;
    /** Plain-language description of the graphic for screen readers. */
    alt: string;
  };
}

/** Where a picture comes from and the terms it is used under. */
export interface MediaImageCredit {
  /** Credit line, e.g. "U.S. Army Photo" or "Illustration: Eleventh Press". */
  credit: string;
  /** "Public domain", a Creative Commons licence code, or "Original artwork © Eleventh Press". */
  licence: string;
  /** The file page the image was taken from (e.g. Wikimedia Commons). */
  sourceUrl?: string;
}

/** A chart drawn from figures the story cites; every value must appear in the text. */
export type MediaChart =
  | {
      /** Horizontal bars on one shared scale. */
      kind: "bars";
      /** Unit shown in the data table header, e.g. "%" or "US$ billion". */
      unit: string;
      /** Scale maximum; defaults to the largest value. */
      max?: number;
      items: { label: string; value: number; display: string; emphasis?: boolean; group?: string }[];
    }
  | {
      /** One bar split into parts of a whole. */
      kind: "split";
      unit: string;
      parts: { label: string; value: number; display: string }[];
    }
  | {
      /** "n of N": one dot per unit, filled for the ones counted. */
      kind: "dots";
      filled: number;
      total: number;
      filledLabel: string;
      restLabel: string;
    }
  | {
      /** Dated milestones in order. */
      kind: "timeline";
      events: { year: string; label: string; emphasis?: boolean }[];
    };

interface MediaFigureBase {
  /** Index of the section the figure follows; -1 places it after the key points. */
  after: number;
  /** Short heading shown above a chart, or as the image's title. */
  title?: string;
  /** Caption; may carry citation markers like [3]. */
  caption: string;
  alt: string;
}

export type MediaFigure =
  | (MediaFigureBase & {
      type: "image";
      /** Path under public/, e.g. /newsroom/<slug>/micrograph.webp. */
      src: string;
      width: number;
      height: number;
      image: MediaImageCredit;
    })
  | (MediaFigureBase & {
      type: "chart";
      chart: MediaChart;
      /** Where the numbers come from, e.g. "WHO Global Tuberculosis Report 2026". */
      source: string;
    });
