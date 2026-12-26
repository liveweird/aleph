import { Alert, Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { ResetPassword } from "../hooks/useResetPassword";
import OneTimePasswordModal from "./OneTimePasswordModal";

/** The two steps driven by useResetPassword: the confirmation, then the one-time reveal. */
export default function ResetPasswordModals({ reset }: { reset: ResetPassword }) {
  const { t } = useTranslation();
  const { target, error, pending, revealed, cancel, confirm, closeReveal } = reset;
  return (
    <>
      <Modal opened={target !== null} onClose={cancel} title={t("users.resetTitle")} centered>
        {target && (
          <Stack gap="md">
            <Text>{t("users.resetBody", { name: target.name })}</Text>
            {error && (
              <Alert color="red" variant="light" title={t("users.resetFailedTitle")}>
                {error}
              </Alert>
            )}
            <Group justify="flex-end" gap="sm">
              <Button variant="default" onClick={cancel} disabled={pending}>
                {t("common.action.cancel")}
              </Button>
              <Button onClick={() => void confirm()} loading={pending}>
                {t("users.resetConfirm")}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
      <OneTimePasswordModal reveal={revealed} title={t("users.resetDoneTitle")} onClose={closeReveal} />
    </>
  );
}
