import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AppearancePanel } from "@/components/AppearancePanel";
import { PresetsPanel } from "@/components/PresetsPanel";
import { LicensesDialog } from "@/components/LicensesDialog";
import { Hint, PanelButton } from "@/components/rows";
import { SettingRow } from "@/components/SettingRow";
import {
  Findable,
  G,
  SETTINGS_GROUPS,
  SettingsNavigator,
  type SettingsGroupId,
} from "@/components/settingsNav";
import { appFlags, appRegistry } from "@/core/apps/catalog";
import { AppsPanel } from "@/core/apps/AppsPanel";
import { useAppFlags } from "@/core/apps/useAppFlags";
import { changeLanguage, LANGUAGE_NAMES, SUPPORTED_LANGUAGES } from "@/lib/i18n";

declare const __BUILD_INFO__: { buildNumber: string; commit: string; builtAt: string };

/** Groups that are part of the core rather than of an app. */
const CORE_GROUPS: readonly SettingsGroupId[] = ["state", "appearance", "apps", "app"];

/** All dials: each app that is on shows its Panel in the group its manifest names. */
export function SettingsPanel() {
  const flags = useAppFlags(appFlags);
  const apps = appRegistry
    .list()
    .filter((a) => a.Panel && a.manifest.settingsGroup && flags.isEnabled(a.manifest.id));
  const used = new Set<string>([...CORE_GROUPS, ...apps.map((a) => a.manifest.settingsGroup!)]);
  const body = (
    <>
      <G id="state">
        <PresetsPanel />
      </G>
      <G id="appearance">
        <AppearancePanel />
      </G>
      <G id="apps">
        <AppsPanel flags={appFlags} registry={appRegistry} />
      </G>
      <G id="app">
        <LanguageRow />
      </G>
      {apps.map(({ manifest, Panel }) => (
        <G key={manifest.id} id={manifest.settingsGroup as SettingsGroupId}>
          {Panel && <Panel />}
        </G>
      ))}
      <G id="app">
        <LicensesRow />
        <BuildInfo />
      </G>
    </>
  );
  return <SettingsNavigator groups={SETTINGS_GROUPS.filter((g) => used.has(g.id))} body={body} />;
}

function LanguageRow() {
  const { t, i18n } = useTranslation();
  const index = Math.max(
    0,
    SUPPORTED_LANGUAGES.findIndex((l) => l === i18n.language),
  );
  const pick = (i: number) =>
    changeLanguage(SUPPORTED_LANGUAGES[Math.max(0, Math.min(SUPPORTED_LANGUAGES.length - 1, i))]);
  return (
    <SettingRow
      label={t("settings.language")}
      value={LANGUAGE_NAMES[SUPPORTED_LANGUAGES[index]]}
      options={SUPPORTED_LANGUAGES.map((l) => LANGUAGE_NAMES[l])}
      selectedIndex={index}
      onSelectIndex={pick}
      onDec={() => pick(index - 1)}
      onInc={() => pick(index + 1)}
    />
  );
}

function LicensesRow() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Findable label={t("settings.licenses.open")}>
        <PanelButton onClick={() => setOpen(true)}>{t("settings.licenses.open")}</PanelButton>
      </Findable>
      {open && <LicensesDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function BuildInfo() {
  const { t, i18n } = useTranslation();
  const { buildNumber, commit, builtAt } = __BUILD_INFO__;
  return (
    <Hint>
      {t("settings.build", {
        number: buildNumber,
        commit: commit.slice(0, 7),
        date: new Date(builtAt).toLocaleString(i18n.language),
      })}
    </Hint>
  );
}
