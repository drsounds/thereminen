import { useTranslation } from "react-i18next";
import { Hint, PanelButton } from "@/components/rows";
import { SettingRow } from "@/components/SettingRow";
import { BUILTIN_SAMPLES } from "@/core/audio/builtinSamples";
import { useSamples } from "@/core/audio/sampleStore";
import { useUpload } from "./useUpload";

/** Chooses a sample from the library, with a shortcut to upload a new one. */
export function SamplePicker({
  labelKey,
  value,
  onPick,
}: {
  labelKey: string;
  value: string;
  onPick: (id: string) => void;
}) {
  const { t } = useTranslation();
  const samples = useSamples();
  const { upload, status } = useUpload((s) => onPick(s.id));
  const options = [
    ...BUILTIN_SAMPLES.map((s) => ({ id: s.id as string, name: t(s.nameKey) })),
    ...samples.map(({ id, name }) => ({ id, name })),
  ];
  const index = Math.max(
    0,
    options.findIndex((o) => o.id === value),
  );
  const pick = (i: number) => onPick(options[Math.max(0, Math.min(options.length - 1, i))].id);
  return (
    <>
      <SettingRow
        label={t(labelKey)}
        value={options[index].name}
        options={options.map((o) => o.name)}
        selectedIndex={index}
        onSelectIndex={pick}
        onDec={() => pick(index - 1)}
        onInc={() => pick(index + 1)}
      />
      <PanelButton onClick={upload} disabled={status === "busy"}>
        {status === "busy" ? t("samples.reading") : t("samples.upload")}
      </PanelButton>
      {status !== "idle" && status !== "busy" && <Hint>{t(`samples.status.${status}`)}</Hint>}
    </>
  );
}
