import { useTranslation } from "react-i18next";
import { useBodyminStatus } from "./bodyminLink";

/** What the body is seen doing, while it plays. */
export function BodyminDisplay() {
  const { t } = useTranslation();
  const status = useBodyminStatus();
  if (!status) return null;
  return (
    <p
      data-testid="bodymin"
      className="ui-surface ui-line-1 ui-ink rounded-full border px-4 py-2 text-center text-xs backdrop-blur-md"
    >
      {t(`bodymin.status.${status}`)}
    </p>
  );
}
