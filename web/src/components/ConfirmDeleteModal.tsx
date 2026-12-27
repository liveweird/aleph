import { type ReactNode } from "react";
import { Alert, Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { DeleteConfirm } from "../hooks/useDeleteConfirm";

/** The shared destructive-action modal driven by useDeleteConfirm; errors render inline. */
export default function ConfirmDeleteModal<T>({
  confirm,
  title,
  errorTitle,
  body,
  errorMessage,
  confirmLabel,
}: {
  confirm: DeleteConfirm<T>;
  title: string;
  errorTitle: string;
  body: (target: T) => ReactNode;
  errorMessage: (error: unknown) => string;
  /** The destructive button, when the action is not called "Delete". */
  confirmLabel?: string;
}) {
  const { t } = useTranslation();
  const { target, opened, cancelDelete, confirmDelete, mutation } = confirm;
  return (
    <Modal opened={opened} onClose={cancelDelete} title={title} centered>
      <Stack gap="md">
        {target && <Text component="div">{body(target)}</Text>}
        {mutation.isError && (
          <Alert color="red" variant="light" title={errorTitle}>
            {errorMessage(mutation.error)}
          </Alert>
        )}
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={cancelDelete} disabled={mutation.isPending}>
            {t("common.action.cancel")}
          </Button>
          <Button color="red" onClick={confirmDelete} loading={mutation.isPending}>
            {confirmLabel ?? t("common.action.delete")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
