import { NumberRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { REVERB_DEFAULTS } from "./settings";

export function ReverbPanel() {
  const [s, set] = useSettings(REVERB_DEFAULTS);
  const row = { s, set };
  return (
    <>
      <NumberRow {...row} k="reverbMix" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="reverbTime" min={0.2} max={15} step={0.1} unit=" s" />
      <NumberRow {...row} k="reverbSize" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="reverbDamping" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="reverbPreDelay" min={0} max={250} step={5} unit=" ms" />
    </>
  );
}
