import { useTranslation } from "react-i18next";
import { ChoiceRow, Hint, NumberRow, PanelButton, ToggleRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { isWatching, useCamera } from "@/studio/studioStore";
import { openRoaming, roamingAvailable } from "./RoamingFeed";
import { HAND_SOURCES, HANDS_DEFAULTS, sourceOf } from "./settings";

export function HandsPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(HANDS_DEFAULTS);
  const { hands, status } = useCamera();
  const row = { s, set };
  const roaming = sourceOf(s) === "roaming";
  const on = isWatching(status);
  return (
    <>
      {hands && (
        <PanelButton onClick={() => (on ? hands.close() : hands.open(s))}>
          {roaming
            ? on
              ? t("roaming.turnOff")
              : t("roaming.turnOn")
            : on
              ? t("camera.turnOff")
              : t("camera.turnOn")}
        </PanelButton>
      )}
      {roamingAvailable() ? (
        <ChoiceRow
          {...row}
          k="handSource"
          options={HAND_SOURCES}
          labelOf={(v) => t(`roaming.source.${v}`)}
        />
      ) : (
        <Hint>{t("roaming.unavailable")}</Hint>
      )}
      {roaming ? (
        <>
          <Hint>{t("roaming.how")}</Hint>
          <PanelButton onClick={openRoaming}>{t("roaming.open")}</PanelButton>
        </>
      ) : (
        <LegacyCameraRows />
      )}
      <ToggleRow {...row} k="handsVisible" />
      <Hint>{t("camera.privacy")}</Hint>
    </>
  );
}

/** Dials for the camera and models in here. */
function LegacyCameraRows() {
  const { t } = useTranslation();
  const [s, set] = useSettings(HANDS_DEFAULTS);
  const row = { s, set };
  return (
    <>
      <ChoiceRow
        {...row}
        k="cameraFacing"
        options={["user", "environment"] as const}
        labelOf={(v) => t(`camera.facing.${v}`)}
      />
      <NumberRow {...row} k="cameraDim" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="handSmoothing" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="cameraFov" min={40} max={110} unit="°" />
    </>
  );
}
