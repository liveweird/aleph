import type { TFunction } from "i18next";
import type { SupportedLanguage } from "../i18n";
import { utf8ByteLength } from "./password";

// The contract's limits (openapi/documentation.yaml), mirrored client-side.
export const MAX_USER_NAME_LENGTH = 50;
export const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_BYTES = 1024;

/** The new-password rules of the change-password form. Length counts characters, not UTF-16 units. */
export function passwordFieldsValidation(t: TFunction) {
  return {
    password: (value: string) => {
      if ([...value].length < MIN_PASSWORD_LENGTH) return t("users.validation.passwordLength");
      if (utf8ByteLength(value) > MAX_PASSWORD_BYTES) return t("users.validation.passwordTooLong");
      return null;
    },
    confirm: (value: string, values: { password: string }) =>
      value === values.password ? null : t("users.validation.passwordsMismatch"),
  };
}

// The contract's address, checked after trimming: printable ASCII without spaces (`!` to `~`), with
// one `@` that has something on both sides. The two classes leave out only the `@` between `?` and `A`.
const EMAIL_RE = /^[!-?A-~]+@[!-?A-~]+$/;

/** The form values shared by CreateUser and EditUser (one possible extra role → a checkbox). */
export type UserFormValues = {
  name: string;
  email: string;
  admin: boolean;
  /** The ONE synced per-user language — its own endpoint on edit, POST field on create. */
  language: SupportedLanguage;
};

export const EMPTY_USER_FORM: UserFormValues = { name: "", email: "", admin: false, language: "en" };

/** Validation rules shared by the create and edit user pages. */
export function userFormValidation(t: TFunction) {
  return {
    name: (value: string) => {
      const length = [...value.trim()].length;
      return length >= 1 && length <= MAX_USER_NAME_LENGTH ? null : t("users.validation.nameLength");
    },
    email: (value: string) => {
      const v = value.trim();
      if (v.length > MAX_EMAIL_LENGTH) return t("users.validation.emailTooLong");
      return EMAIL_RE.test(v) ? null : t("users.validation.emailInvalid");
    },
  };
}

/** The wire roles set from the checkbox (additional roles only). */
export function rolesOf(values: UserFormValues): "ADMIN"[] {
  return values.admin ? ["ADMIN"] : [];
}
