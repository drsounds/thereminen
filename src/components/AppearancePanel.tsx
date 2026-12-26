import { useTranslation } from "react-i18next";
import { SettingRow } from "@/components/SettingRow";
import {
  LIQUID_GLASS_LIMITS,
  UI_THEME_IDS,
  usesColorScheme,
  useUiTheme,
  type LiquidGlassSettings,
} from "@/lib/uiTheme";

const SCHEMES = ["dark", "light"] as const;

/** The interface's own look: the same four themes as Soarfulness. */
export function AppearancePanel() {
  const { t } = useTranslation();
  const [ui, setUi] = useUiTheme();
  const choice = <T,>(
    label: string,
    options: readonly T[],
    value: T,
    name: (v: T) => string,
    onPick: (v: T) => void,
  ) => {
    const i = options.indexOf(value);
    const pick = (n: number) => onPick(options[Math.max(0, Math.min(options.length - 1, n))]);
    return (
      <SettingRow
        label={t(label)}
        value={name(value)}
        options={options.map(name)}
        selectedIndex={i}
        onSelectIndex={pick}
        onDec={() => pick(i - 1)}
        onInc={() => pick(i + 1)}
      />
    );
  };
  const number = (
    label: string,
    value: number,
    [min, max]: readonly [number, number],
    onSet: (v: number) => void,
  ) => (
    <SettingRow
      key={label}
      label={t(label)}
      value={String(value)}
      mode="number"
      rawValue={value}
      min={min}
      max={max}
      step={1}
      onSet={(v) => onSet(Math.max(min, Math.min(max, v)))}
      onDec={() => onSet(Math.max(min, value - 1))}
      onInc={() => onSet(Math.min(max, value + 1))}
    />
  );
  return (
    <>
      {choice(
        "appearance.theme",
        UI_THEME_IDS,
        ui.theme,
        (v) => t(`appearance.themes.${v}`),
        (theme) => setUi({ theme }),
      )}
      {usesColorScheme(ui.theme) &&
        choice(
          "appearance.scheme",
          SCHEMES,
          ui.colorScheme,
          (v) => t(`appearance.schemes.${v}`),
          (colorScheme) => setUi({ colorScheme }),
        )}
      {ui.theme === "scifi" &&
        number("appearance.hue", ui.scifiAccentHue, [0, 360], (v) => setUi({ scifiAccentHue: v }))}
      {ui.theme === "spa" &&
        number("appearance.hue", ui.spaAccentHue, [0, 360], (v) => setUi({ spaAccentHue: v }))}
      {ui.theme === "glass"
        ? (Object.keys(LIQUID_GLASS_LIMITS) as (keyof LiquidGlassSettings)[]).map((k) =>
            number(`appearance.glass.${k}`, ui.glass[k], LIQUID_GLASS_LIMITS[k], (v) =>
              setUi((s) => ({ ...s, glass: { ...s.glass, [k]: v } })),
            ),
          )
        : choice(
            "appearance.blur",
            [true, false],
            ui.blurEnabled,
            (v) => (v ? t("common.on") : t("common.off")),
            (blurEnabled) => setUi({ blurEnabled }),
          )}
    </>
  );
}
