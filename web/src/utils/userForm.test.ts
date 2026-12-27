import { describe, expect, test } from "vitest";
import i18n from "../i18n";
import {
  EMPTY_USER_FORM,
  MAX_EMAIL_LENGTH,
  MAX_PASSWORD_BYTES,
  MAX_USER_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  passwordFieldsValidation,
  rolesOf,
  userFormValidation,
} from "./userForm";

const t = i18n.t;
const rules = userFormValidation(t);

describe("userFormValidation", () => {
  test("name requires 1–50 characters after trimming", () => {
    expect(rules.name("Alice")).toBeNull();
    expect(rules.name("  padded  ")).toBeNull();
    expect(rules.name("a".repeat(MAX_USER_NAME_LENGTH))).toBeNull();

    expect(rules.name("")).toBe(t("common.validation.nameLength", { max: MAX_USER_NAME_LENGTH }));
    expect(rules.name("   ")).toBe(t("common.validation.nameLength", { max: MAX_USER_NAME_LENGTH }));
    expect(rules.name("a".repeat(MAX_USER_NAME_LENGTH + 1))).toBe(t("common.validation.nameLength", { max: MAX_USER_NAME_LENGTH }));
    // The rule of every name (name.test.ts).
    expect(rules.name("Ali\u200bce")).toBe(t("common.validation.nameUnprintable"));
    expect(rules.name("\u200d")).toBe(t("common.validation.nameInvisible"));
  });

  test.each([
    "alice@example.com",
    "  Alice@Example.COM  ",
    "admin@localhost",
    "a.b+c!#$%&'*?=^_`{|}~-@x-y.io",
  ])("takes %j as an address", (email) => {
    expect(rules.email(email)).toBeNull();
  });

  test.each([
    "",
    "   ",
    "not-an-email",
    "@example.com",
    "alice@",
    "two@@example.com",
    "a@b@example.com",
    "spaced name@example.com",
    "tab\there@example.com",
    "zażółć@example.com",
    "alice@exämple.com",
  ])("refuses %j", (email) => {
    expect(rules.email(email)).toBe(t("users.validation.emailInvalid"));
  });

  test("an email over MAX_EMAIL_LENGTH is rejected as too long", () => {
    const local = "a".repeat(MAX_EMAIL_LENGTH - "@example.com".length);
    expect(rules.email(`${local}@example.com`)).toBeNull(); // exactly at the limit
    expect(rules.email(`x${local}@example.com`)).toBe(t("users.validation.emailTooLong"));
  });
});

describe("rolesOf", () => {
  test("maps the admin checkbox to the additive roles set", () => {
    expect(rolesOf({ name: "A", email: "a@b.co", admin: true, language: "en" as const })).toEqual(["ADMIN"]);
    expect(rolesOf({ name: "A", email: "a@b.co", admin: false, language: "en" as const })).toEqual([]);
  });
});

describe("shared vocabulary", () => {
  test("EMPTY_USER_FORM is the blank non-admin form", () => {
    expect(EMPTY_USER_FORM).toEqual({ name: "", email: "", admin: false, language: "en" });
  });

  test("the limits mirror the contract's", () => {
    expect(MAX_USER_NAME_LENGTH).toBe(50);
    expect(MAX_EMAIL_LENGTH).toBe(254);
    expect(MIN_PASSWORD_LENGTH).toBe(10);
    expect(MAX_PASSWORD_BYTES).toBe(1024);
  });
});

describe("passwordFieldsValidation", () => {
  const { password, confirm } = passwordFieldsValidation(t);

  test("counts characters for the minimum and UTF-8 bytes for the maximum", () => {
    expect(password("a".repeat(MIN_PASSWORD_LENGTH))).toBeNull();
    expect(password("a".repeat(MIN_PASSWORD_LENGTH - 1))).toBe(t("users.validation.passwordLength"));
    // Five frogs are ten UTF-16 units but only five characters.
    expect(password("🐸".repeat(5))).toBe(t("users.validation.passwordLength"));
    expect(password("a".repeat(MAX_PASSWORD_BYTES))).toBeNull();
    expect(password("ż".repeat(MAX_PASSWORD_BYTES / 2 + 1))).toBe(t("users.validation.passwordTooLong"));
  });

  test("the confirmation must repeat the password", () => {
    expect(confirm("new-password-42", { password: "new-password-42" })).toBeNull();
    expect(confirm("other", { password: "new-password-42" })).toBe(t("users.validation.passwordsMismatch"));
  });
});
