import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, Navigate, useNavigate } from "react-router-dom";
import { Alert, Button, Group, Paper, Stack } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useQueryClient } from "@tanstack/react-query";
import { createUser, EMAIL_TAKEN } from "../api/users";
import { ApiError, ownsCurrentSession, sessionBoundary } from "../api/http";
import { isAdmin } from "../api/session";
import OneTimePasswordModal from "../components/OneTimePasswordModal";
import PageHeader from "../components/PageHeader";
import UserFormFields from "../components/UserFormFields";
import { FORM_MAX_WIDTH } from "../utils/layout";
import { trimmedName } from "../utils/name";
import { generatePassword } from "../utils/password";
import { saveErrorMessage } from "../utils/saveError";
import { EMPTY_USER_FORM, rolesOf, userFormValidation, type UserFormValues } from "../utils/userForm";

export default function CreateUser() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Set on successful creation; the confirmation modal is the ONLY place this password ever
  // appears (the server stores just its hash), so closing the modal discards it for good.
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  const form = useForm<UserFormValues>({
    initialValues: EMPTY_USER_FORM,
    validate: userFormValidation(t),
  });

  if (!isAdmin()) return <Navigate to="/" replace />;

  async function onSubmit(values: UserFormValues) {
    setError(null);
    setSubmitting(true);
    const owner = sessionBoundary();
    const password = generatePassword();
    const email = values.email.trim();
    try {
      await createUser({ name: trimmedName(values.name), email, password, roles: rolesOf(values), language: values.language });
      // A password is never revealed to a later sign-in than the one that asked for it.
      if (!ownsCurrentSession(owner)) return;
      setCreated({ email: email.toLowerCase(), password });
      await queryClient.invalidateQueries({ queryKey: ["users"] });
    } catch (err) {
      if (err instanceof ApiError && err.type === EMAIL_TAKEN) {
        form.setFieldError("email", t("users.emailAlreadyInUse"));
      } else {
        setError(
          saveErrorMessage(err, t, {
            failedStatus: "common.error.createFailedStatus",
            failed: "common.error.createFailedNetwork",
          }),
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  function closeConfirmation() {
    setCreated(null); // the plaintext is dropped here, for good
    navigate("/users", { replace: true });
  }

  return (
    <Stack gap="md">
      <PageHeader title={t("users.createUser")} backTo={{ to: "/users", label: t("users.title") }} />
      <Paper withBorder p="xl" maw={FORM_MAX_WIDTH}>
        <form onSubmit={form.onSubmit(onSubmit)} noValidate>
          <Stack>
            {/* No password field: it is generated on submit and revealed exactly once. */}
            <UserFormFields form={form} />
            {error && (
              <Alert color="red" variant="light">
                {error}
              </Alert>
            )}
            <Group justify="flex-end" gap="sm">
              <Button component={RouterLink} to="/users" variant="default">
                {t("common.action.cancel")}
              </Button>
              <Button type="submit" loading={submitting}>
                {t("common.action.create")}
              </Button>
            </Group>
          </Stack>
        </form>
      </Paper>

      <OneTimePasswordModal reveal={created} title={t("users.createdTitle")} onClose={closeConfirmation} />
    </Stack>
  );
}
