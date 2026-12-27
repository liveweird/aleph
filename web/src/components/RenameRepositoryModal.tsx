import { useTranslation } from "react-i18next";
import { Alert, Button, Group, Modal, Stack, TextInput } from "@mantine/core";
import type { useRenameRepository } from "../hooks/useRenameRepository";
import { MAX_REPOSITORY_NAME_LENGTH } from "../utils/repositoryName";

/** The dialog driven by useRenameRepository. A repository's folder never changes, so only its name is asked. */
export default function RenameRepositoryModal({ rename }: { rename: ReturnType<typeof useRenameRepository> }) {
  const { t } = useTranslation();
  const { opened, form, failure, pending, cancel, submit } = rename;
  return (
    <Modal opened={opened} onClose={cancel} title={t("repositories.renameTitle")} centered>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Stack gap="md">
          <TextInput
            label={t("common.field.name")}
            required
            data-autofocus
            maxLength={MAX_REPOSITORY_NAME_LENGTH}
            {...form.getInputProps("name")}
          />
          {failure && (
            <Alert color="red" variant="light" title={t("repositories.renameFailed")}>
              {failure}
            </Alert>
          )}
          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={cancel} disabled={pending}>
              {t("common.action.cancel")}
            </Button>
            <Button type="submit" loading={pending}>
              {t("common.action.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
