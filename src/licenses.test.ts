import { expect, test } from "bun:test";
import { licenseText, packageFolder } from "../scripts/vite-plugin-licenses";

test("a module is traced to the package it is in", () => {
  expect(packageFolder("/a/node_modules/react/index.js")).toBe("/a/node_modules/react");
  expect(packageFolder("\0/a/node_modules/@x/y/dist/z.js?commonjs")).toBe("/a/node_modules/@x/y");
  expect(packageFolder("C:\\a\\node_modules\\x\\node_modules\\y\\z.js")).toBe(
    "C:/a/node_modules/x/node_modules/y",
  );
  expect(packageFolder("/a/src/main.ts")).toBeNull();
});

test("a license is found in its own file or in the README", () => {
  const root = new URL("../node_modules/", import.meta.url).pathname;
  expect(licenseText(`${root}react`)).toContain("Copyright (c) Meta");
  expect(licenseText(`${root}seedrandom`)).toContain("Copyright 2019 David Bau");
});
