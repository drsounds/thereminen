import { useTranslation } from "react-i18next";
import { ChoiceRow, Hint, NumberRow, ToggleRow } from "@/components/rows";
import { useSettings } from "@/core/apps/settings";
import { NOTE_NAMES, noteName } from "@/core/performance/music";
import { METERS, TIMINGS } from "./BeatClock";
import { CHORD_GESTURES } from "./handGesture";
import { CHORD_FORMAT_IDS, CHORD_SCALE_IDS, CHORD_TOP, PROGRESSION_IDS } from "./harmony";
import { CHORD_HEIGHTS, CHORD_LEADS, CHORDS_DEFAULTS } from "./settings";
import { FINGER_STEERS, HAND_STEERS } from "./steering";

/** Octaves; 0 is any. */
const LEAPS = [1, 2, 0];
const FINGER_ROWS = [
  "chordsSteerIndex",
  "chordsSteerMiddle",
  "chordsSteerRing",
  "chordsSteerLittle",
] as const;
const ROOTS = NOTE_NAMES.map((_, i) => i);

export function ChordsPanel() {
  const { t } = useTranslation();
  const [s, set] = useSettings(CHORDS_DEFAULTS);
  const row = { s, set };
  return (
    <>
      <ToggleRow {...row} k="chordsOn" />
      <Hint>{t("chords.hint")}</Hint>
      <ChoiceRow {...row} k="chordsRoot" options={ROOTS} labelOf={(v) => NOTE_NAMES[v]} />
      <ChoiceRow
        {...row}
        k="chordsScale"
        options={CHORD_SCALE_IDS}
        labelOf={(v) => t(`chords.scale.${v}`)}
      />
      <ChoiceRow
        {...row}
        k="chordsFormat"
        options={CHORD_FORMAT_IDS}
        labelOf={(v) => t(`chords.format.${v}`)}
      />
      <ChoiceRow
        {...row}
        k="chordsProgression"
        options={PROGRESSION_IDS}
        labelOf={(v) => (v === "fitting" ? t("chords.fitting") : v.replaceAll(" ", " – "))}
      />
      <ChoiceRow
        {...row}
        k="chordsGesture"
        options={CHORD_GESTURES}
        labelOf={(v) => t(`chords.gesture.${v}`)}
      />
      <NumberRow {...row} k="chordsTempo" min={30} max={200} unit=" BPM" />
      <ChoiceRow {...row} k="chordsMeter" options={METERS} labelOf={String} />
      <ChoiceRow
        {...row}
        k="chordsTiming"
        options={TIMINGS}
        labelOf={(v) => t(`chords.timing.${v}`)}
      />
      <ChoiceRow
        {...row}
        k="chordsMelodyTiming"
        options={TIMINGS}
        labelOf={(v) => t(`chords.timing.${v}`)}
      />
      <Hint>{t("chords.timingHint")}</Hint>
      <ChoiceRow
        {...row}
        k="chordsHeight"
        options={CHORD_HEIGHTS}
        labelOf={(v) => t(`chords.height.${v}`)}
      />
      <Hint>{t("chords.heightHint")}</Hint>
      <NumberRow {...row} k="chordsLevel" min={0} max={100} step={5} unit=" %" />
      <ChoiceRow
        {...row}
        k="chordsLead"
        options={CHORD_LEADS}
        labelOf={(v) => t(`chords.lead.${v}`)}
      />
      <ToggleRow {...row} k="chordsBends" />
      <Hint>{t("chords.bendsHint")}</Hint>
      <ToggleRow {...row} k="chordsParts" />
      <Hint>{t("chords.partsHint")}</Hint>
      <ToggleRow {...row} k="chordsSigns" />
      <Hint>{t("chords.signsHint")}</Hint>
      <ToggleRow {...row} k="chordsSteer" />
      <Hint>{t("chords.steerHint")}</Hint>
      {s.chordsSteer && (
        <>
          <ChoiceRow
            {...row}
            k="chordsSteerHand"
            options={HAND_STEERS}
            labelOf={(v) => t(`chords.steer.${v}`)}
          />
          {FINGER_ROWS.map((k) => (
            <ChoiceRow
              key={k}
              {...row}
              k={k}
              options={FINGER_STEERS}
              labelOf={(v) => t(`chords.steer.${v}`)}
            />
          ))}
        </>
      )}
      <ToggleRow {...row} k="chordsFingers" />
      <Hint>{t("chords.fingersHint")}</Hint>
      <ToggleRow {...row} k="chordsRiffs" />
      <Hint>{t("chords.riffsHint")}</Hint>
      <NumberRow {...row} k="chordsGap" min={1} max={4} />
      <Hint>{t("chords.gapHint")}</Hint>
      <ChoiceRow {...row} k="chordsLeap" options={LEAPS} labelOf={(v) => t(`chords.leap.${v}`)} />
      <NumberRow {...row} k="chordsTop" min={CHORD_TOP} max={108} format={noteName} />
      <Hint>{t("chords.leapHint")}</Hint>
      <NumberRow {...row} k="chordsMelodyLevel" min={0} max={100} step={5} unit=" %" />
    </>
  );
}
