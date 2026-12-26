// Users API — the ADMIN management surface, plus what every user does to their own account.
// Thin endpoint wrappers: transport (authedFetch/ApiError) in ./http, types from ./schema.

import { buildQuery, jsonRequest, voidRequest } from "./http";
import type { components, paths } from "./schema";

export type UserResponse = components["schemas"]["UserResponse"];
type UserPage = components["schemas"]["UserPage"];
type Language = components["schemas"]["Language"];
type UserCreateBody = components["schemas"]["UserCreateRequest"];
type UserUpdateBody = components["schemas"]["UserUpdateRequest"];
type PasswordUpdateBody = components["schemas"]["PasswordUpdateRequest"];
type UserListQuery = NonNullable<paths["/api/v1/users"]["get"]["parameters"]["query"]>;

export function listUsers(q: UserListQuery): Promise<UserPage> {
  const params = buildQuery({
    page: q.page,
    pageSize: q.pageSize,
    sort: q.sort,
    name: q.name,
    email: q.email,
    role: q.role,
  });
  return jsonRequest<UserPage>(`/api/v1/users?${params}`);
}

export function getUser(id: number): Promise<UserResponse> {
  return jsonRequest<UserResponse>(`/api/v1/users/${id}`);
}

/** The problem `type`s of the 409s the contract documents for `createUser` and `updateUser`. */
export const EMAIL_TAKEN = "urn:aleph:problem:email-taken";
export const LAST_ADMINISTRATOR = "urn:aleph:problem:last-administrator";

export function createUser(body: UserCreateBody): Promise<UserResponse> {
  return jsonRequest<UserResponse>("/api/v1/users", { method: "POST", body: JSON.stringify(body) });
}

export function updateUser(id: number, body: UserUpdateBody): Promise<void> {
  return voidRequest(`/api/v1/users/${id}`, { method: "PUT", body: JSON.stringify(body) });
}

export function deleteUser(id: number): Promise<void> {
  return voidRequest(`/api/v1/users/${id}`, { method: "DELETE" });
}

export function setUserLanguage(id: number, language: Language): Promise<void> {
  return voidRequest(`/api/v1/users/${id}/language`, { method: "PUT", body: JSON.stringify({ language }) });
}

export function changeUserPassword(id: number, body: PasswordUpdateBody): Promise<void> {
  return voidRequest(`/api/v1/users/${id}/password`, { method: "PUT", body: JSON.stringify(body) });
}
