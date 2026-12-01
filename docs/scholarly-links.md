# Scholarly links, IIIF, EPUB accessibility and social posts (December 2026)

## Data, code and peer review (src/lib/scholarly-links.ts)
- Authors and editors link an article's datasets and code from any repository
  (article page → "Research data and code" → "Link data or code"), or deposit a
  dataset on Zenodo as before. Links are https only, with an optional DOI.
- The links go into the article's Zenodo/DataCite record (`related_identifiers`:
  isSupplementedBy, references, isDerivedFrom, requires; isReviewedBy for the
  review report). Peer-review reports are deposited as `publication_type:
  peerreview` with a `reviews` link to the article.
- Public Scholix v4 feed: `GET /api/scholix?doi=…` or `?articleId=…`.
- Crossref `peer_review` deposits are not used: DOIs here are registered via
  Zenodo (DataCite). They can be added if a Crossref membership is taken up.

## IIIF (src/lib/iiif.ts, /api/iiif/…)
- Presentation API 3.0 manifests: `/api/iiif/article/<id>/manifest` (figures in
  the article body) and `/api/iiif/magazine/<pieceId>/manifest` (lead image and
  in-text images). Each image has a stable address.
- Figures and magazine lead images open in a zoom viewer (OpenSeadragon 6.1.1).
- Not provided: an IIIF Image API tile server. Images are served whole.

## EPUB accessibility (src/lib/epub-a11y-check.ts)
- Every book and magazine EPUB is checked when produced: accessibility
  metadata, language, navigation, reading order, titles, heading order, alt
  text, table headers, link text, hazards. The result is stored
  (`epubA11yReport`) and shown beside the EPUB download.
- The `conformsTo` EPUB Accessibility 1.1 / WCAG 2.2 AA claim is written only
  when every check passes, and is self-assessed by the publisher. It is not a
  DAISY Ace report or a manual review.

## Social posts (src/lib/social-posting.ts)
- When an article in the platform's own journals is published, one post goes
  to each connected account (title, authors, DOI link). Portal articles are
  never posted from these accounts. Failed posts are retried daily, 3 times.
- Connect in Vercel (Production): `BLUESKY_IDENTIFIER` + `BLUESKY_APP_PASSWORD`
  (an app password from Bluesky Settings → App passwords), and/or
  `MASTODON_INSTANCE` (https://…) + `MASTODON_ACCESS_TOKEN` (Preferences →
  Development → New application, scope write:statuses only). Status:
  Dashboard → Integrations → Automatic social posts.
