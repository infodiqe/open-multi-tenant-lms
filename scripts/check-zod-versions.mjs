#!/usr/bin/env node
/**
 * Guard for the one audit exception in package.json (pnpm.auditConfig.ignoreGhsas
 * lists GHSA-mrhx-c7xc-m3w5, a zod 3 advisory). pnpm applies an ignore globally,
 * so this check makes sure zod 3 stays confined to the package that bundles it
 * (@imgly/background-removal). Any other dependent on zod 3 fails the build.
 */
import { readFileSync } from "node:fs";

const ALLOWED = ["@imgly/background-removal"];
const lines = readFileSync(new URL("../pnpm-lock.yaml", import.meta.url), "utf8").split("\n");

const offenders = [];
let current = null;
let section = "";
for (const line of lines) {
  if (/^[a-z]+:/.test(line)) section = line.split(":")[0];
  if (section === "importers") {
    // Workspace apps: `zod:` followed by `version: 3.x`.
    if (/^ {6}zod:$/.test(line)) current = "importer";
    else if (current === "importer" && /^ {8}version: 3\./.test(line)) { offenders.push("a workspace package"); current = null; }
    else if (!/^ {8}/.test(line)) current = current === "importer" ? null : current;
  }
  if (section === "snapshots") {
    const m = line.match(/^ {2}'?(@?[^@\s']+(?:\/[^@\s']+)?)@/);
    if (m) current = m[1];
    if (/^ {6}zod: 3\./.test(line) && !ALLOWED.includes(current)) offenders.push(current);
  }
}

if (offenders.length) {
  console.error(`zod 3 is only allowed under ${ALLOWED.join(", ")}. Found it under: ${[...new Set(offenders)].join(", ")}`);
  process.exit(1);
}
console.log("zod 3 is confined to the allowed package.");
