import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { NumberRow, PanelButton } from "@/components/rows";
import { patchSettings, useSettings } from "@/core/apps/settings";
import { Equalizer } from "./Equalizer";
import { EQ_BANDS, EQUALIZER_DEFAULTS, type EqualizerSettings } from "./settings";

const WIDTH = 300;
const HEIGHT = 90;
const RANGE_DB = 24;
const POINTS = 120;

/** The curve the current settings give, 20 Hz to 20 kHz. */
function Curve({ s }: { s: EqualizerSettings }) {
  const { t } = useTranslation();
  const [eq, setEq] = useState<Equalizer | null>(null);
  useEffect(() => setEq(new Equalizer(new OfflineAudioContext(1, 1, 48000))), []);
  const path = useMemo(() => {
    if (!eq) return "";
    eq.set(s, true);
    const hz = Float32Array.from({ length: POINTS }, (_, i) => 20 * 1000 ** (i / (POINTS - 1)));
    return eq
      .response(hz)
      .map((db, i) => {
        const y =
          HEIGHT / 2 - (Math.max(-RANGE_DB, Math.min(RANGE_DB, db)) / RANGE_DB) * (HEIGHT / 2);
        return `${i ? "L" : "M"}${((i / (POINTS - 1)) * WIDTH).toFixed(1)} ${y.toFixed(1)}`;
      })
      .join("");
  }, [eq, s]);
  const x = (hz: number) => (Math.log(hz / 20) / Math.log(1000)) * WIDTH;
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="ui-tint-1 ui-ink mb-2 w-full rounded-xl border"
      role="img"
      aria-label={t("equalizer.curveAria")}
    >
      <line x1="0" x2={WIDTH} y1={HEIGHT / 2} y2={HEIGHT / 2} stroke="currentColor" opacity="0.2" />
      {EQ_BANDS.map((b) => (
        <line
          key={b.key}
          x1={x(b.hz)}
          x2={x(b.hz)}
          y1="0"
          y2={HEIGHT}
          stroke="currentColor"
          opacity="0.1"
        />
      ))}
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function EqualizerPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(EQUALIZER_DEFAULTS);
  const row = { s, set };
  const db = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;
  return (
    <>
      <Curve s={s} />
      <NumberRow {...row} k="eqLowCut" min={20} max={500} step={5} unit=" Hz" />
      {EQ_BANDS.map((b) => (
        <NumberRow key={b.key} {...row} k={b.key} min={-18} max={18} step={0.5} format={db} />
      ))}
      <PanelButton onClick={() => patchSettings({ ...EQUALIZER_DEFAULTS })}>
        {t("equalizer.flat")}
      </PanelButton>
    </>
  );
}
