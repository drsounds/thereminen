import { useTranslation } from "react-i18next";
import { Hint, NumberRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { noteName } from "@/core/performance/music";
import { KEYS_BASE_RANGE } from "./KeysRuntime";
import { KEYS_DEFAULTS } from "./settings";

export function KeysPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(KEYS_DEFAULTS);
  const row = { s, set };
  const [min, max] = KEYS_BASE_RANGE;
  return (
    <>
      <NumberRow {...row} k="keysLevel" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="keysBase" min={min} max={max} step={12} format={noteName} />
      <NumberRow {...row} k="keysAttack" min={0} max={2000} step={5} unit=" ms" />
      <NumberRow {...row} k="keysRelease" min={10} max={5000} step={10} unit=" ms" />
      <Hint>{t("keys.hint")}</Hint>
    </>
  );
}
