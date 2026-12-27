import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import type { IndexJobErrorCode } from "../api/indexJobs";
import { JOB_DETAIL_LABELS, REFUSAL_LABELS } from "../utils/indexLabels";
import CodeText from "./CodeText";

/** The words for a detail, if it is one we know. `REF` means something else in a damaged repository. */
function detailLabel(code: IndexJobErrorCode | undefined, detail: string): ParseKeys | undefined {
  if (code === "REPOSITORY_CORRUPT" && detail === "REF") return "indexing.detail.REF_CHAIN";
  if (Object.hasOwn(JOB_DETAIL_LABELS, detail)) return JOB_DETAIL_LABELS[detail as keyof typeof JOB_DETAIL_LABELS];
  if (Object.hasOwn(REFUSAL_LABELS, detail)) return REFUSAL_LABELS[detail as keyof typeof REFUSAL_LABELS];
  return undefined;
}

/** The job's own word that narrows its error code. One we have no words for is shown as it is. */
export default function JobErrorDetail({ code, detail }: { code: IndexJobErrorCode | undefined; detail: string }) {
  const { t } = useTranslation();
  const label = detailLabel(code, detail);
  if (label) return t(label);
  return (
    <>
      {t("indexing.state.detail")} <CodeText text={detail} />
    </>
  );
}
