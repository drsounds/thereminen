import { useTranslation } from "react-i18next";
import { ChoiceRow, NumberRow, ToggleRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { THEREMIN_DEFAULTS } from "./settings";

export function ThereminPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(THEREMIN_DEFAULTS);
  const row = { s, set };
  return (
    <>
      <NumberRow {...row} k="masterVolume" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="pitchReach" min={10} max={60} unit=" cm" />
      <NumberRow {...row} k="volumeReach" min={8} max={40} unit=" cm" />
      <ChoiceRow
        {...row}
        k="noVolumeHand"
        options={["full", "hold", "silent"] as const}
        labelOf={(v) => t(`theremin.noVolumeHand.${v}`)}
      />
      <ToggleRow {...row} k="pinchToPlay" />
      <ToggleRow {...row} k="leftHanded" />
      <NumberRow {...row} k="depthInfluence" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="instrumentX" min={-100} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="instrumentY" min={-100} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="instrumentDistance" min={20} max={150} step={5} unit=" cm" />
      <NumberRow {...row} k="instrumentSize" min={30} max={150} step={5} unit=" %" />
      <ToggleRow {...row} k="noteGuide" />
      <ToggleRow {...row} k="instrumentVisible" />
    </>
  );
}
