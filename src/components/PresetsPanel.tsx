import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Hint, Item, PanelButton, SmallButton } from "@/components/rows";
import { getSettings, replaceSettings } from "@/core/apps/settings";
import { pickFileFromDevice, saveFileToDevice } from "@/lib/deviceFiles";
import {
  deletePreset,
  parsePresetFile,
  presetToFile,
  savePreset,
  usePresets,
  type Preset,
} from "@/lib/presets";

type Question = { kind: "load" | "delete"; preset: Preset } | { kind: "reset" };

export function PresetsPanel() {
  const { t } = useTranslation();
  const presets = usePresets();
  const [name, setName] = useState("");
  const [question, setQuestion] = useState<Question | null>(null);
  const [error, setError] = useState<string | null>(null);
  const report = (e: unknown) => {
    console.error(e);
    setError(t("presets.failed", { message: e instanceof Error ? e.message : String(e) }));
  };

  const save = () => {
    setError(null);
    savePreset(name.trim() || t("presets.unnamed"), getSettings()).then(() => setName(""), report);
  };
  const importPreset = () => {
    setError(null);
    pickFileFromDevice(
      "application/json,.json",
      (file) =>
        void file
          .text()
          .then(parsePresetFile)
          .then((p) => savePreset(p.name, p.settings))
          .catch(report),
      { onError: report },
    );
  };
  const confirm = () => {
    if (question?.kind === "load") replaceSettings(question.preset.settings);
    if (question?.kind === "delete") void deletePreset(question.preset.id).catch(report);
    if (question?.kind === "reset") replaceSettings({});
    setQuestion(null);
  };

  return (
    <>
      <div className="flex gap-2 py-1">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
          placeholder={t("presets.namePlaceholder")}
          aria-label={t("presets.namePlaceholder")}
          className="ui-tint-1 ui-ink ui-placeholder min-w-0 flex-1 rounded-full border px-4 py-2 text-sm outline-none"
        />
        <button
          type="button"
          onClick={save}
          className="ui-btn shrink-0 rounded-full border px-4 text-xs font-medium"
        >
          {t("common.save")}
        </button>
      </div>
      {error && <Hint>{error}</Hint>}
      {presets.length === 0 && <Hint>{t("presets.empty")}</Hint>}
      {presets.map((p) => (
        <Item key={p.id} title={p.name} detail={new Date(p.createdAt).toLocaleDateString()}>
          <SmallButton onClick={() => setQuestion({ kind: "load", preset: p })}>
            {t("presets.load")}
          </SmallButton>
          <SmallButton
            onClick={() =>
              void saveFileToDevice(`thereminen ${p.name}.json`, presetToFile(p)).catch(report)
            }
          >
            {t("presets.export")}
          </SmallButton>
          <SmallButton onClick={() => setQuestion({ kind: "delete", preset: p })}>
            {t("common.delete")}
          </SmallButton>
        </Item>
      ))}
      <PanelButton onClick={importPreset}>{t("presets.import")}</PanelButton>
      <PanelButton onClick={() => setQuestion({ kind: "reset" })}>{t("presets.reset")}</PanelButton>
      <ConfirmDialog
        open={!!question}
        title={question ? t(`presets.ask.${question.kind}.title`) : ""}
        message={question ? t(`presets.ask.${question.kind}.message`) : ""}
        confirmLabel={question ? t(`presets.ask.${question.kind}.confirm`) : ""}
        cancelLabel={t("common.cancel")}
        onCancel={() => setQuestion(null)}
        onConfirm={confirm}
      />
    </>
  );
}
