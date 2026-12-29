import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

/** What the app is made of and under which licenses: licenses.txt, which every build writes. */
export function LicensesDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let gone = false;
    fetch("/licenses.txt")
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((loaded) => !gone && setText(loaded))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // At the end of the page: the settings' own scrolling and blur would hold it otherwise.
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("settings.licenses.open")}
        onClick={(e) => e.stopPropagation()}
        className="ui-surface-solid flex max-h-full w-full max-w-2xl flex-col rounded-2xl border p-4 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="ui-ink text-sm font-medium tracking-wide">{t("settings.licenses.open")}</p>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="ui-btn rounded-full border px-4 py-1.5 text-xs font-medium transition active:scale-95"
          >
            {t("common.close")}
          </button>
        </div>
        <pre
          tabIndex={0}
          className="ui-ink-muted min-h-0 flex-1 select-text overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed"
        >
          {failed ? t("settings.licenses.failed") : (text ?? t("settings.licenses.loading"))}
        </pre>
      </div>
    </div>,
    document.body,
  );
}
