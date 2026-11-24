#!/usr/bin/env node
// Renders upstream pstack plus the OMP overlay into omp/dist, and with --link
// symlinks its skills into ~/.agents/skills and its agents into ~/.omp/agent/agents.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST = path.join(fs.realpathSync(ROOT), "omp", "dist");
const SKIP_NAMES = new Set(["node_modules", ".DS_Store"]);

function walkFiles(dir, rel = "") {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_NAMES.has(entry.name)) continue;
    const relPath = rel ? path.join(rel, entry.name) : entry.name;
    if (entry.isDirectory()) out.push(...walkFiles(path.join(dir, entry.name), relPath));
    else out.push(relPath);
  }
  return out;
}

function leftCells(file) {
  const cells = new Set();
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = /^\| (.+?) \| /.exec(line);
    if (!m) continue;
    const cell = m[1];
    if (/^-+$/.test(cell) || cell === "Cursor") continue;
    cells.add(cell);
  }
  return cells;
}

function frontmatterName(text) {
  const fm = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!fm) return undefined;
  const m = /^name:\s*(.*?)\s*$/m.exec(fm[1]);
  return m ? m[1].replace(/^(["'])(.*)\1$/, "$2") : undefined;
}

function check() {
  const failures = [];

  const adapterCells = leftCells(path.join(ROOT, "omp", "adapter.md"));
  for (const cell of leftCells(path.join(ROOT, "docs", "harness", "claude-code.md"))) {
    if (!adapterCells.has(cell)) {
      failures.push(`OMP adapter has no row for ${cell} (docs/harness/claude-code.md)`);
    }
  }

  const skillsDir = path.join(ROOT, "skills");
  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const skillFile = path.join(skillsDir, entry.name, "SKILL.md");
    if (!fs.existsSync(skillFile)) continue;
    const name = frontmatterName(fs.readFileSync(skillFile, "utf8"));
    if (name !== entry.name) {
      failures.push(`skills/${entry.name}/SKILL.md has name "${name}", not its folder name ${entry.name}`);
    }
  }

  for (const rel of walkFiles(path.join(ROOT, "omp", "skills"))) {
    if (fs.existsSync(path.join(skillsDir, rel))) {
      failures.push(`omp/skills/${rel} would overwrite an upstream file`);
    }
  }

  return failures;
}

function copyFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  fs.chmodSync(dest, fs.statSync(src).mode & 0o111 ? 0o755 : 0o644);
}

function copyTree(srcDir, destDir) {
  for (const rel of walkFiles(srcDir)) copyFile(path.join(srcDir, rel), path.join(destDir, rel));
}

function copyAgents(srcDir) {
  const names = fs.existsSync(srcDir) ? fs.readdirSync(srcDir).filter((f) => f.endsWith(".md")) : [];
  for (const name of names) copyFile(path.join(srcDir, name), path.join(DIST, "agents", name));
  return names;
}

function insertAfterH1(text, line) {
  return text.replace(/^(# .*)\n+/m, `$1\n\n${line}\n\n`);
}

function render() {
  fs.rmSync(DIST, { recursive: true, force: true });
  copyTree(path.join(ROOT, "skills"), path.join(DIST, "skills"));
  copyTree(path.join(ROOT, "omp", "skills"), path.join(DIST, "skills"));
  const upstreamAgents = copyAgents(path.join(ROOT, "agents"));
  copyAgents(path.join(ROOT, "omp", "agents"));
  copyTree(path.join(ROOT, "docs", "guide"), path.join(DIST, "docs", "guide"));
  copyFile(path.join(ROOT, "docs", "harness", "claude-code.md"), path.join(DIST, "docs", "harness", "claude-code.md"));
  const adapterPath = path.join(DIST, "docs", "harness", "omp.md");
  copyFile(path.join(ROOT, "omp", "adapter.md"), adapterPath);
  copyFile(path.join(ROOT, "README.md"), path.join(DIST, "README.md"));
  copyFile(path.join(ROOT, "LICENSE"), path.join(DIST, "LICENSE"));

  const skillLine = `In OMP, read [the OMP adapter](${adapterPath}) once per session before you follow this skill. It maps the Cursor names in pstack skills to OMP.`;
  const agentLine = `In OMP, read [the OMP adapter](${adapterPath}) before any other work. It maps the Cursor names in pstack files to OMP.`;

  const skillNames = fs
    .readdirSync(path.join(DIST, "skills"), { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  let withLine = 0;
  for (const name of skillNames) {
    const file = path.join(DIST, "skills", name, "SKILL.md");
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    if (!/^# /m.test(text)) continue;
    fs.writeFileSync(file, insertAfterH1(text, skillLine));
    withLine++;
  }

  for (const name of upstreamAgents) {
    const file = path.join(DIST, "agents", name);
    let text = fs.readFileSync(file, "utf8");
    text = text.replace(/^---\n[\s\S]*?\n---\n/, (fm) =>
      fm
        .split("\n")
        .filter((l) => !/^(model|is_background):/.test(l))
        .join("\n"),
    );
    fs.writeFileSync(file, insertAfterH1(text, agentLine));
  }

  const agentCount = fs.readdirSync(path.join(DIST, "agents")).length;
  console.log(`${skillNames.length} skills, ${withLine} with the adapter line, ${agentCount} agents -> ${DIST}`);
}

function isOurLink(p) {
  try {
    return fs.lstatSync(p).isSymbolicLink() && fs.readlinkSync(p).startsWith(`${DIST}/`);
  } catch {
    return false;
  }
}

function syncLinks(srcDir, linkDir, entries) {
  let ok = true;
  fs.mkdirSync(linkDir, { recursive: true });
  for (const name of entries) {
    const linkPath = path.join(linkDir, name);
    const target = path.join(srcDir, name);
    let exists = true;
    try {
      fs.lstatSync(linkPath);
    } catch {
      exists = false;
    }
    if (!exists) {
      fs.symlinkSync(target, linkPath);
      console.log(`link ${linkPath}`);
    } else if (isOurLink(linkPath)) {
      if (fs.readlinkSync(linkPath) !== target) {
        fs.unlinkSync(linkPath);
        fs.symlinkSync(target, linkPath);
      }
    } else {
      console.log(`skip ${linkPath}: exists and is not an omp-pstack link`);
      ok = false;
    }
  }
  const current = new Set(entries);
  for (const name of fs.readdirSync(linkDir)) {
    const linkPath = path.join(linkDir, name);
    if (!current.has(name) && isOurLink(linkPath)) {
      fs.unlinkSync(linkPath);
      console.log(`unlink ${linkPath}`);
    }
  }
  return ok;
}

const failures = check();
if (failures.length) {
  for (const f of failures) console.log(`FAIL ${f}`);
  process.exit(1);
}
render();

if (process.argv.includes("--link")) {
  const skillsSrc = path.join(DIST, "skills");
  const agentsSrc = path.join(DIST, "agents");
  const skills = fs
    .readdirSync(skillsSrc, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  const agents = fs.readdirSync(agentsSrc).filter((f) => f.endsWith(".md"));
  const home = os.homedir();
  const okSkills = syncLinks(skillsSrc, path.join(home, ".agents", "skills"), skills);
  const okAgents = syncLinks(agentsSrc, path.join(home, ".omp", "agent", "agents"), agents);
  if (!okSkills || !okAgents) process.exitCode = 1;
}
