import { useState } from "react";
import { useForm } from "@mantine/form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { REPOSITORY_NAME_TAKEN, updateRepository, type RepositoryResponse } from "../api/repositories";
import { ApiError } from "../api/http";
import { MAX_REPOSITORY_NAME_LENGTH, nameError, trimmedName } from "../utils/name";
import { saveErrorMessage } from "../utils/saveError";
import { showSuccessToast } from "../utils/toast";

/**
 * Renaming a repository in a dialog (components/RenameRepositoryModal): the hook owns the dialog's
 * state, the form and the request, like useDeleteConfirm does for a removal.
 */
export function useRenameRepository() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<RepositoryResponse | null>(null);
  const [opened, setOpened] = useState(false);
  // What no field caused.
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm({ initialValues: { name: "" } });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["repositories"] });

  const mutation = useMutation({
    mutationFn: (sent: { id: number; name: string }) => updateRepository(sent.id, { name: sent.name }),
    onSuccess: async () => {
      setOpened(false);
      showSuccessToast(t("repositories.toast.renamed"));
      await refresh();
    },
    onError: async (err) => {
      const status = err instanceof ApiError ? err.status : undefined;
      if (err instanceof ApiError && err.type === REPOSITORY_NAME_TAKEN) {
        form.setFieldError("name", t("repositories.nameTaken"));
      } else if (status === 400) {
        // The name is all that was sent.
        form.setFieldError("name", t("repositories.nameRefused"));
      } else {
        setFailure(
          saveErrorMessage(err, t, {
            notFound: "repositories.gone",
            failedStatus: "common.error.saveFailedStatus",
            failed: "common.error.saveFailedNetwork",
          }),
        );
        // The list behind the dialog still shows what is gone.
        if (status === 404) await refresh();
      }
    },
  });

  function request(row: RepositoryResponse) {
    setTarget(row);
    setFailure(null);
    form.setValues({ name: row.name });
    form.clearErrors();
    setOpened(true);
  }

  function cancel() {
    if (!mutation.isPending) setOpened(false);
  }

  function submit() {
    if (!target) return;
    setFailure(null);
    const error = nameError(t, form.values.name, MAX_REPOSITORY_NAME_LENGTH);
    form.setErrors({ name: error });
    if (!error) mutation.mutate({ id: target.id, name: trimmedName(form.values.name) });
  }

  return { target, opened, form, failure, pending: mutation.isPending, request, cancel, submit };
}
