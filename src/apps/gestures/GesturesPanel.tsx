import { useTranslation } from "react-i18next";
import { ChoiceRow, Hint, NumberRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { MOD_TARGETS } from "@/core/performance/types";
import { GESTURES_DEFAULTS } from "./settings";

export function GesturesPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(GESTURES_DEFAULTS);
  const target = {
    s,
    set,
    options: MOD_TARGETS,
    labelOf: (v: (typeof MOD_TARGETS)[number]) => t(`gestures.target.${v}`),
  };
  return (
    <>
      <Hint>{t("gestures.hint")}</Hint>
      <ChoiceRow {...target} k="pinchVolumeHand" />
      <ChoiceRow {...target} k="pinchPitchHand" />
      <ChoiceRow {...target} k="tiltPitchHand" />
      <NumberRow s={s} set={set} k="gestureAmount" min={0} max={100} step={5} unit=" %" />
    </>
  );
}
