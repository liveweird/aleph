import { useState } from "react";
import { useForm } from "@mantine/form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { setRepositorySourceControl, type RepositoryResponse, type SourceControlBody } from "../api/repositories";
import { ApiError } from "../api/http";
import { saveErrorMessage } from "../utils/saveError";
import type { SourceHost } from "../utils/sourceLinks";
import { showSuccessToast } from "../utils/toast";

interface Values {
  choice: SourceControlBody["choice"];
  url: string;
  host: SourceHost | null;
}

/**
 * Saying where a repository's source is shown, in a dialog (components/SourceControlModal): the hook owns the dialog's
 * state, the form and the request, as `useRenameRepository` does for a name.
 */
export function useSourceControl() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<RepositoryResponse | null>(null);
  const [opened, setOpened] = useState(false);
  // What no field caused.
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm<Values>({ initialValues: { choice: "DETECTED", url: "", host: null } });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["repositories"] });

  const mutation = useMutation({
    mutationFn: (sent: { id: number; body: SourceControlBody }) => setRepositorySourceControl(sent.id, sent.body),
    onSuccess: async () => {
      setOpened(false);
      showSuccessToast(t("repositories.source.saved"));
      await refresh();
    },
    onError: async (err, sent) => {
      const status = err instanceof ApiError ? err.status : undefined;
      // The server says why in English; the address is all that a person writes, so it is what was refused.
      if (status === 400 && sent.body.choice === "SET") {
        form.setFieldError("url", t("repositories.source.urlRefused"));
      } else {
        setFailure(
          saveErrorMessage(err, t, {
            notFound: "repositories.gone",
            failedStatus: "common.error.saveFailedStatus",
            failed: "common.error.saveFailedNetwork",
          }),
        );
        // The page behind the dialog still shows what is gone.
        if (status === 404) await refresh();
      }
    },
  });

  function request(row: RepositoryResponse) {
    const { choice, url, host, detectedUrl, detectedHost } = row.sourceControl;
    setTarget(row);
    setFailure(null);
    // Another address starts from the one in force, else from the detected one: where its family is not known, as of an
    // SSH alias, only that is left to say.
    const set = choice === "SET";
    form.setValues({ choice, url: (set ? url : detectedUrl) ?? "", host: (set ? host : detectedHost) ?? null });
    form.clearErrors();
    setOpened(true);
  }

  function cancel() {
    if (!mutation.isPending) setOpened(false);
  }

  function submit() {
    if (!target) return;
    setFailure(null);
    form.clearErrors();
    const { choice, host } = form.values;
    if (choice !== "SET") {
      mutation.mutate({ id: target.id, body: { choice } });
      return;
    }
    const url = form.values.url.trim();
    if (!url) form.setFieldError("url", t("repositories.source.urlRequired"));
    if (!host) form.setFieldError("host", t("repositories.source.kindRequired"));
    if (url && host) mutation.mutate({ id: target.id, body: { choice, url, host } });
  }

  return { target, opened, form, failure, pending: mutation.isPending, request, cancel, submit };
}
