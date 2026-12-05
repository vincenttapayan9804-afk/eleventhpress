/** Display name of a country code used in the directories ("INTL" for international bodies). */
export function countryName(code: string): string {
  if (code === "INTL") return "International";
  if (code === "EU") return "European Union";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
