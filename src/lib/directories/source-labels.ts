/** Names of the open registries entries come from (safe to use in the browser). */
export const SOURCE_LABEL: Record<string, string> = {
  CURATED: "Curated by hand",
  ROR: "Research Organization Registry (ROR)",
  RE3DATA: "re3data",
  DOAJ: "Directory of Open Access Journals (DOAJ)",
  OPENALEX: "OpenAlex",
  WIKIDATA: "Wikidata",
  OPENAIRE: "OpenAIRE Graph",
};

export const SOURCE_SHORT: Record<string, string> = { CURATED: "Curated", ROR: "ROR", RE3DATA: "re3data", DOAJ: "DOAJ", OPENALEX: "OpenAlex", WIKIDATA: "Wikidata", OPENAIRE: "OpenAIRE" };

/** Where each registry publishes its data, for credits. */
export const SOURCE_HOME: Record<string, string> = {
  ROR: "https://ror.org",
  RE3DATA: "https://www.re3data.org",
  DOAJ: "https://doaj.org",
  OPENALEX: "https://openalex.org",
  WIKIDATA: "https://www.wikidata.org",
  OPENAIRE: "https://graph.openaire.eu",
};
