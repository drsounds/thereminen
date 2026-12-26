import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SettingRow } from "@/components/SettingRow";
import type { SetSlice } from "@/core/apps/settings";

// Short forms of SettingRow for an app's settings slice. The label is looked up as dial.<key>.

type KeysOf<S, V> = { [K in keyof S]: S[K] extends V ? K : never }[keyof S] & string;
type Slice<S> = { s: S; set: SetSlice<S> };

export function NumberRow<S extends object>({
  s,
  set,
  k,
  min,
  max,
  step = 1,
  unit = "",
  format,
}: Slice<S> & {
  k: KeysOf<S, number>;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  format?: (v: number) => string;
}) {
  const { t } = useTranslation();
  const value = s[k] as number;
  // Steps like 0.1 add up to 0.30000000000000004 without this.
  const change = (v: number) => set(k, Number(v.toFixed(4)) as S[typeof k]);
  const digits = step < 0.1 ? 2 : step < 1 ? 1 : 0;
  return (
    <SettingRow
      label={t(`dial.${k}`)}
      value={format ? format(value) : `${value.toFixed(digits)}${unit}`}
      mode="number"
      rawValue={value}
      min={min}
      max={max}
      step={step}
      onSet={change}
      onDec={() => change(Math.max(min, value - step))}
      onInc={() => change(Math.min(max, value + step))}
    />
  );
}

export function ChoiceRow<S extends object, V extends string | number>({
  s,
  set,
  k,
  options,
  labelOf,
}: Slice<S> & { k: KeysOf<S, V>; options: readonly V[]; labelOf: (v: V) => string }) {
  const { t } = useTranslation();
  const index = Math.max(0, options.indexOf(s[k] as V));
  const pick = (i: number) =>
    set(k, options[Math.max(0, Math.min(options.length - 1, i))] as S[typeof k]);
  return (
    <SettingRow
      label={t(`dial.${k}`)}
      value={labelOf(options[index])}
      options={options.map(labelOf)}
      selectedIndex={index}
      onSelectIndex={pick}
      onDec={() => pick(index - 1)}
      onInc={() => pick(index + 1)}
    />
  );
}

export function ToggleRow<S extends object>({ s, set, k }: Slice<S> & { k: KeysOf<S, boolean> }) {
  const { t } = useTranslation();
  const on = s[k] as boolean;
  const pick = (v: boolean) => set(k, v as S[typeof k]);
  return (
    <SettingRow
      label={t(`dial.${k}`)}
      value={on ? t("common.on") : t("common.off")}
      options={[t("common.on"), t("common.off")]}
      selectedIndex={on ? 0 : 1}
      onSelectIndex={(i) => pick(i === 0)}
      onDec={() => pick(false)}
      onInc={() => pick(true)}
    />
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return (
    <p className="ui-ink-faint px-1 py-2 text-[11px] font-light leading-relaxed">{children}</p>
  );
}

export function PanelButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="ui-tint-1 ui-ink ui-press my-1 w-full rounded-full border px-4 py-2.5 text-xs font-medium tracking-wide transition active:scale-[0.99] disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** A list entry (sample, take, preset) with small action buttons under its name. */
export function Item({
  title,
  detail,
  children,
}: {
  title: ReactNode;
  detail?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className="flex flex-col gap-2 border-b px-1 py-3"
      style={{ borderColor: "var(--ui-line-1)" }}
    >
      <div className="flex min-w-0 items-baseline justify-between gap-3">
        <span className="ui-ink min-w-0 truncate text-sm font-medium">{title}</span>
        <span className="ui-ink-faint shrink-0 text-[11px] font-light tabular-nums">{detail}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export function SmallButton({
  onClick,
  pressed,
  disabled,
  children,
}: {
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      disabled={disabled}
      className={`ui-press rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95 disabled:opacity-40 ${
        pressed ? "ui-tint-2 ui-ink" : "ui-tint-1 ui-ink-muted"
      }`}
    >
      {children}
    </button>
  );
}
