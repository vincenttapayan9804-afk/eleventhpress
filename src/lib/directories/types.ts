/** A directory entry as pages and the open API see it (curated or imported). */
export interface PublicRecord {
  id: string;
  collection: string;
  slug: string;
  name: string;
  category: string;
  country: string;
  city: string | null;
  url: string;
  summary: string;
  source: string;
  sourceUrl: string | null;
  licence: string | null;
  verification: string;
  premium: Record<string, string>;
  facts: Record<string, string>;
  lastSyncedAt: string;
}

export interface DirSearchResult {
  items: PublicRecord[];
  total: number;
  page: number;
  pages: number;
}
