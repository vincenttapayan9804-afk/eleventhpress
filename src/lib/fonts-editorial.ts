import localFont from "next/font/local";

/**
 * Long-form reading face for Open Edition articles. Source Serif 4 has
 * optical sizes, true italics and old-style figures, so body text sets like
 * a printed magazine page. Loaded only by the modules that import it.
 * Served from @fontsource-variable (see src/app/layout.tsx for why).
 */
export const editorialSerif = localFont({
  variable: "--font-editorial",
  display: "swap",
  src: [
    { path: "../../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-opsz-normal.woff2", weight: "200 900", style: "normal" },
    { path: "../../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-opsz-italic.woff2", weight: "200 900", style: "italic" },
  ],
});
