import { useState } from "react";
import { useTranslation } from "react-i18next";
import { GRAINS_DEFAULTS } from "@/apps/grains/settings";
import { IMPULSE_DEFAULTS } from "@/apps/impulse-response/settings";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Hint, Item, PanelButton, SmallButton } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { deleteSample, updateSample, useSamples, type SampleInfo } from "@/core/audio/sampleStore";
import { noteName } from "@/core/performance/music";
import { useUpload } from "./useUpload";

export function SamplesPanel() {
  const { t } = useTranslation();
  const samples = useSamples();
  const [grains, setGrains] = useSettings(GRAINS_DEFAULTS);
  const [impulse, setImpulse] = useSettings(IMPULSE_DEFAULTS);
  const { upload, status } = useUpload();
  const [removing, setRemoving] = useState<SampleInfo | null>(null);

  const usedAsImpulse = (id: string) => impulse.irSource === "sample" && impulse.irSample === id;
  const root = (s: SampleInfo, by: number) =>
    void updateSample(s.id, { rootNote: Math.max(0, Math.min(127, s.rootNote + by)) });

  return (
    <>
      <Hint>{t("samples.hint")}</Hint>
      <PanelButton onClick={upload} disabled={status === "busy"}>
        {status === "busy" ? t("samples.reading") : t("samples.upload")}
      </PanelButton>
      {status !== "idle" && status !== "busy" && <Hint>{t(`samples.status.${status}`)}</Hint>}
      {samples.length === 0 && <Hint>{t("samples.empty")}</Hint>}
      {samples.map((s) => (
        <Item key={s.id} title={s.name} detail={`${s.duration.toFixed(1)} s`}>
          <SmallButton
            pressed={grains.grainSample === s.id}
            onClick={() => setGrains("grainSample", s.id)}
          >
            {t("samples.useAsGrains")}
          </SmallButton>
          <SmallButton
            pressed={usedAsImpulse(s.id)}
            onClick={() => {
              setImpulse("irSample", s.id);
              setImpulse("irSource", "sample");
            }}
          >
            {t("samples.useAsImpulse")}
          </SmallButton>
          <span className="flex items-center gap-1">
            <SmallButton onClick={() => root(s, -1)}>−</SmallButton>
            <span className="ui-ink-muted min-w-[5.5rem] text-center text-[11px]">
              {t("samples.root", { note: noteName(s.rootNote) })}
            </span>
            <SmallButton onClick={() => root(s, 1)}>+</SmallButton>
          </span>
          <SmallButton onClick={() => setRemoving(s)}>{t("common.delete")}</SmallButton>
        </Item>
      ))}
      <ConfirmDialog
        open={!!removing}
        title={t("samples.deleteTitle", { name: removing?.name })}
        message={t("samples.deleteMessage")}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) void deleteSample(removing.id);
          setRemoving(null);
        }}
      />
    </>
  );
}
