import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ownsCurrentSession, sessionBoundary } from "../api/http";
import { changeUserPassword, type UserResponse } from "../api/users";
import { generatePassword } from "../utils/password";
import { saveErrorMessage } from "../utils/saveError";

export type ResetPassword = ReturnType<typeof useResetPassword>;

/**
 * The administrator's password reset: confirm, generate in the browser, PUT, reveal once. It owns
 * the target, pending, error and revealed state that ResetPasswordModals renders.
 */
export function useResetPassword() {
  const { t } = useTranslation();
  const [target, setTarget] = useState<UserResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [revealed, setRevealed] = useState<{ email: string; password: string } | null>(null);

  function request(user: UserResponse) {
    setError(null);
    setTarget(user);
  }

  function cancel() {
    if (pending) return;
    setTarget(null);
  }

  async function confirm() {
    if (!target) return;
    setError(null);
    setPending(true);
    const owner = sessionBoundary();
    const password = generatePassword();
    try {
      await changeUserPassword(target.id, { password });
      setTarget(null);
      // A password is never revealed to a later sign-in than the one that asked for it.
      if (ownsCurrentSession(owner)) setRevealed({ email: target.email, password });
    } catch (err) {
      setError(
        saveErrorMessage(err, t, {
          notFound: "users.userGone",
          failedStatus: "users.resetFailedStatus",
          failed: "users.resetFailedNetwork",
        }),
      );
    } finally {
      setPending(false);
    }
  }

  return {
    target,
    error,
    pending,
    revealed,
    request,
    cancel,
    confirm,
    closeReveal: () => setRevealed(null),
  };
}
