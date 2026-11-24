#!/usr/bin/env node
// Validates ~/.omp/agent/pstack-models.md against the OMP model catalog, turns on
// task.perCallModel, and grants pstack-N model roles for models no chat role routes to.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ALIASES = new Set(["inherit-parent", "auto"]);
const NON_CHAT_ROLES = new Set(["image", "web", "judge", "speech", "dictation"]);
const GRANT_KEY = /^pstack-\d+$/;
const PSTACK_AGENTS = ["poteto-agent", "pstack-worker", "pstack-explorer", "comment-sicko"];

function omp(args) {
  return execFileSync("omp", args, { encoding: "utf8", maxBuffer: 64 << 20 });
}

function configValue(key) {
  return JSON.parse(omp(["config", "get", key, "--json"])).value;
}

function sortedJson(obj) {
  return JSON.stringify(Object.fromEntries(Object.entries(obj).sort(([a], [b]) => a.localeCompare(b))));
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const fileIdx = args.indexOf("--file");
const file = fileIdx >= 0 ? args[fileIdx + 1] : path.join(os.homedir(), ".omp", "agent", "pstack-models.md");

if (!file || !fs.existsSync(file)) {
  console.log(`error: ${file} not found. Run /skill:setup-pstack first.`);
  process.exit(1);
}

// 1. Role file.
const errors = [];
const roles = [];
const lines = fs.readFileSync(file, "utf8").split("\n");
let start = 0;
if (lines[0]?.trim() === "---") {
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (end > 0) start = end + 1;
}
for (let i = start; i < lines.length; i++) {
  const line = lines[i].trim();
  if (!line || line.startsWith("#")) continue;
  const m = /^([a-z][a-z ,-]*[a-z]):\s*(.+)$/.exec(line);
  if (!m) {
    errors.push(`error: line ${i + 1}: not a role line`);
    continue;
  }
  roles.push({ role: m[1], values: m[2].split(",").map((v) => v.trim()).filter(Boolean) });
}

// 2. Catalog.
const catalog = new Map(
  JSON.parse(omp(["models", "--json"]))
    .models.filter((m) => m.kind === "chat")
    .map((m) => [m.selector, m.thinking ?? []]),
);

// 3. Selectors.
const neededBases = [];
for (const { role, values } of roles) {
  for (const value of values) {
    if (ALIASES.has(value)) continue;
    const colon = value.lastIndexOf(":");
    let base = value;
    if (colon > 0) {
      const before = value.slice(0, colon);
      const after = value.slice(colon + 1);
      const levels = catalog.get(before);
      if (levels?.includes(after)) base = before;
      else if (levels) {
        errors.push(`error: ${role}: ${value}: ${before} accepts ${levels.join(", ")}`);
        continue;
      }
    }
    if (!catalog.has(base)) {
      errors.push(`error: ${role}: ${value} is not in the model catalog`);
      continue;
    }
    if (!neededBases.includes(base)) neededBases.push(base);
  }
}

if (errors.length) {
  for (const e of errors) console.log(e);
  process.exit(1);
}

// 4. Current config.
const modelRoles = configValue("modelRoles") ?? {};
const perCallModel = configValue("task.perCallModel") ?? "off";
const overrides = configValue("task.agentModelOverrides") ?? {};

// 5. Grants.
const granted = new Set();
for (const [key, value] of Object.entries(modelRoles)) {
  if (GRANT_KEY.test(key) || NON_CHAT_ROLES.has(key) || typeof value !== "string" || !value.includes("/")) continue;
  granted.add(value.replace(/:[a-z]+$/, ""));
}
const grants = neededBases.filter((b) => !granted.has(b));
const newRoles = Object.fromEntries(Object.entries(modelRoles).filter(([key]) => !GRANT_KEY.test(key)));
grants.forEach((base, i) => {
  newRoles[`pstack-${i + 1}`] = base;
});

// 6. Writes.
const writes = [];
if (sortedJson(newRoles) !== sortedJson(modelRoles)) writes.push(["config", "set", "modelRoles", JSON.stringify(newRoles)]);
const perCallWasOn = perCallModel === "on";
if (!perCallWasOn) writes.push(["config", "set", "task.perCallModel", "on"]);
for (const cmd of writes) {
  if (dryRun) {
    console.log(`would run: omp ${cmd.slice(0, 3).join(" ")} '${cmd[3]}'`);
    continue;
  }
  try {
    omp(cmd);
  } catch (err) {
    process.stderr.write(err.stderr ?? String(err));
    process.exit(1);
  }
}

// 7. Report.
for (const { role, values } of roles) console.log(`${role}: ${values.join(", ")}`);
if (grants.length) grants.forEach((base, i) => console.log(`grant pstack-${i + 1} = ${base}`));
else console.log("grants: none needed");
console.log(`task.perCallModel: on ${perCallWasOn ? "(already on)" : dryRun ? "(would set)" : "(set)"}`);
for (const agent of PSTACK_AGENTS) {
  if (Object.hasOwn(overrides, agent)) {
    console.log(
      `warn: task.agentModelOverrides.${agent} is set, so a per-call model for ${agent} fails preflight. Remove that entry to let pstack route it.`,
    );
  }
}
