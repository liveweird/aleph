import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { Alert, Button, Group, Modal, Radio, Select, Stack, Text, TextInput } from "@mantine/core";
import type { RepositoryResponse, SourceControlBody } from "../api/repositories";
import type { useSourceControl } from "../hooks/useSourceControl";
import { hostOf, SOURCE_HOST_LABELS, type SourceHost } from "../utils/sourceLinks";
import CodeText from "./CodeText";

const CHOICE_LABELS = {
  DETECTED: "repositories.source.choice.DETECTED",
  SET: "repositories.source.choice.SET",
  NONE: "repositories.source.choice.NONE",
} as const satisfies Record<SourceControlBody["choice"], ParseKeys>;

/** What the last index read, which stands whatever is chosen. */
function Detected({ control }: { control: RepositoryResponse["sourceControl"] }) {
  const { t } = useTranslation();
  const { detectedUrl, detectedHost } = control;
  return (
    <div>
      <Text size="xs" c="dimmed" fw={600}>
        {t("repositories.source.detected")}
      </Text>
      {detectedUrl === undefined ? (
        <Text size="sm">{t("repositories.source.detectedNone")}</Text>
      ) : (
        <>
          <Text size="sm">
            <CodeText text={detectedUrl} />
          </Text>
          <Text size="xs">
            {t(detectedHost ? SOURCE_HOST_LABELS[detectedHost] : "repositories.source.unknownKind")}
          </Text>
        </>
      )}
    </div>
  );
}

/** The dialog driven by useSourceControl: what was detected, and which address the links of a repository lead to. */
export default function SourceControlModal({ source }: { source: ReturnType<typeof useSourceControl> }) {
  const { t } = useTranslation();
  const { target, opened, form, failure, pending, cancel, submit } = source;
  const control = target?.sourceControl;
  const unknownKind = control?.detectedUrl !== undefined && control.detectedHost === undefined;
  // Another choice in force may well have links, whatever was detected.
  const noLinks = unknownKind && control.choice === "DETECTED";
  const address = form.values.url.trim();
  const leadsTo = hostOf(address);
  // Whoever can write into the repository's folder chose this text, and saving it sends every reader there.
  const fromRepository = unknownKind && address === control.detectedUrl;
  return (
    <Modal opened={opened} onClose={cancel} title={t("repositories.source.title")} centered>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Stack gap="md">
          <Text size="sm">{t("repositories.source.intro")}</Text>
          {control && <Detected control={control} />}
          {noLinks && (
            <Alert color="gray" variant="light">
              {t("repositories.source.unknownHelp")}
            </Alert>
          )}
          <Radio.Group label={t("repositories.source.choice.label")} {...form.getInputProps("choice")}>
            <Stack gap="xs" mt="xs">
              {(Object.keys(CHOICE_LABELS) as SourceControlBody["choice"][]).map((choice) => (
                <Radio
                  key={choice}
                  value={choice}
                  disabled={pending}
                  label={t(CHOICE_LABELS[choice])}
                  data-autofocus={form.values.choice === choice || undefined}
                />
              ))}
            </Stack>
          </Radio.Group>
          {form.values.choice === "SET" && (
            <>
              <TextInput
                label={t("repositories.source.url")}
                description={
                  <>
                    {t("repositories.source.urlHint")}
                    {leadsTo !== undefined && (
                      <Text span inherit display="block" c="var(--mantine-color-text)" fw={600}>
                        {t("repositories.source.leadsTo", { host: leadsTo })}
                      </Text>
                    )}
                    {fromRepository && (
                      <Text span inherit display="block" c="var(--mantine-color-text)">
                        {t("repositories.source.checkHost")}
                      </Text>
                    )}
                  </>
                }
                // Under the field, where the host follows what is typed.
                inputWrapperOrder={["label", "input", "description", "error"]}
                required
                disabled={pending}
                type="url"
                // The server's limit is in bytes, and an address it takes is ASCII.
                maxLength={2000}
                {...form.getInputProps("url")}
              />
              <Select
                label={t("repositories.source.kind")}
                required
                allowDeselect={false}
                disabled={pending}
                data={(Object.keys(SOURCE_HOST_LABELS) as SourceHost[]).map((host) => ({
                  value: host,
                  label: t(SOURCE_HOST_LABELS[host]),
                }))}
                {...form.getInputProps("host")}
              />
            </>
          )}
          {failure && (
            <Alert color="red" variant="light" title={t("repositories.source.saveFailed")}>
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
