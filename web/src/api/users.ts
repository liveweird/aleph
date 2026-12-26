// The account endpoints the shell needs: the signed-in user's identity and language.

import { jsonRequest, voidRequest } from "./http";
import type { components } from "./schema";

export type UserResponse = components["schemas"]["UserResponse"];
type Language = components["schemas"]["Language"];

export function getUser(id: number): Promise<UserResponse> {
  return jsonRequest<UserResponse>(`/api/v1/users/${id}`);
}

export function setUserLanguage(id: number, language: Language): Promise<void> {
  return voidRequest(`/api/v1/users/${id}/language`, { method: "PUT", body: JSON.stringify({ language }) });
}
