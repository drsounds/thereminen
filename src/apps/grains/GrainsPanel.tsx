import { SamplePicker } from "@/apps/samples/SamplePicker";
import { NumberRow, ToggleRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { GRAINS_DEFAULTS } from "./settings";

export function GrainsPanel() {
  const [s, set] = useSettings(GRAINS_DEFAULTS);
  const row = { s, set };
  return (
    <>
      <NumberRow {...row} k="grainLevel" min={0} max={100} step={5} unit=" %" />
      <SamplePicker
        labelKey="dial.grainSample"
        value={s.grainSample}
        onPick={(id) => set("grainSample", id)}
      />
      <NumberRow {...row} k="grainSize" min={10} max={500} step={5} unit=" ms" />
      <NumberRow {...row} k="grainDensity" min={1} max={80} unit=" /s" />
      <NumberRow {...row} k="grainPosition" min={0} max={100} unit=" %" />
      <NumberRow {...row} k="grainDrift" min={-100} max={100} unit=" %/s" />
      <NumberRow {...row} k="grainSpray" min={0} max={100} unit=" %" />
      <NumberRow {...row} k="grainScatter" min={0} max={1200} step={5} unit=" cent" />
      <NumberRow {...row} k="grainSpread" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="grainReverse" min={0} max={100} step={5} unit=" %" />
      <ToggleRow {...row} k="grainFollow" />
    </>
  );
}
