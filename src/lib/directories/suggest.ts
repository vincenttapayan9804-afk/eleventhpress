import { z } from "zod";
import { COLLECTION_KEYS, collectionByKey } from "./collections";

/** Public "suggest an organisation" form. Lands as an unpublished community draft for review. */
export const entrySuggestionSchema = z.object({
  name: z.string().trim().min(2, "Please give the organisation's name").max(200),
  officialUrl: z.string().trim().url("Please give a full web address").max(500).refine((u) => u.startsWith("https://"), "Please use the https:// address"),
  directory: z.enum(COLLECTION_KEYS as [string, ...string[]]),
  summary: z.string().trim().min(20, "Please add a sentence or two").max(600),
  submitterEmail: z.union([z.string().trim().email().max(200), z.literal(""), z.null()]).optional().transform((v) => (v ? v : null)),
  /** Honeypot: real people never see or fill it. */
  website: z.string().max(0).optional(),
});
export type EntrySuggestion = z.infer<typeof entrySuggestionSchema>;

/** The Knowledge Directory area a suggestion is filed under in the shared review queue. */
export function reviewAreaFor(directory: string): string {
  const g = collectionByKey(directory)?.group;
  return g === "knowledge" ? "open-knowledge" : g === "business" ? "entrepreneurship" : "networks";
}

/** Note shown to the reviewer, so a directory suggestion is never published as an opportunity by mistake. */
export function reviewNoteFor(directory: string): string {
  return `Suggested for the ${collectionByKey(directory)?.title ?? directory} (an organisation or resource, not an opportunity). Check the official website, then add it to the directory entries. Do not publish it as an opportunity.`;
}
