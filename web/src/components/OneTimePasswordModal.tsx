import { useTranslation } from "react-i18next";
import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import RevealablePassword from "./RevealablePassword";

/**
 * One-time reveal of a generated password: a new account's, or one an administrator reset.
 * Deliberate close only (no click-outside / Escape) so the password can't be lost by accident —
 * after closing it is unrecoverable by design (the server stores only its hash).
 */
export default function OneTimePasswordModal({
  reveal,
  title,
  onClose,
}: {
  /** The revealed credentials, or null while the modal is closed. */
  reveal: { email: string; password: string } | null;
  title: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal
      opened={reveal !== null}
      onClose={onClose}
      title={title}
      centered
      closeOnClickOutside={false}
      closeOnEscape={false}
    >
      {reveal && (
        <Stack gap="md">
          <Text>{t("users.generatedPasswordNote", { email: reveal.email })}</Text>
          <RevealablePassword password={reveal.password} copyLabel={t("users.copyPassword")} />
          <Group justify="flex-end">
            <Button onClick={onClose}>{t("common.action.close")}</Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
