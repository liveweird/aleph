import { useId, useState, type FormEvent } from "react";
import { Box, Button, Group, Popover, Select, Stack, Text, TextInput } from "@mantine/core";
import { IconCalendar } from "@tabler/icons-react";
import type { ParseKeys, TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { usePeriod } from "../hooks/usePeriod";
import { formatCount } from "../utils/format";
import {
  isDay,
  parseLast,
  PERIOD_CONTROL_ID,
  PERIOD_PRESETS,
  periodDays,
  periodRange,
  type Period,
  type PeriodUnit,
} from "../utils/period";

const WHOLE = "whole";
/** The dates that are chosen, shown as the value; and the entry that asks for others. */
const DATES = "dates";
const CUSTOM = "custom";

// What an address may ask for beside the presets.
const OTHER_LAST: Record<PeriodUnit, ParseKeys> = { d: "period.days", w: "period.weeks", m: "period.months" };

function lastLabel(t: TFunction, last: string, language: string | undefined): string {
  const preset = PERIOD_PRESETS.find((one) => one.last === last);
  if (preset) return t(preset.label);
  const { count, unit } = parseLast(last)!;
  return t(OTHER_LAST[unit], { count, value: formatCount(count, language) });
}

type Field = "since" | "until";

/** Two days of one's own. Either may stay empty. */
function Dates({ from, onApply }: { from: Period; onApply: (period: Period) => void }) {
  const { t } = useTranslation();
  const [days, setDays] = useState<Record<Field, string>>({ since: from.since ?? "", until: from.until ?? "" });
  const [fault, setFault] = useState<{ field: Field; words: ParseKeys }>();
  const hint = useId();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const inputs = [...event.currentTarget.querySelectorAll("input")];
    for (const [index, field] of (["since", "until"] as const).entries()) {
      // A date that is half written, or written wrong, reads as empty, which would leave the side open unasked.
      if (inputs[index].validity?.badInput || (days[field] !== "" && !isDay(days[field]))) {
        setFault({ field, words: "period.badDay" });
        return;
      }
    }
    const { since, until } = days;
    if (since && until && since > until) {
      setFault({ field: "until", words: "period.invalid" });
      return;
    }
    onApply({ ...(since && { since }), ...(until && { until }) });
  };

  const input = (field: Field, label: ParseKeys) => (
    <TextInput
      type="date"
      size="xs"
      label={t(label)}
      min="1970-01-01"
      max="9999-12-31"
      value={days[field]}
      data-autofocus={field === "since" || undefined}
      error={fault?.field === field && t(fault.words)}
      errorProps={{ role: "alert" }}
      // The hint is written once under both, and this copy, which takes no room, makes it each field's description.
      description={t("period.daysHint")}
      descriptionProps={{ id: `${hint}-${field}`, display: "none" }}
      onChange={(event) => {
        setDays({ ...days, [field]: event.currentTarget.value });
        setFault(undefined);
      }}
    />
  );

  return (
    <form noValidate onSubmit={submit}>
      <Stack gap="xs">
        {input("since", "period.from")}
        {input("until", "period.to")}
        <Text size="xs" c="dimmed" aria-hidden="true">
          {t("period.daysHint")}
        </Text>
        <Group justify="flex-end">
          <Button type="submit" size="xs" disabled={!days.since && !days.until}>
            {t("period.apply")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

/** Which part of the history the numbers of a repository's pages count. */
export default function PeriodControl({ commitTime }: { commitTime: number }) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage;
  const { period, setPeriod } = usePeriod();
  const [editing, setEditing] = useState(false);
  const value = period ? (period.last ?? DATES) : WHOLE;
  const other = period?.last && !PERIOD_PRESETS.some((one) => one.last === period.last) ? period.last : undefined;
  const options = [
    { value: WHOLE, label: t("period.whole") },
    ...PERIOD_PRESETS.map(({ last }) => ({ value: last, label: lastLabel(t, last, language) })),
    ...(other ? [{ value: other, label: lastLabel(t, other, language) }] : []),
    ...(value === DATES ? [{ value: DATES, label: periodRange(t, period!, language) }] : []),
    { value: CUSTOM, label: t("period.custom") },
  ];

  const choose = (chosen: string) => {
    setEditing(chosen === CUSTOM);
    if (chosen === CUSTOM || chosen === value) return;
    setPeriod(chosen === WHOLE ? undefined : { last: chosen });
  };

  return (
    <Popover
      opened={editing}
      onChange={setEditing}
      position="bottom-end"
      width={250}
      shadow="md"
      withArrow
      trapFocus
      returnFocus
      // The target is a box around the select, which has its own roles.
      withRoles={false}
    >
      <Popover.Target>
        <Box>
          <Select
            id={PERIOD_CONTROL_ID}
            size="xs"
            w={230}
            aria-label={t("period.label")}
            leftSection={<IconCalendar size={14} aria-hidden="true" />}
            data={options}
            value={value}
            allowDeselect={false}
            maxDropdownHeight={320}
            onOptionSubmit={choose}
          />
        </Box>
      </Popover.Target>
      <Popover.Dropdown role="dialog" aria-label={t("period.custom")}>
        {editing && (
          <Dates
            from={period ? periodDays(period, commitTime) : {}}
            onApply={(next) => {
              setEditing(false);
              setPeriod(next);
              document.getElementById(PERIOD_CONTROL_ID)?.focus();
            }}
          />
        )}
      </Popover.Dropdown>
    </Popover>
  );
}
