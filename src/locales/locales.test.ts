import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import en from "./en.json";
import sv from "./sv.json";

const flat = (o: object, prefix = ""): Record<string, string> =>
  Object.fromEntries(
    Object.entries(o).flatMap(([k, v]) =>
      typeof v === "string" ? [[prefix + k, v]] : Object.entries(flat(v, `${prefix}${k}.`)),
    ),
  );
const EN = flat(en);
const SV = flat(sv);
const placeholders = (s: string) => (s.match(/{{\w+}}/g) ?? []).sort();

test("both languages have the same texts and placeholders", () => {
  expect(Object.keys(SV).sort()).toEqual(Object.keys(EN).sort());
  for (const k of Object.keys(EN))
    expect([k, placeholders(SV[k])]).toEqual([k, placeholders(EN[k])]);
});

test("every text the code asks for exists", () => {
  const missing: string[] = [];
  const src = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1");
  for (const f of readdirSync(src, { recursive: true }) as string[]) {
    if (!/\.tsx?$/.test(f) || f.endsWith(".test.ts")) continue;
    const code = readFileSync(`${src}/${f}`, "utf8");
    for (const [, key] of code.matchAll(/\bt\(\s*"([^"]+)"/g))
      if (!(key in EN)) missing.push(`${f}: ${key}`);
    // Rows are named after their setting.
    for (const [, key] of code.matchAll(/<(?:Number|Choice|Toggle)Row[^>]*?\bk="([^"]+)"/g))
      if (!(`dial.${key}` in EN)) missing.push(`${f}: dial.${key}`);
    for (const [, prefix] of code.matchAll(/\bt\(\s*`([^`$]+)\$\{/g))
      if (!Object.keys(EN).some((k) => k.startsWith(prefix))) missing.push(`${f}: ${prefix}*`);
  }
  for (const id of readdirSync(`${src}/apps`)) {
    const { settingsGroup } = JSON.parse(readFileSync(`${src}/apps/${id}/manifest.json`, "utf8"));
    if (settingsGroup && !(`settings.groups.${settingsGroup}.label` in EN))
      missing.push(settingsGroup);
    for (const text of ["name", "desc"])
      if (!(`apps.${id}.${text}` in EN)) missing.push(`apps.${id}.${text}`);
  }
  expect(missing).toEqual([]);
});
