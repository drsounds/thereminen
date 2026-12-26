import { useTranslation } from "react-i18next";
import { ChoiceRow, NumberRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { TONE_DEFAULTS, WAVES } from "./settings";

export function TonePanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(TONE_DEFAULTS);
  const row = { s, set };
  return (
    <>
      <NumberRow {...row} k="toneLevel" min={0} max={100} step={5} unit=" %" />
      <ChoiceRow {...row} k="toneWave" options={WAVES} labelOf={(v) => t(`tone.wave.${v}`)} />
      <NumberRow {...row} k="toneBrightness" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="toneResonance" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="toneDrive" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="toneDetune" min={0} max={100} unit=" cent" />
      <NumberRow {...row} k="toneSub" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="vibratoDepth" min={0} max={100} unit=" cent" />
      <NumberRow {...row} k="vibratoRate" min={0.1} max={12} step={0.1} unit=" Hz" />
    </>
  );
}
