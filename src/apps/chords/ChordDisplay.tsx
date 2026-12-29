import { useTranslation } from "react-i18next";
import { NOTE_NAMES } from "@/core/performance/music";
import { chordsLink, useChordView } from "./chordsLink";

/** The chord now, the next one and the beat. A tap goes on to the next chord. */
export function ChordDisplay() {
  const { t } = useTranslation();
  const view = useChordView();
  if (!view) return null;
  const label = t("chords.nextAria", { now: view.now, next: view.next });
  return (
    <button
      type="button"
      onClick={() => {
        chordsLink.tapped = true;
      }}
      aria-label={label}
      title={label}
      className="ui-surface-strong ui-line-2 ui-ink ui-press pointer-events-auto flex items-center gap-3 rounded-full border px-5 py-2 backdrop-blur-md transition active:scale-95"
    >
      <span className="text-xl font-medium leading-none">{view.now}</span>
      {view.changes && <span className="text-xs">{view.changes}</span>}
      <span className={`text-xs ${view.waiting ? "animate-pulse" : "ui-ink-muted"}`}>
        → {view.next}
      </span>
      <span className="ui-ink-muted text-xs" data-testid="scale">
        {NOTE_NAMES[view.root]} {t(`chords.scale.${view.scale}`)}
      </span>
      {view.riff && <span className="text-xs">{t(`chords.riffValue.${view.riff}`)}</span>}
      {view.beat !== null && (
        <span aria-hidden className="flex items-center gap-1" data-beat={view.beat}>
          {Array.from({ length: view.meter }, (_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full bg-current ${i === 0 ? "w-3" : "w-1.5"} ${
                i === view.beat ? "" : "opacity-25"
              }`}
            />
          ))}
        </span>
      )}
    </button>
  );
}
