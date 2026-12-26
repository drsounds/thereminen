import { useTranslation } from "react-i18next";
import { CHORDS_DEFAULTS } from "@/apps/chords/settings";
import { ChoiceRow, Hint, NumberRow, ToggleRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { useCamera } from "@/studio/studioStore";
import { useBodyminStatus } from "./bodyminLink";
import { BODYMIN_DEFAULTS, BODYMIN_STEPS } from "./settings";

export function BodyminPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(BODYMIN_DEFAULTS);
  const [{ chordsOn }] = useSettings(CHORDS_DEFAULTS);
  const { status: camera } = useCamera();
  const status = useBodyminStatus();
  const row = { s, set };
  let info = t("bodymin.hint");
  if (s.bodyminOn && status) info = t(`bodymin.status.${status}`);
  else if (s.bodyminOn && camera.state !== "on") info = t("bodymin.cameraHint");
  return (
    <>
      <ToggleRow {...row} k="bodyminOn" />
      <Hint>{info}</Hint>
      <Hint>{t("bodymin.how")}</Hint>
      <NumberRow {...row} k="bodyminSensitivity" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="bodyminStill" min={0} max={100} step={5} unit=" %" />
      <ChoiceRow
        {...row}
        k="bodyminSteps"
        options={BODYMIN_STEPS}
        labelOf={(v) => t(`bodymin.steps.${v}`)}
      />
      {s.bodyminSteps === "chord" && !chordsOn && <Hint>{t("bodymin.chordHint")}</Hint>}
      <NumberRow {...row} k="bodyminStepLevel" min={0} max={100} step={5} unit=" %" />
      <ToggleRow {...row} k="bodyminPosture" />
      <ToggleRow {...row} k="bodyminTurn" />
      <ToggleRow {...row} k="bodyminFigure" />
    </>
  );
}
