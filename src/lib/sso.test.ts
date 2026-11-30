import { describe, expect, test } from "bun:test";
import crypto from "crypto";
import { cleanCert, cleanDomains, decideLink, domainAllowed, generateScimToken, parseScimToken, passwordBlocked, scimTokenMatches, ssoUrlProblem } from "./sso";
import { applyScimPatch, isDeactivated, parseScimUserBody, scimUser, DEACTIVATED_UNTIL } from "./scim";

const P = { id: "p1", tenantId: "t1", emailDomains: "uni.edu staff.uni.edu", autoCreate: true, defaultRole: "AUTHOR" };
const A = { subject: "sub-1", email: "ana@uni.edu", name: "Ana Cruz", emailVerified: true };

describe("who an institution's sign-on may sign in", () => {
  test("an already-linked account of the same institution", () => {
    expect(decideLink(P, A, { id: "u1", tenantId: "t1", role: "AUTHOR" }, null)).toEqual({ action: "use", userId: "u1" });
  });
  test("never a platform admin or another institution's account, even if linked", () => {
    expect(decideLink(P, A, { id: "u1", tenantId: "t1", role: "SUPER_ADMIN" }, null).action).toBe("refuse");
    expect(decideLink(P, A, { id: "u1", tenantId: "t2", role: "AUTHOR" }, null).action).toBe("refuse");
    expect(decideLink(P, A, null, { id: "u2", tenantId: "t2", role: "EDITOR" }).action).toBe("refuse");
    expect(decideLink(P, A, null, { id: "u3", tenantId: null, role: "AUTHOR" }).action).toBe("refuse");
  });
  test("links an existing account of the institution at a listed domain", () => {
    expect(decideLink(P, A, null, { id: "u4", tenantId: "t1", role: "EDITOR" })).toEqual({ action: "link", userId: "u4" });
  });
  test("refuses addresses outside the listed domains, unverified addresses and empty subjects", () => {
    expect(decideLink(P, { ...A, email: "ana@gmail.com" }, null, null).action).toBe("refuse");
    expect(decideLink(P, { ...A, email: "ana@evil-uni.edu" }, null, null).action).toBe("refuse");
    expect(decideLink(P, { ...A, emailVerified: false }, null, null).action).toBe("refuse");
    expect(decideLink(P, { ...A, subject: "" }, null, null).action).toBe("refuse");
  });
  test("creates only when allowed", () => {
    expect(decideLink(P, A, null, null)).toEqual({ action: "create" });
    expect(decideLink({ ...P, autoCreate: false }, A, null, null).action).toBe("refuse");
  });
});

describe("required institutional sign-on", () => {
  const prov = { tenantId: "t1", enabled: true, enforce: true, emailDomains: "uni.edu" };
  test("blocks passwords for the institution's people at its domains", () => {
    expect(passwordBlocked({ role: "AUTHOR", tenantId: "t1", email: "a@uni.edu" }, prov)).toBe(true);
  });
  test("never for administrators, other institutions, other domains, or when off", () => {
    expect(passwordBlocked({ role: "TENANT_ADMIN", tenantId: "t1", email: "a@uni.edu" }, prov)).toBe(false);
    expect(passwordBlocked({ role: "SUPER_ADMIN", tenantId: "t1", email: "a@uni.edu" }, prov)).toBe(false);
    expect(passwordBlocked({ role: "AUTHOR", tenantId: "t2", email: "a@uni.edu" }, prov)).toBe(false);
    expect(passwordBlocked({ role: "AUTHOR", tenantId: "t1", email: "a@gmail.com" }, prov)).toBe(false);
    expect(passwordBlocked({ role: "AUTHOR", tenantId: "t1", email: "a@uni.edu" }, { ...prov, enforce: false })).toBe(false);
    expect(passwordBlocked({ role: "AUTHOR", tenantId: "t1", email: "a@uni.edu" }, { ...prov, enabled: false })).toBe(false);
  });
});

describe("settings checks", () => {
  test("domains", () => {
    expect(cleanDomains("Uni.edu, @staff.uni.edu; bad domain, uni.edu")).toEqual(["uni.edu", "staff.uni.edu"]);
    expect(domainAllowed("uni.edu", "x@UNI.EDU")).toBe(true);
    expect(domainAllowed("uni.edu", "x@sub.uni.edu")).toBe(false);
  });
  test("issuer and sign-in addresses must be public https", () => {
    expect(ssoUrlProblem("https://login.microsoftonline.com/abc/v2.0", "issuer")).toBeNull();
    for (const bad of ["http://idp.uni.edu", "https://localhost/x", "https://10.0.0.1/x", "https://idp.internal/x", "nope", ""]) expect(ssoUrlProblem(bad, "issuer")).not.toBeNull();
  });
  test("certificates must be real X.509", () => {
    const { publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
    expect(cleanCert(publicKey.export({ type: "spki", format: "pem" }).toString())).toBeNull();
    expect(cleanCert("-----BEGIN CERTIFICATE-----\nnot a cert\n-----END CERTIFICATE-----")).toBeNull();
    const pem = require("fs").existsSync(process.env.TEST_IDP_CERT ?? "") ? require("fs").readFileSync(process.env.TEST_IDP_CERT!, "utf8") : null;
    if (pem) expect(cleanCert(pem)).toMatch(/^MII/);
  });
});

describe("SCIM", () => {
  test("tokens", () => {
    const t = generateScimToken();
    const parsed = parseScimToken(`Bearer ${t.token}`);
    expect(parsed?.prefix).toBe(t.prefix);
    expect(scimTokenMatches(t.hash, t.token)).toBe(true);
    expect(scimTokenMatches(t.hash, generateScimToken().token)).toBe(false);
    expect(parseScimToken("Bearer nope")).toBeNull();
  });
  test("user bodies from Entra ID and Okta", () => {
    expect(parseScimUserBody({ userName: "Ana@Uni.edu", name: { givenName: "Ana", familyName: "Cruz" }, active: true, externalId: "x1" })).toEqual({ email: "ana@uni.edu", name: "Ana Cruz", active: true, externalId: "x1" });
    expect(parseScimUserBody({ emails: [{ value: "b@uni.edu", primary: true }], displayName: "B" })).toMatchObject({ email: "b@uni.edu", name: "B" });
    expect(parseScimUserBody({ userName: "not-an-email" })).toHaveProperty("error");
  });
  test("patch operations", () => {
    expect(applyScimPatch({ Operations: [{ op: "Replace", path: "active", value: "False" }] })).toEqual({ active: false });
    expect(applyScimPatch({ Operations: [{ op: "replace", value: { active: true, displayName: "New Name" } }] })).toEqual({ active: true, name: "New Name" });
    expect(applyScimPatch({ Operations: [{ op: "replace", path: 'emails[type eq "work"].value', value: "c@uni.edu" }] })).toEqual({ email: "c@uni.edu" });
    expect(applyScimPatch({ Operations: [{ op: "move", path: "x" }] })).toHaveProperty("error");
    expect(applyScimPatch({})).toHaveProperty("error");
  });
  test("deactivated accounts show as inactive", () => {
    const u = { id: "u", email: "a@uni.edu", fullName: "Ana Cruz", createdAt: new Date(0), lockedUntil: DEACTIVATED_UNTIL };
    expect(isDeactivated(u.lockedUntil)).toBe(true);
    expect(isDeactivated(new Date(Date.now() + 15 * 60_000))).toBe(false);
    expect(scimUser(u, "x1", "https://s/api/scim/v2")).toMatchObject({ active: false, userName: "a@uni.edu", externalId: "x1", name: { givenName: "Ana", familyName: "Cruz" } });
  });
});
