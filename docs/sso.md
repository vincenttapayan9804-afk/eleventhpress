# Institutional sign-on (OIDC, SAML) and SCIM provisioning

Dashboard → **Integrations → Institutional sign-on**. Institution
administrators set it up for their own site; the platform administrator for
eleventhpress.com. Changing it needs two-step sign-in and is audit-logged.

## Account rules (src/lib/sso.ts, `decideLink`)

An institution's provider can sign someone in only when:
- the account is already linked to that provider and person (OIDC `sub`,
  SAML NameID), and belongs to the same institution; or
- the address is at one of the provider's **email domains**, the provider
  confirms it (OIDC `email_verified`; SAML assertions are signed), and the
  existing account belongs to the same institution (it is then linked); or
- no account exists and **auto-create** is on (role: Reader, Author or
  Reviewer).

Never: a platform super admin, an account of another institution, or an
address at an unlisted domain. A domain can belong to only one institution.

**Require it** blocks password sign-in for the institution's people at its
domains, after the password is checked (so it reveals nothing). Institution
and platform administrators always keep their password as a way back in.

## OIDC

Give the institution's IT team the **Redirect URI** shown in the dashboard.
Enter the issuer URL (for Microsoft Entra ID:
`https://login.microsoftonline.com/<tenant id>/v2.0`), client ID and secret.
Scopes: `openid email profile`; PKCE (S256), state and nonce are always used.
Library: `openid-client` 6.9.0.

## SAML 2.0

Give the IT team the **SP entity ID / metadata URL** and **ACS URL**. Enter
the identity provider's SSO URL, entity ID and signing certificate. Signed
assertions are required, the audience and recipient are checked, and each
response is accepted once and only in answer to a request this site made
(request ids are stored in the `SsoRequest` table, so this works across
serverless instances). Email is read from `email`, `mail`,
`urn:oid:0.9.2342.19200300.100.1.3`, the Microsoft email/UPN claims, or an
email-shaped NameID. Library: `@node-saml/node-saml` 5.2.0.

## SCIM 2.0

Create a SCIM token on the provider (shown once). Base URL:
`https://<site>/api/scim/v2`, header `Authorization: Bearer scim_…`.
Supported: `/ServiceProviderConfig`, `/ResourceTypes`, `/Schemas`, `/Users`
(list with `filter=userName eq "…"` or `externalId eq "…"`, get, create, PUT,
PATCH, DELETE). Groups are not supported. Users are created only inside the
institution and at its domains. `active: false` and DELETE **deactivate** the
account (signed out everywhere, every sign-in refused, password reset refused);
scholarly records are kept. Administrator accounts can't be changed by SCIM.
600 requests a minute per token.

## Tested (1 December 2026)

- SAML against a locally signed identity provider: a valid response signs in
  and creates the account; a replayed, tampered, unrequested or
  wrong-domain response is refused.
- OIDC against a local mock provider: the full code + PKCE flow signs in and
  creates the account; a reused or forged callback is refused.
- SCIM: create, duplicate (409), wrong domain (400), filter, deactivate,
  reactivate, delete-as-deactivate.
- For local OIDC testing only, `SSO_ALLOW_INSECURE_TEST=1` lets a provider on
  `http://localhost` be used. It has no effect in production builds.

Not yet tested with a real institution's identity provider: do one test
sign-in with the first institution before switching **Require it** on.
