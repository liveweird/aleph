import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Group, List, Modal, Radio, ScrollArea, Stack, Text, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ParseKeys } from "i18next";
import {
  createRepository,
  listRepositoryCandidates,
  REPOSITORY_LOCATION_TAKEN,
  REPOSITORY_NAME_TAKEN,
  type Refusal,
  type RepositoryCandidate,
} from "../api/repositories";
import { ApiError } from "../api/http";
import { MAX_REPOSITORY_NAME_LENGTH, repositoryNameError } from "../utils/repositoryName";
import { loadErrorMessage, saveErrorMessage } from "../utils/saveError";
import { showSuccessToast } from "../utils/toast";
import FolderPath from "./FolderPath";
import LoadingBlock from "./LoadingBlock";

/** Why a folder cannot be added, in plain words. */
const REFUSAL_KEYS: Record<Refusal, ParseKeys> = {
  SYMLINK: "repositories.refusal.SYMLINK",
  GIT_FILE: "repositories.refusal.GIT_FILE",
  COMMONDIR: "repositories.refusal.COMMONDIR",
  ALTERNATES: "repositories.refusal.ALTERNATES",
  UNREADABLE: "repositories.refusal.UNREADABLE",
  UNSAFE_NAME: "repositories.refusal.UNSAFE_NAME",
};

/** A longer list than this gets a field to narrow it. */
const FIND_FROM = 10;

/**
 * Registering a repository: the administrator picks one of the folders the worker found and names it.
 * Those that can be added come first; each of the others says why not. Kept mounted and driven by
 * `opened`, so that focus returns to the button that opened it.
 */
export default function AddRepositoryModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [find, setFind] = useState("");
  // What no field caused.
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm({ initialValues: { location: "", name: "" } });
  const candidates = useQuery({
    queryKey: ["repository-candidates"],
    queryFn: listRepositoryCandidates,
    enabled: opened,
    staleTime: 0,
  });

  function reset() {
    form.reset();
    setFind("");
    setFailure(null);
  }

  /** Puts a refusal on the field that caused it. */
  async function showError(err: unknown, sent: { location: string }) {
    const type = err instanceof ApiError ? err.type : undefined;
    const badRequest = err instanceof ApiError && err.status === 400;
    const generic = () =>
      setFailure(
        saveErrorMessage(err, t, {
          failedStatus: "common.error.createFailedStatus",
          failed: "common.error.createFailedNetwork",
        }),
      );
    if (type === REPOSITORY_NAME_TAKEN) {
      form.setFieldError("name", t("repositories.nameTaken"));
    } else if (type === REPOSITORY_LOCATION_TAKEN || badRequest) {
      // A folder that was listed may have gone or changed since: the list is asked for again.
      const fresh = await candidates.refetch();
      if (type === REPOSITORY_LOCATION_TAKEN) form.setFieldError("location", t("repositories.locationTaken"));
      else if (fresh.isError) generic();
      // A 400 does not say which field: a folder that is still listed as fit leaves the name.
      else if (fresh.data?.items.some((item) => item.location === sent.location && item.status === "OK")) {
        form.setFieldError("name", t("repositories.nameRefused"));
      } else form.setFieldError("location", t("repositories.folderGone"));
    } else {
      generic();
    }
  }

  // The callbacks are the mutation's own, so it stays pending, and the dialog open, until they are done.
  const create = useMutation({
    mutationFn: createRepository,
    onSuccess: async () => {
      reset();
      onClose();
      showSuccessToast(t("repositories.toast.added"));
      await queryClient.invalidateQueries({ queryKey: ["repositories"] });
    },
    onError: showError,
  });

  function close() {
    if (create.isPending) return;
    reset();
    onClose();
  }

  const items = candidates.data?.items ?? [];
  const usable = items.filter((item) => item.status === "OK");
  const refused = items.filter((item) => item.status === "REFUSED");
  // A folder that left the list is no longer chosen.
  const chosen = usable.some((item) => item.location === form.values.location) ? form.values.location : "";
  const wanted = (item: RepositoryCandidate) =>
    item.location === chosen || item.location.toLowerCase().includes(find.trim().toLowerCase());

  function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(null);
    const errors = {
      location: chosen ? null : t("repositories.validation.folderRequired"),
      name: repositoryNameError(t, form.values.name),
    };
    form.setErrors(errors);
    if (!errors.location && !errors.name) create.mutate({ location: chosen, name: form.values.name.trim() });
  }

  const renderChoices = () => (
    <>
      {candidates.data?.truncated && (
        <Text size="sm" c="dimmed">
          {t("repositories.truncated")}
        </Text>
      )}
      {items.length > FIND_FROM && (
        <TextInput label={t("repositories.findFolder")} value={find} onChange={(e) => setFind(e.currentTarget.value)} />
      )}
      {/* The viewport takes focus, so that a keyboard can scroll a list that holds no control. */}
      <ScrollArea.Autosize mah="40dvh" type="auto" offsetScrollbars viewportProps={{ tabIndex: 0 }}>
        <Stack gap="md">
          {usable.length > 0 ? (
            <Radio.Group
              label={t("repositories.usableFolders")}
              value={chosen}
              onChange={(value) => form.setFieldValue("location", value)}
              error={form.errors.location}
            >
              <Stack gap="xs" mt="xs">
                {usable.filter(wanted).map((item) => (
                  <Radio key={item.location} value={item.location} label={<FolderPath location={item.location} />} />
                ))}
              </Stack>
            </Radio.Group>
          ) : (
            <Text size="sm">{t("repositories.noneUsable")}</Text>
          )}
          {refused.length > 0 && (
            <div>
              <Text size="sm" fw={500} id="refused-folders">
                {t("repositories.refusedFolders")}
              </Text>
              <List listStyleType="none" spacing="xs" mt="xs" size="sm" aria-labelledby="refused-folders">
                {refused.filter(wanted).map((item) => (
                  <List.Item key={item.location} styles={{ itemWrapper: { display: "block" } }}>
                    <FolderPath location={item.location} />
                    {item.refusal && (
                      <Text size="xs" c="dimmed">
                        {t(REFUSAL_KEYS[item.refusal])}
                      </Text>
                    )}
                  </List.Item>
                ))}
              </List>
            </div>
          )}
        </Stack>
      </ScrollArea.Autosize>
    </>
  );

  const renderCandidates = () => {
    if (candidates.isLoading) return <LoadingBlock />;
    if (!candidates.data) {
      return (
        <Alert color="red" variant="light" title={t("repositories.candidatesFailed")}>
          {loadErrorMessage(candidates.error, t)}
        </Alert>
      );
    }
    if (items.length === 0) return <Text size="sm">{t("repositories.nothingFound")}</Text>;
    return renderChoices();
  };

  return (
    <Modal opened={opened} onClose={close} title={t("repositories.addTitle")} centered size="lg">
      <form noValidate onSubmit={submit}>
        <Stack gap="md">
          {renderCandidates()}
          {/* With no folder left to choose among, the reason still has to be said. */}
          {usable.length === 0 && form.errors.location && (
            <Alert color="red" variant="light">
              {form.errors.location}
            </Alert>
          )}
          {usable.length > 0 && (
            <TextInput label={t("common.field.name")} required maxLength={MAX_REPOSITORY_NAME_LENGTH} {...form.getInputProps("name")} />
          )}
          {failure && (
            <Alert color="red" variant="light" title={t("repositories.addFailed")}>
              {failure}
            </Alert>
          )}
          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={close} disabled={create.isPending}>
              {t("common.action.cancel")}
            </Button>
            {usable.length > 0 && (
              <Button type="submit" loading={create.isPending}>
                {t("repositories.add")}
              </Button>
            )}
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
