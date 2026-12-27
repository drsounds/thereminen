import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Camera,
  CameraOff,
  Circle,
  Maximize,
  Minimize,
  PersonStanding,
  Piano,
  Settings,
  Square,
  SwitchCamera,
  Volume2,
  VolumeX,
} from "lucide-react";
import { BodyminDisplay } from "@/apps/bodymin/BodyminDisplay";
import { useBodyminStatus } from "@/apps/bodymin/bodyminLink";
import { ChordDisplay } from "@/apps/chords/ChordDisplay";
import { openRoaming } from "@/apps/hands/RoamingFeed";
import { HANDS_DEFAULTS, sourceOf } from "@/apps/hands/settings";
import { HumDisplay } from "@/apps/hum/HumDisplay";
import { ScreenKeys } from "@/apps/keys/ScreenKeys";
import { clock } from "@/apps/recorder/RecorderPanel";
import { RECORDER_DEFAULTS } from "@/apps/recorder/settings";
import { SettingsPanel } from "@/components/SettingsPanel";
import { appFlags } from "@/core/apps/catalog";
import { useSettings } from "@/core/apps/settings";
import { useAppEnabled } from "@/core/apps/useAppFlags";
import { hzToMidi, noteName } from "@/core/performance/music";
import type { Studio } from "@/studio/Studio";
import { isWatching, useCamera, useRecorder } from "@/studio/studioStore";
import { Capacitor } from "@capacitor/core";

const ICON = { className: "h-5 w-5", strokeWidth: 1.6 };

function RoundButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={`pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md transition active:scale-95 ${
        active ? "ui-line-3 ui-tint-2 ui-ink" : "ui-line-2 ui-surface ui-ink ui-press"
      }`}
    >
      {children}
    </button>
  );
}

/** Everything drawn over the 3D view: readout, buttons, messages, keys and the settings. */
export function Hud({ studio }: { studio: Studio }) {
  const { t } = useTranslation();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [hands, setHands] = useSettings(HANDS_DEFAULTS);
  const { hands: handsRuntime, status } = useCamera();
  const keysOn = useAppEnabled(appFlags, "keys");
  const recorderOn = useAppEnabled(appFlags, "recorder");
  const roaming = sourceOf(hands) === "roaming";
  const watching = isWatching(status);

  useEffect(() => studio.rig.setMuted(muted), [studio, muted]);
  useEffect(() => {
    const update = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  // The phone has nothing to do while hands are being watched, but must not go dark.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const take = async () => {
      if (document.hidden) return;
      const next = await navigator.wakeLock?.request("screen").catch(() => null);
      if (gone) void next?.release();
      else lock = next ?? null;
    };
    void take();
    document.addEventListener("visibilitychange", take);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] pl-[calc(env(safe-area-inset-left,0px)+1rem)] pr-[calc(env(safe-area-inset-right,0px)+1rem)] pt-[calc(env(safe-area-inset-top,0px)+1rem)]">
      <div className="flex items-start justify-between gap-3">
        <Readout studio={studio} />
        <div className="flex flex-wrap justify-end gap-2">
          <RoundButton
            label={muted ? t("hud.unmute") : t("hud.mute")}
            onClick={() => setMuted((v) => !v)}
          >
            {muted ? <VolumeX {...ICON} /> : <Volume2 {...ICON} />}
          </RoundButton>
          <RoundButton
            label={
              roaming
                ? watching
                  ? t("roaming.turnOff")
                  : t("roaming.turnOn")
                : watching
                  ? t("camera.turnOff")
                  : t("camera.turnOn")
            }
            active={roaming && watching}
            onClick={() => (watching ? handsRuntime?.close() : handsRuntime?.open(hands))}
          >
            {roaming ? (
              <PersonStanding {...ICON} />
            ) : watching ? (
              <Camera {...ICON} />
            ) : (
              <CameraOff {...ICON} />
            )}
          </RoundButton>
          {watching && !roaming && (
            <RoundButton
              label={t("hud.flipCamera")}
              onClick={() =>
                setHands("cameraFacing", hands.cameraFacing === "user" ? "environment" : "user")
              }
            >
              <SwitchCamera {...ICON} />
            </RoundButton>
          )}
          {!Capacitor.isNativePlatform() && document.fullscreenEnabled && (
            <RoundButton
              label={fullscreen ? t("hud.exitFullscreen") : t("hud.fullscreen")}
              onClick={() =>
                void (
                  fullscreen
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen()
                ).catch(() => {})
              }
            >
              {fullscreen ? <Minimize {...ICON} /> : <Maximize {...ICON} />}
            </RoundButton>
          )}
          <RoundButton
            label={settingsOpen ? t("hud.closeSettings") : t("hud.settings")}
            active={settingsOpen}
            onClick={() => setSettingsOpen((v) => !v)}
          >
            <Settings {...ICON} />
          </RoundButton>
        </div>
      </div>

      {!settingsOpen && <Messages studio={studio} />}

      <div className="flex flex-col items-center gap-3">
        <HumDisplay />
        <BodyminDisplay />
        <ChordDisplay />
        <div className="flex items-center gap-3">
          {recorderOn && <RecordButton />}
          {keysOn && (
            <RoundButton
              label={keysOpen ? t("hud.hideKeys") : t("hud.showKeys")}
              active={keysOpen}
              onClick={() => setKeysOpen((v) => !v)}
            >
              <Piano {...ICON} />
            </RoundButton>
          )}
        </div>
        {keysOn && keysOpen && <ScreenKeys keys={studio.keys} />}
      </div>

      {settingsOpen && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top,0px)+4.5rem)] z-30 mx-auto max-w-2xl px-4 sm:px-6">
          <div className="ui-line-1 ui-surface-solid pointer-events-auto flex max-h-[min(65vh,calc(100dvh-6rem))] flex-col overflow-hidden rounded-3xl border shadow-2xl backdrop-blur-xl">
            <div className="ui-line-2 flex shrink-0 items-center justify-between border-b px-4 py-2.5">
              <span className="ui-ink-muted text-[10px] font-light tracking-[0.28em]">
                {t("hud.settings")}
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label={t("hud.closeSettings")}
                className="ui-line-2 ui-surface ui-ink ui-press flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition active:scale-95"
              >
                ✕
              </button>
            </div>
            <div className="overflow-y-auto p-4">
              <SettingsPanel />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The note being played, how far off it is, and the volume. Written straight to the DOM. */
function Readout({ studio }: { studio: Studio }) {
  const note = useRef<HTMLSpanElement>(null);
  const cents = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0;
    const update = () => {
      id = requestAnimationFrame(update);
      const { hz, gain } = studio.performance;
      const sounding = gain > 0.005;
      const midi = hzToMidi(hz);
      const off = Math.round((midi - Math.round(midi)) * 100);
      if (note.current) note.current.textContent = sounding ? noteName(midi) : "–";
      if (cents.current)
        cents.current.textContent = sounding
          ? `${off > 0 ? "+" : ""}${off} cent · ${Math.round(hz)} Hz`
          : "";
      if (bar.current) bar.current.style.transform = `scaleX(${gain.toFixed(3)})`;
    };
    update();
    return () => cancelAnimationFrame(id);
  }, [studio]);
  return (
    <div className="ui-surface ui-line-1 flex min-w-36 flex-col gap-1 rounded-2xl border px-4 py-2.5 backdrop-blur-md">
      <span ref={note} className="ui-ink text-3xl leading-none" data-testid="note" />
      <span ref={cents} className="ui-ink-muted h-4 text-[11px] font-light tabular-nums" />
      <div className="ui-tint-1 h-1 overflow-hidden rounded-full">
        <div ref={bar} className="h-full origin-left bg-[#ff9a5c]" />
      </div>
    </div>
  );
}

function RecordButton() {
  const { t } = useTranslation();
  const [s] = useSettings(RECORDER_DEFAULTS);
  const { recorder, state } = useRecorder();
  const [elapsed, setElapsed] = useState(0);
  const running = state.kind === "recording" || state.kind === "playing";
  useEffect(() => {
    if (!running) return;
    const update = () => setElapsed(recorder?.elapsed() ?? 0);
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [running, recorder]);
  const busy = state.kind === "starting" || state.kind === "saving";
  const label = running ? t("hud.stop") : t("hud.record");
  return (
    <button
      type="button"
      disabled={busy || !recorder}
      onClick={() => {
        if (state.kind === "recording") void recorder?.stopRecording();
        else if (state.kind === "playing") recorder?.stopPlaying();
        else void recorder?.record(s.recordVideo);
      }}
      aria-label={label}
      title={label}
      className="ui-surface-strong ui-line-2 ui-ink pointer-events-auto flex h-14 items-center gap-2 rounded-full border px-4 backdrop-blur-md disabled:opacity-60"
    >
      {running ? (
        <Square className="h-5 w-5 fill-current" strokeWidth={0} />
      ) : (
        <Circle className="h-6 w-6 fill-[#ff4d4d]" strokeWidth={0} />
      )}
      <span className="min-w-10 text-sm tabular-nums">
        {busy ? "…" : running ? clock(elapsed) : t("hud.rec")}
      </span>
    </button>
  );
}

/** What the user can set right in Roaming. */
const NEEDS_ROAMING = new Set(["stopped", "waiting"]);

/** One line in the middle of the view: what is wrong, or what to do next. */
function Messages({ studio }: { studio: Studio }) {
  const { t } = useTranslation();
  const { status } = useCamera();
  const { state, notice } = useRecorder();
  // The body says for itself how it goes.
  const bodyPlays = useBodyminStatus() !== null;
  const [played, setPlayed] = useState(false);
  const [shownNotice, setShownNotice] = useState(notice);
  useEffect(() => {
    setShownNotice(notice);
    if (!notice) return;
    const id = window.setTimeout(() => setShownNotice(null), 5000);
    return () => window.clearTimeout(id);
  }, [notice, state]);
  // The instructions go away once a hand has made a sound.
  useEffect(() => {
    if (played) return;
    const id = window.setInterval(() => {
      if (studio.performance.gain > 0.05) setPlayed(true);
    }, 500);
    return () => window.clearInterval(id);
  }, [studio, played]);

  // What keeps Roaming from playing. A whole body also plays without a picture, from steps.
  const link =
    status.state === "roaming" &&
    status.link !== "tracking" &&
    !(status.link === "waiting" && bodyPlays)
      ? status.link
      : null;
  const text = shownNotice
    ? t(`recorderNotice.${shownNotice}`)
    : link
      ? t(`roaming.link.${link}`)
      : status.state === "error"
        ? t(`camera.error.${status.problem}`)
        : status.state === "starting"
          ? t("camera.starting")
          : status.state === "on" && !bodyPlays && status.trackerFailed
            ? t("camera.trackerFailed")
            : status.state === "on" && !bodyPlays && !status.tracking
              ? t("camera.loadingModel")
              : played || bodyPlays
                ? null
                : status.state === "on" || status.state === "roaming"
                  ? t("hud.howToHands")
                  : t("hud.howToTouch");
  return (
    <div role="status" className="mb-auto mt-4 flex flex-col items-center gap-2">
      {text && (
        <p className="ui-surface-strong ui-line-1 ui-ink max-w-sm rounded-2xl border px-4 py-2.5 text-center text-xs leading-relaxed backdrop-blur-md">
          {text}
        </p>
      )}
      {link && !shownNotice && NEEDS_ROAMING.has(link) && (
        <button
          type="button"
          onClick={openRoaming}
          className="ui-surface-strong ui-line-2 ui-ink ui-press pointer-events-auto rounded-full border px-4 py-2 text-xs backdrop-blur-md transition active:scale-95"
        >
          {t("roaming.open")}
        </button>
      )}
    </div>
  );
}
