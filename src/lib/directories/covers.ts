/**
 * Cover photographs for the Global Directories (Unsplash Licence: free to
 * use, including commercially, without permission). Self-hosted by
 * scripts/fetch-global-directory-covers.ts.
 */
export const COLLECTION_COVER_PHOTO: Record<string, string> = {
  organizations: "1451187580459-43490279c0fa",
  associations: "1540575467063-178a50c2df87",
  "think-tanks": "1529107386315-e1a2ed48a620",
  "ngos-foundations": "1593113598332-cd288d649433",
  "research-centers": "1581093450021-4a7360e9a6b5",
  repositories: "1524995997946-a1c2e315a42f",
  datasets: "1558494949-ef010cbdcc31",
  "journals-publishers": "1495446815901-a7297e633e8d",
  "ip-innovation": "1518770660439-4636190af475",
  "research-tools": "1582719471384-894fbb16e074",
  infrastructure: "1544197150-b99a580bb7a8",
  accelerators: "1557804506-669a67965ba0",
  investors: "1611974789855-9c2a0a7236a3",
  "enterprise-software": "1555066931-4365d14bab8c",
  "ai-tools": "1677442136019-21780ecad995",
  "service-providers": "1600880292203-757bb62b4baf",
  hub: "1534996858221-380b92700493",
};

/** Public path of a directory's cover (`hub` for the main page); `small` is the 640-pixel version. */
export function collectionCover(key: string, small = false): string {
  return `/directories/covers/${key}${small ? "-640" : ""}.webp`;
}
