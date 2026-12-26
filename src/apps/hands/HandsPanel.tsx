import { useTranslation } from "react-i18next";
import { ChoiceRow, Hint, NumberRow, PanelButton, ToggleRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { useCamera } from "@/studio/studioStore";
import { HANDS_DEFAULTS } from "./settings";

export function HandsPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(HANDS_DEFAULTS);
  const { hands, status } = useCamera();
  const row = { s, set };
  const on = status.state === "on" || status.state === "starting";
  return (
    <>
      {hands && (
        <PanelButton
          onClick={() => (on ? hands.closeCamera() : void hands.openCamera(s.cameraFacing))}
        >
          {on ? t("camera.turnOff") : t("camera.turnOn")}
        </PanelButton>
      )}
      <ChoiceRow
        {...row}
        k="cameraFacing"
        options={["user", "environment"] as const}
        labelOf={(v) => t(`camera.facing.${v}`)}
      />
      <NumberRow {...row} k="cameraDim" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="handSmoothing" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="cameraFov" min={40} max={110} unit="°" />
      <ToggleRow {...row} k="handsVisible" />
      <Hint>{t("camera.privacy")}</Hint>
    </>
  );
}
