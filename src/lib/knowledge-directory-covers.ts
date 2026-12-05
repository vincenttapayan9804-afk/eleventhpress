/**
 * Cover photographs for the Knowledge Directory's 15 areas (Unsplash
 * Licence: free to use, including commercially, without permission).
 * Self-hosted by scripts/fetch-directory-covers.ts.
 */
export const AREA_COVER_PHOTO: Record<string, string> = {
  scholarships: "1627556704290-2b1f5853ff78",
  events: "1523580494863-6f3031224c94",
  "free-learning": "1588196749597-9ff075ee6b5b",
  research: "1532094349884-543bc11b234d",
  professional: "1524178232363-1fb2b075b655",
  careers: "1521737604893-d14cc237f11d",
  entrepreneurship: "1552664730-d307ca884978",
  mobility: "1530521954074-e64f6810b32d",
  mentorship: "1573497019940-1c28c88b4f3e",
  awards: "1492684223066-81342ee5ff30",
  "open-knowledge": "1481627834876-b7833e8f5570",
  "social-impact": "1618477461853-cf6ed80faba5",
  digital: "1531746790731-6c087fecd65a",
  networks: "1529156069898-49953e39b3ac",
  inclusion: "1569437061241-a848be43cc82",
};

/** Public path of an area's cover; `small` is the 640-pixel version for tiles. */
export function areaCover(area: string, small = false): string {
  return `/directory/covers/${area}${small ? "-640" : ""}.webp`;
}
