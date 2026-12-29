// Writes licenses.txt next to the built app: what it is made of, by whom, and under which license.
// The settings show it (LicensesRow in SettingsPanel.tsx). The npm packages in it are those whose
// code really ended up in the build, so nobody has to keep a list.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

/** Built by the PWA plugin (src/sw.ts) or into the styles, where their modules don't pass by here. */
const ELSEWHERE = [
  "workbox-core",
  "workbox-expiration",
  "workbox-precaching",
  "workbox-routing",
  "workbox-strategies",
  "tailwindcss",
  "tw-animate-css",
];

const RULE = `\n\n${"=".repeat(36)}\n\n`;

type Package = {
  name: string;
  version: string;
  license?: string;
  author?: string | { name?: string };
  dependencies?: Record<string, string>;
};

/** The folder of the package that a module is in, or null for our own. */
export function packageFolder(id: string): string | null {
  const path = id.replaceAll("\\", "/").replace(/^\0/, "").replace(/\?.*$/, "");
  return /^.*\/node_modules\/(?:@[^/]+\/)?[^/]+(?=\/)/.exec(path)?.[0] ?? null;
}

const readPackage = (folder: string): Package | null => {
  const file = join(folder, "package.json");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
};

/** The license as the package has it: its own file, or that part of its README. */
export function licenseText(folder: string): string | null {
  const files = readdirSync(folder);
  const own = files.filter((f) => /^(licen[cs]e|copying|notice)/i.test(f)).sort();
  if (own.length > 0)
    return own.map((f) => readFileSync(join(folder, f), "utf8").trim()).join("\n\n");
  const readme = files.find((f) => /^readme/i.test(f));
  if (!readme) return null;
  const part = /^#*[ \t]*licen[cs]e\b[^\n]*\n[\s\S]*/im.exec(
    readFileSync(join(folder, readme), "utf8"),
  )?.[0];
  return part && /copyright/i.test(part) ? part.trim() : null;
}

function describe(folder: string, warn: (message: string) => void): string {
  const { name, version, license, author } = readPackage(folder)!;
  const by = typeof author === "string" ? author : author?.name;
  let text = licenseText(folder);
  if (!text && license?.startsWith("Apache-2.0"))
    text = `${by ? `Copyright ${by}\n` : ""}Apache License 2.0: the text is above.`;
  if (!text) {
    warn(`${name} has no license text; licenses.txt only names its license`);
    text = `${by ? `Copyright ${by}\n` : ""}License: ${license ?? "unknown"}`;
  }
  return `${name} ${version} (${license ?? "see below"})\n\n${text}`;
}

export function licenses(): Plugin[] {
  const folders = new Set<string>();
  let root = process.cwd();

  const collector: Plugin = {
    name: "thereminen:licenses-collect",
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type !== "chunk") continue;
        for (const id of item.moduleIds) {
          const folder = packageFolder(id);
          if (folder && readPackage(folder)?.name) folders.add(folder);
        }
      }
    },
  };

  const writer: Plugin = {
    name: "thereminen:licenses",
    apply: "build",
    config: () => ({ worker: { plugins: () => [collector] } }),
    configResolved(config) {
      root = config.root;
    },
    // Workers are built while the app's modules load, so theirs are known by now.
    generateBundle: {
      order: "post",
      handler(options, bundle, isWrite) {
        if (this.environment.name !== "client") return;
        const collect = collector.generateBundle;
        if (typeof collect === "function") collect.call(this, options, bundle, isWrite);

        const add = (name: string) => {
          const folder = join(root, "node_modules", name).replaceAll("\\", "/");
          const found = readPackage(folder);
          if (!found || folders.has(folder)) return;
          folders.add(folder);
          for (const dependency of Object.keys(found.dependencies ?? {})) add(dependency);
        };
        ELSEWHERE.forEach(add);

        const read = (path: string) => readFileSync(join(root, path), "utf8").trim();
        const parts = [
          read("scripts/licenses-intro.txt"),
          `Apache License 2.0\n\n${read("public/models/Apache-2.0.txt")}`,
          `Bungalow Sans\n\n${read("public/font/Bungalow-Sans-License.txt")}`,
          ...[...folders]
            .map((folder) => describe(folder, (message) => this.warn(message)))
            .sort((a, b) => a.localeCompare(b, "en")),
          `Thereminen\n\n${read("LICENSE")}`,
        ];
        this.emitFile({
          type: "asset",
          fileName: "licenses.txt",
          source: `${[...new Set(parts)].join(RULE).replaceAll("\r\n", "\n")}\n`,
        });
      },
    },
  };
  return [writer];
}
