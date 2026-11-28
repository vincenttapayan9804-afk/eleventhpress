import { afterEach, describe, expect, test } from "bun:test";
import crypto from "crypto";
import { decryptField, encryptField, needsReencryption } from "@/lib/field-encryption";
import { planRowReencryption } from "@/lib/field-key-rotation";

const KEY_A = "a".repeat(64);
const KEY_B = "b".repeat(64);
const saved = { cur: process.env.FIELD_ENCRYPTION_KEY, prev: process.env.FIELD_ENCRYPTION_KEY_PREVIOUS };
afterEach(() => {
  // Module reads the key at load; these tests only vary the previous-key list and use encryption with the loaded key.
  if (saved.prev === undefined) delete process.env.FIELD_ENCRYPTION_KEY_PREVIOUS; else process.env.FIELD_ENCRYPTION_KEY_PREVIOUS = saved.prev;
});

// Seal a value with an arbitrary key (what an older deployment would have written).
function sealWith(hex: string, text: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", Buffer.from(hex, "hex"), iv, { authTagLength: 16 });
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return "enc:v1:" + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}

describe("field key rotation", () => {
  test("a value sealed with the current key does not need re-encrypting", () => {
    expect(needsReencryption(encryptField("tok"))).toBe(false);
  });
  test("plaintext needs sealing", () => {
    expect(needsReencryption("plain-token")).toBe(true);
  });
  test("an old-key value is unreadable without the previous key, readable with it", () => {
    const old = sealWith(KEY_B, "secret-token");
    expect(needsReencryption(old)).toBe(true);
    delete process.env.FIELD_ENCRYPTION_KEY_PREVIOUS;
    expect(() => decryptField(old)).toThrow();
    process.env.FIELD_ENCRYPTION_KEY_PREVIOUS = KEY_B;
    expect(decryptField(old)).toBe("secret-token");
  });
  test("several previous keys can be listed", () => {
    process.env.FIELD_ENCRYPTION_KEY_PREVIOUS = `${KEY_A}, ${KEY_B}`;
    expect(decryptField(sealWith(KEY_B, "x"))).toBe("x");
  });
  test("the plan rewrites old-key and plaintext fields, skips current ones, and reports unreadable ones", () => {
    process.env.FIELD_ENCRYPTION_KEY_PREVIOUS = KEY_B;
    const plan = planRowReencryption({
      id: "u1",
      orcidAccessToken: sealWith(KEY_B, "old-orcid"),
      orcidRefreshToken: encryptField("already-current"),
      bloggerAccessToken: "legacy-plain",
      bloggerRefreshToken: sealWith("c".repeat(64), "lost"),
    });
    expect(plan.update).toEqual({ orcidAccessToken: "old-orcid", bloggerAccessToken: "legacy-plain" });
    expect(plan.unreadable).toEqual(["bloggerRefreshToken"]);
  });
  test("empty and null fields are left alone", () => {
    const plan = planRowReencryption({ id: "u2", orcidAccessToken: null, orcidRefreshToken: "", bloggerAccessToken: null, bloggerRefreshToken: null });
    expect(plan).toEqual({ update: {}, unreadable: [] });
  });
});
