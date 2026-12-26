import { useTranslation } from "react-i18next";
import { CHORDS_DEFAULTS } from "@/apps/chords/settings";
import { ChoiceRow, Hint, NumberRow, PanelButton, ToggleRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { HUM_DEFAULTS, HUM_INTERVALS, HUM_KEYS, HUM_ROLES, HUM_SNAPS } from "./settings";

export function HumPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(HUM_DEFAULTS);
  const [chords, setChords] = useSettings(CHORDS_DEFAULTS);
  const row = { s, set };
  return (
    <>
      <ToggleRow {...row} k="humOn" />
      <Hint>{t("hum.hint")}</Hint>
      {s.humOn && !chords.chordsOn && (
        <PanelButton onClick={() => setChords("chordsOn", true)}>{t("hum.chordsOff")}</PanelButton>
      )}
      <ChoiceRow
        {...row}
        k="humRole"
        options={HUM_ROLES}
        labelOf={(v) => t(`hum.roleValue.${v}`)}
      />
      <ChoiceRow
        {...row}
        k="humSnap"
        options={HUM_SNAPS}
        labelOf={(v) => t(`hum.snapValue.${v}`)}
      />
      <ChoiceRow
        {...row}
        k="humInterval"
        options={HUM_INTERVALS}
        labelOf={(v) => t(`hum.intervalValue.${v}`)}
      />
      <NumberRow {...row} k="humOctave" min={-1} max={3} />
      <NumberRow {...row} k="humLevel" min={0} max={100} step={5} unit=" %" />
      <Hint>{t("hum.phraseHint")}</Hint>
      <ChoiceRow {...row} k="humKey" options={HUM_KEYS} labelOf={(v) => t(`hum.keyValue.${v}`)} />
      <NumberRow {...row} k="humSensitivity" min={0} max={100} step={5} unit=" %" />
      <ToggleRow {...row} k="humHeadphones" />
      <Hint>{t("hum.headphonesHint")}</Hint>
    </>
  );
}
