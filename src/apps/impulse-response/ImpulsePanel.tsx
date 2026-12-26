import { useTranslation } from "react-i18next";
import { SamplePicker } from "@/apps/samples/SamplePicker";
import { ChoiceRow, Hint, NumberRow, ToggleRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { IMPULSE_DEFAULTS, NOISE_COLORS } from "./settings";

export function ImpulsePanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(IMPULSE_DEFAULTS);
  const row = { s, set };
  return (
    <>
      <Hint>{t("impulse.hint")}</Hint>
      <NumberRow {...row} k="irMix" min={0} max={100} step={5} unit=" %" />
      <ChoiceRow
        {...row}
        k="irSource"
        options={["noise", "sample"] as const}
        labelOf={(v) => t(`impulse.source.${v}`)}
      />
      {s.irSource === "noise" ? (
        <ChoiceRow
          {...row}
          k="irNoise"
          options={NOISE_COLORS}
          labelOf={(v) => t(`impulse.noise.${v}`)}
        />
      ) : (
        <SamplePicker
          labelKey="dial.irSample"
          value={s.irSample}
          onPick={(id) => set("irSample", id)}
        />
      )}
      <NumberRow {...row} k="irLength" min={0.05} max={10} step={0.05} unit=" s" />
      <NumberRow {...row} k="irDecay" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="irDamping" min={0} max={100} step={5} unit=" %" />
      <NumberRow {...row} k="irPreDelay" min={0} max={500} step={5} unit=" ms" />
      <ToggleRow {...row} k="irReverse" />
    </>
  );
}
