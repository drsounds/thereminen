import { useTranslation } from "react-i18next";
import { ChoiceRow, NumberRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { NOTE_NAMES, noteName, SCALE_IDS } from "@/core/performance/music";
import { TUNING_DEFAULTS } from "./settings";

const ROOTS = NOTE_NAMES.map((_, i) => i);

export function TuningPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(TUNING_DEFAULTS);
  const row = { s, set };
  return (
    <>
      <NumberRow {...row} k="tuningLow" min={24} max={96} format={noteName} />
      <NumberRow {...row} k="tuningHigh" min={36} max={108} format={noteName} />
      <ChoiceRow
        {...row}
        k="tuningScale"
        options={SCALE_IDS}
        labelOf={(v) => t(`tuning.scale.${v}`)}
      />
      <ChoiceRow {...row} k="tuningRoot" options={ROOTS} labelOf={(v) => NOTE_NAMES[v]} />
      <NumberRow {...row} k="tuningCorrection" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="tuningGlide" min={0} max={500} step={5} unit=" ms" />
    </>
  );
}
