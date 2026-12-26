import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Hint, Item, PanelButton, SmallButton, ToggleRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { pickFileFromDevice, saveFileToDevice } from "@/lib/deviceFiles";
import { useRecorder } from "@/studio/studioStore";
import { MAX_TAKE_MINUTES } from "./RecorderRuntime";
import { takeToMidi } from "./midi";
import { RECORDER_DEFAULTS } from "./settings";
import { parseTakeFile, takeToFile, type Take } from "./take";
import { deleteTake, getTake, renameTake, saveTake, useTakes, type TakeInfo } from "./takeStore";

export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const fileName = (take: Take, extension: string) =>
  `thereminen ${take.name.replace(/[^\p{L}\p{N} _-]+/gu, "-")}.${extension}`;

type ExportKind = "wav" | "video" | "midi" | "json";

export function RecorderPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(RECORDER_DEFAULTS);
  const takes = useTakes();
  const { recorder, state } = useRecorder();
  const [message, setMessage] = useState<string | null>(null);
  const [removing, setRemoving] = useState<TakeInfo | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [listening, setListening] = useState<{ id: string; url: string } | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const url = listening?.url;
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const report = (e: unknown) => {
    console.error(e);
    setMessage(t("takes.failed", { message: e instanceof Error ? e.message : String(e) }));
  };

  const save = async (info: TakeInfo, kind: ExportKind) => {
    setMessage(null);
    try {
      const take = await getTake(info.id);
      if (!take) return;
      const videoType = take.video?.type.includes("mp4") ? "mp4" : "webm";
      const [blob, extension] = {
        wav: () => [take.audio, "wav"] as const,
        video: () => [take.video, videoType] as const,
        midi: () => [takeToMidi(take), "mid"] as const,
        json: () => [takeToFile(take), "json"] as const,
      }[kind]();
      if (blob) await saveFileToDevice(fileName(take, extension), blob);
    } catch (e) {
      report(e);
    }
  };

  const listen = async (info: TakeInfo) => {
    if (listening?.id === info.id) return setListening(null);
    try {
      const take = await getTake(info.id);
      if (take?.audio) setListening({ id: info.id, url: URL.createObjectURL(take.audio) });
    } catch (e) {
      report(e);
    }
  };

  const importTake = () => {
    setMessage(null);
    pickFileFromDevice(
      "application/json,.json",
      (file) =>
        void file
          .text()
          .then(parseTakeFile)
          .then((d) => saveTake(d))
          .catch(report),
      { onError: report },
    );
  };

  return (
    <>
      <Hint>{t("takes.hint", { minutes: MAX_TAKE_MINUTES })}</Hint>
      <ToggleRow s={s} set={set} k="recordVideo" />
      <ToggleRow s={s} set={set} k="replayTakeSound" />
      <PanelButton onClick={importTake}>{t("takes.import")}</PanelButton>
      {message && <Hint>{message}</Hint>}
      {takes.length === 0 && <Hint>{t("takes.empty")}</Hint>}
      {takes.map((take) => {
        const playing = state.kind === "playing" && state.takeId === take.id;
        return (
          <Item
            key={take.id}
            title={
              renaming === take.id ? (
                <input
                  autoFocus
                  defaultValue={take.name}
                  aria-label={t("takes.rename")}
                  onBlur={(e) => {
                    const name = e.target.value.trim();
                    if (name && name !== take.name) void renameTake(take.id, name).catch(report);
                    setRenaming(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  className="ui-ink w-full border-b bg-transparent outline-none"
                />
              ) : (
                take.name
              )
            }
            detail={clock(take.duration)}
          >
            <SmallButton
              pressed={playing}
              disabled={!recorder || (state.kind !== "idle" && state.kind !== "playing")}
              onClick={() =>
                playing ? recorder?.stopPlaying() : void recorder?.play(take.id, s.replayTakeSound)
              }
            >
              {playing ? t("takes.stop") : t("takes.replay")}
            </SmallButton>
            {take.hasAudio && (
              <SmallButton pressed={listening?.id === take.id} onClick={() => void listen(take)}>
                {t("takes.listen")}
              </SmallButton>
            )}
            {take.hasAudio && (
              <SmallButton onClick={() => void save(take, "wav")}>{t("takes.saveWav")}</SmallButton>
            )}
            {take.video && (
              <SmallButton onClick={() => void save(take, "video")}>
                {t("takes.saveVideo")}
              </SmallButton>
            )}
            <SmallButton onClick={() => void save(take, "midi")}>{t("takes.saveMidi")}</SmallButton>
            <SmallButton onClick={() => void save(take, "json")}>{t("takes.saveJson")}</SmallButton>
            <SmallButton onClick={() => setRenaming(take.id)}>{t("takes.rename")}</SmallButton>
            <SmallButton onClick={() => setRemoving(take)}>{t("common.delete")}</SmallButton>
            {listening?.id === take.id && (
              <audio ref={audio} src={listening.url} controls autoPlay className="h-9 w-full" />
            )}
          </Item>
        );
      })}
      <ConfirmDialog
        open={!!removing}
        title={t("takes.deleteTitle", { name: removing?.name })}
        message={t("takes.deleteMessage")}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) void deleteTake(removing.id).catch(report);
          setRemoving(null);
        }}
      />
    </>
  );
}
