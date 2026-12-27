import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { HandsRuntime } from "@/apps/hands/HandsRuntime";
import { HANDS_DEFAULTS, sourceOf } from "@/apps/hands/settings";
import { AppInstallBanner } from "@/components/AppInstallBanner";
import { Hud } from "@/components/Hud";
import { getSettings, pickSlice, useSettings } from "@/core/apps/settings";
import { Studio } from "@/studio/Studio";
import { setStudio, useStudio } from "@/studio/studioStore";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const studio = useStudio();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!studio) return;
    return () => {
      setStudio(null);
      studio.dispose();
    };
  }, [studio]);

  // From a tap, because browsers only start sound (and Safari the camera) from one.
  const start = (withCamera: boolean) => {
    if (!canvas.current || studio) return;
    try {
      const next = new Studio(canvas.current);
      setStudio(next);
      if (withCamera)
        next.runtime<HandsRuntime>("hands")?.open(pickSlice(HANDS_DEFAULTS, getSettings()));
    } catch (e) {
      console.error(e);
      setFailed(true);
    }
  };

  return (
    <main className="fixed inset-0 overflow-hidden bg-[#0b0714]">
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full touch-none"
        data-testid="stage"
      />
      {studio ? (
        <Hud studio={studio} />
      ) : (
        <>
          <SplashScreen onStart={start} failed={failed} />
          {/* Only here: while playing it would cover the buttons at the top on a phone. */}
          <AppInstallBanner />
        </>
      )}
    </main>
  );
}

const never = () => () => {};

function SplashScreen({
  onStart,
  failed,
}: {
  onStart: (withCamera: boolean) => void;
  failed: boolean;
}) {
  const { t } = useTranslation();
  const [hands] = useSettings(HANDS_DEFAULTS);
  // The page is rendered before it is known that it runs in the Android app.
  const roaming = useSyncExternalStore(
    never,
    () => sourceOf(hands) === "roaming",
    () => false,
  );
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-7 overflow-y-auto px-6 py-10 text-center text-white">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute inset-0 bg-gradient-to-b from-[#120b24] via-[#33194d] to-[#0b0714]" />
        <div className="aq-splash-blob aq-splash-blob--1" />
        <div className="aq-splash-blob aq-splash-blob--2" />
        <div className="aq-splash-blob aq-splash-blob--3" />
        <div className="aq-splash-blob aq-splash-blob--4" />
        <div className="absolute inset-0 bg-[#0b0714]/45" />
      </div>
      <img src="/icon.svg" alt="" className="h-24 w-24 rounded-3xl shadow-2xl" />
      <div className="flex flex-col gap-2">
        <h1 className="text-5xl">Thereminen</h1>
        <p className="mx-auto max-w-sm text-base leading-relaxed text-white/80">
          {t("splash.tagline")}
        </p>
      </div>
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => onStart(true)}
          className="min-w-[240px] rounded-full bg-[#ff9a5c] px-8 py-3.5 text-base text-[#2a1020] shadow-lg"
        >
          {roaming ? t("splash.startWithRoaming") : t("splash.start")}
        </button>
        <button
          type="button"
          onClick={() => onStart(false)}
          className="min-w-[240px] rounded-full border border-white/35 px-8 py-3 text-sm text-white"
        >
          {t("splash.startWithoutCamera")}
        </button>
      </div>
      <p className="max-w-sm text-xs leading-relaxed text-white/65">
        {failed ? t("splash.failed") : t("splash.privacy")}
      </p>
    </div>
  );
}
