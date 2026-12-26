import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Group, Paper, PasswordInput, Stack } from "@mantine/core";
import { useForm } from "@mantine/form";
import { changeUserPassword } from "../api/users";
import { ApiError, ownsCurrentSession, sessionBoundary } from "../api/http";
import { clearSession, getSessionId, getUserId } from "../api/session";
import { notifyAuthChange } from "../auth";
import PageHeader from "../components/PageHeader";
import { FORM_MAX_WIDTH } from "../utils/layout";
import { saveErrorMessage } from "../utils/saveError";
import { showSuccessToast } from "../utils/toast";
import { passwordFieldsValidation } from "../utils/userForm";

type Values = { currentPassword: string; password: string; confirm: string };

/** Every user's self-service password change (the current password is always required). */
export default function ChangePassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<Values>({
    initialValues: { currentPassword: "", password: "", confirm: "" },
    validate: {
      currentPassword: (v) => (v ? null : t("users.validation.currentPasswordRequired")),
      ...passwordFieldsValidation(t),
    },
  });

  // Mantine's password field marks an error only visually and in its description.
  const field = (name: keyof Values) => ({ ...form.getInputProps(name), "aria-invalid": name in form.errors });

  async function onSubmit(values: Values) {
    const userId = getUserId();
    if (userId === null) return;
    setError(null);
    setSubmitting(true);
    const owner = sessionBoundary();
    try {
      await changeUserPassword(userId, { password: values.password, currentPassword: values.currentPassword });
      // Another sign-in took over meanwhile: it is not the one to end. A session that is merely
      // gone (the server revoked it and another request noticed first) still ends here.
      if (!ownsCurrentSession(owner) && getSessionId() !== null) return;
      form.reset();
      clearSession();
      queryClient.clear();
      showSuccessToast(t("users.toast.passwordChangedSignIn"));
      navigate("/login", { replace: true });
      notifyAuthChange();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        form.setFieldError("currentPassword", t("users.wrongCurrentPassword"));
      } else {
        setError(
          saveErrorMessage(err, t, {
            failedStatus: "users.changeFailedStatus",
            failed: "users.changeFailedNetwork",
          }),
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Stack gap="md">
      <PageHeader title={t("users.changePasswordTitle")} description={t("users.changePasswordHint")} />
      <Paper withBorder p="xl" maw={FORM_MAX_WIDTH}>
        <form onSubmit={form.onSubmit(onSubmit)} noValidate>
          <Stack>
            <PasswordInput
              label={t("users.currentPassword")}
              autoComplete="current-password"
              required
              {...field("currentPassword")}
            />
            <PasswordInput
              label={t("users.newPassword")}
              autoComplete="new-password"
              required
              {...field("password")}
            />
            <PasswordInput
              label={t("users.confirmPassword")}
              autoComplete="new-password"
              required
              {...field("confirm")}
            />
            {error && (
              <Alert color="red" variant="light">
                {error}
              </Alert>
            )}
            <Group justify="flex-end">
              <Button type="submit" loading={submitting}>
                {t("common.action.save")}
              </Button>
            </Group>
          </Stack>
        </form>
      </Paper>
    </Stack>
  );
}
