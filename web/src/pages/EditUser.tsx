import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, Navigate, useNavigate, useParams } from "react-router-dom";
import { Alert, Button, Group, Paper, Stack } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getUser, setUserLanguage, updateUser, type UserResponse } from "../api/users";
import { ApiError, ownsCurrentSession, sessionBoundary } from "../api/http";
import { getUserId, isAdmin } from "../api/session";
import i18n, { asSupportedLanguage } from "../i18n";
import EditPageLoadState from "../components/EditPageLoadState";
import PageHeader from "../components/PageHeader";
import UserFormFields from "../components/UserFormFields";
import { FORM_MAX_WIDTH } from "../utils/layout";
import { loadErrorMessage, saveErrorMessage } from "../utils/saveError";
import { showSuccessToast } from "../utils/toast";
import { EMPTY_USER_FORM, rolesOf, userFormValidation, type UserFormValues } from "../utils/userForm";

/** What an edit changes, as far as it matters to the two 409s and to the target's sessions. */
function changesOf(stored: UserResponse, values: UserFormValues) {
  const wasAdmin = stored.roles.includes("ADMIN");
  return {
    email: values.email.trim().toLowerCase() !== stored.email.toLowerCase(),
    role: values.admin !== wasAdmin,
    demotion: wasAdmin && !values.admin,
    language: values.language !== asSupportedLanguage(stored.language),
  };
}

export default function EditUser() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<UserFormValues>({
    initialValues: EMPTY_USER_FORM,
    validate: userFormValidation(t),
  });

  const idIsValid = Number.isInteger(id) && id >= 0;

  const { data, isLoading, isError, error: fetchError } = useQuery({
    queryKey: ["user", id],
    queryFn: () => getUser(id),
    enabled: idIsValid && isAdmin(),
    retry: false,
  });

  // Derived, not effect-set: initialize applies once (the guarded-initialize idiom).
  if (data && !form.initialized) {
    form.initialize({
      name: data.name,
      email: data.email,
      admin: data.roles.includes("ADMIN"),
      language: asSupportedLanguage(data.language),
    });
  }

  if (!isAdmin()) return <Navigate to="/" replace />;
  if (!idIsValid) return <Navigate to="/users" replace />;

  async function save(stored: UserResponse, values: UserFormValues) {
    const owner = sessionBoundary();
    const changes = changesOf(stored, values);
    const self = getUserId() === id;
    const saveLanguage = async () => {
      if (!changes.language) return;
      await setUserLanguage(id, values.language);
      // One's own account applies the language immediately; others at their next sign-in.
      if (self && ownsCurrentSession(owner)) await i18n.changeLanguage(values.language);
    };
    // A new email or role ends the target's sessions. When the target is the caller, the language
    // has to go first: after the update this session could no longer send it.
    const endsOwnSession = self && (changes.email || changes.role);
    if (endsOwnSession) await saveLanguage();
    await updateUser(id, { name: values.name.trim(), email: values.email.trim(), roles: rolesOf(values) });
    // Otherwise it goes after the update, so that a refused update changes nothing.
    if (!endsOwnSession) await saveLanguage();
  }

  function showSaveError(err: unknown, stored: UserResponse, values: UserFormValues) {
    if (err instanceof ApiError && err.status === 409) {
      // The contract answers both conflicts with a bare 409, so what the edit changed tells them
      // apart; only an edit that demotes AND renames the address needs the server's detail.
      const changes = changesOf(stored, values);
      const lastAdmin = changes.demotion && (!changes.email || /administrator/i.test(err.detail ?? ""));
      if (lastAdmin) setError(t("users.lastAdminError"));
      else form.setFieldError("email", t("users.emailAlreadyInUse"));
      return;
    }
    setError(
      saveErrorMessage(err, t, {
        notFound: "users.userGone",
        failedStatus: "common.error.saveFailedStatus",
        failed: "common.error.saveFailedNetwork",
      }),
    );
  }

  async function onSubmit(stored: UserResponse, values: UserFormValues) {
    setError(null);
    setSubmitting(true);
    try {
      await save(stored, values);
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["user", id] });
      showSuccessToast(t("users.toast.saved"));
      navigate("/users", { replace: true });
    } catch (err) {
      showSaveError(err, stored, values);
    } finally {
      setSubmitting(false);
    }
  }

  const notFound = fetchError instanceof ApiError && fetchError.status === 404;

  return (
    <Stack gap="md">
      <PageHeader title={t("users.editUser")} backTo={{ to: "/users", label: t("users.title") }} />
      <Paper withBorder p="xl" maw={FORM_MAX_WIDTH}>
        <Stack>
          {!data || isError ? (
            <EditPageLoadState
              isLoading={isLoading}
              message={notFound ? t("users.userNotFound") : loadErrorMessage(fetchError, t)}
              backTo="/users"
              backLabel={t("users.backToUsers")}
            />
          ) : (
            <form onSubmit={form.onSubmit((values) => onSubmit(data, values))} noValidate>
              <Stack>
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
                    {t("common.action.save")}
                  </Button>
                </Group>
              </Stack>
            </form>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}
