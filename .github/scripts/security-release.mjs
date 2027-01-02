import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const TEST_ONLY_GO_MODULES = [
  "github.com/frankban/quicktest",
  "github.com/onsi/ginkgo",
  "github.com/onsi/gomega",
  "github.com/stretchr/testify",
  "github.com/vektra/mockery",
];

const ALWAYS_SHIPPED_FILES = new Set([
  "Dockerfile",
  "ci.Dockerfile",
  "goreleaser.Dockerfile",
  ".goreleaser.yml",
  ".github/workflows/ghcr.yml",
  "main.go",
]);

const ALWAYS_SHIPPED_PREFIXES = [
  "internal/",
  "migrations/",
  "graphql/",
  "webui/src/",
  "webui/public/",
];

function git(args, { allowFailure = false } = {}) {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trimEnd();
  } catch (err) {
    if (allowFailure) {
      return "";
    }
    throw err;
  }
}

export function isTestOnlyGoModDiff(goModDiff) {
  if (!goModDiff || !goModDiff.trim()) {
    return false;
  }
  const changedModules = new Set();
  for (const line of goModDiff.split("\n")) {
    if (
      (!line.startsWith("+") && !line.startsWith("-")) ||
      line.startsWith("+++") ||
      line.startsWith("---")
    ) {
      continue;
    }
    const trimmed = line.slice(1).trim();
    if (!trimmed || trimmed.startsWith("//")) {
      continue;
    }
    if (trimmed.startsWith("go ") || trimmed.startsWith("toolchain ")) {
      return false;
    }
    const match = trimmed.match(/^([a-zA-Z0-9._~/-]+)\s+v\d+/);
    if (match) {
      changedModules.add(match[1]);
    }
  }
  if (changedModules.size === 0) {
    return false;
  }
  for (const mod of changedModules) {
    const isTestOnly = TEST_ONLY_GO_MODULES.some(
      (prefix) => mod === prefix || mod.startsWith(`${prefix}/`),
    );
    if (!isTestOnly) {
      return false;
    }
  }
  return true;
}

export function didWebuiProdDependenciesChange(prevPkgJson, currPkgJson) {
  try {
    const prev = JSON.parse(prevPkgJson || "{}");
    const curr = JSON.parse(currPkgJson || "{}");
    const prevDeps = JSON.stringify(sortObject(prev.dependencies || {}));
    const currDeps = JSON.stringify(sortObject(curr.dependencies || {}));
    return prevDeps !== currDeps;
  } catch {
    return true;
  }
}

function sortObject(obj) {
  return Object.fromEntries(
    Object.keys(obj)
      .sort()
      .map((k) => [k, obj[k]]),
  );
}

export function analyzeShippedChange(
  changedFiles,
  { goModDiff = "", prevWebuiPkg = "", currWebuiPkg = "" } = {},
) {
  const files = changedFiles.filter(Boolean);
  if (files.length === 0) {
    return { shipped: false, reason: "no_changed_files" };
  }

  for (const file of files) {
    if (
      ALWAYS_SHIPPED_FILES.has(file) ||
      ALWAYS_SHIPPED_PREFIXES.some((prefix) => file.startsWith(prefix))
    ) {
      return { shipped: true, reason: `shipped_file:${file}` };
    }
  }

  const touchedGoMod = files.includes("go.mod");
  const touchedGoSum = files.includes("go.sum");
  if (touchedGoMod || touchedGoSum) {
    if (touchedGoMod && isTestOnlyGoModDiff(goModDiff)) {
      // Only Go test modules changed; keep checking remaining files.
    } else {
      return { shipped: true, reason: "shipped_go_dependency" };
    }
  }

  const touchedWebuiPkg = files.includes("webui/package.json");
  const touchedWebuiLock = files.includes("webui/bun.lock");
  if (touchedWebuiPkg) {
    if (didWebuiProdDependenciesChange(prevWebuiPkg, currWebuiPkg)) {
      return { shipped: true, reason: "shipped_webui_prod_dependency" };
    }
  } else if (touchedWebuiLock) {
    // Lockfile-only security update (for example a transitive override/bump).
    return { shipped: true, reason: "shipped_webui_lockfile_update" };
  }

  return { shipped: false, reason: "non_shipped_files_only" };
}

export function findLatestStableTag(tags) {
  const parsed = [];
  for (const tag of tags) {
    const m = tag.trim().match(/^v(\d+)\.(\d+)\.(\d+)$/);
    if (!m) {
      continue;
    }
    parsed.push({
      tag: tag.trim(),
      major: Number(m[1]),
      minor: Number(m[2]),
      patch: Number(m[3]),
    });
  }
  parsed.sort(
    (a, b) => b.major - a.major || b.minor - a.minor || b.patch - a.patch,
  );
  return parsed[0] || null;
}

export function hasFeatureOrBreakingCommit(commits) {
  return commits.some((subject) => {
    const s = subject.trim();
    return /^feat(\([^)]+\))?!?:/.test(s) || /^[a-z]+(\([^)]+\))?!:/.test(s);
  });
}

export function computeNextPatchRelease(tags, commitsSinceTag) {
  const latest = findLatestStableTag(tags);
  if (!latest) {
    return { ok: false, reason: "no_stable_tag_found" };
  }
  if (hasFeatureOrBreakingCommit(commitsSinceTag)) {
    return {
      ok: false,
      reason: "unreleased_feature_or_breaking_commits",
      latestTag: latest.tag,
    };
  }
  const nextVersion = `${latest.major}.${latest.minor}.${latest.patch + 1}`;
  return {
    ok: true,
    latestTag: latest.tag,
    nextVersion,
    nextTag: `v${nextVersion}`,
  };
}

function formatBullet(subject, stripPattern) {
  const cleaned = subject.trim().replace(stripPattern, "").trim();
  if (!cleaned) {
    return null;
  }
  const capitalized = cleaned[0].toUpperCase() + cleaned.slice(1);
  return `- ${capitalized}`;
}

export function formatChangelogEntry({ version, date, commits }) {
  const security = [];
  const fixed = [];
  const changed = [];

  for (const raw of commits) {
    const subject = raw.trim();
    if (!subject || /^chore\(release\):/i.test(subject)) {
      continue;
    }
    if (/^fix\(security\):/i.test(subject)) {
      const bullet = formatBullet(subject, /^fix\(security\):\s*/i);
      if (bullet) security.push(bullet);
    } else if (/^fix(\([^)]+\))?:/i.test(subject)) {
      const bullet = formatBullet(subject, /^fix(\([^)]+\))?:\s*/i);
      if (bullet) fixed.push(bullet);
    } else {
      const bullet = formatBullet(subject, /^[a-z]+(\([^)]+\))?:\s*/i);
      if (bullet) changed.push(bullet);
    }
  }

  const lines = [`## [${version}] - ${date}`];

  if (security.length > 0) {
    lines.push("", "### Security", "", ...security);
  }
  if (fixed.length > 0) {
    lines.push("", "### Fixed", "", ...fixed);
  }
  if (changed.length > 0) {
    lines.push("", "### Changed", "", ...changed);
  }

  return lines.join("\n");
}

export function upsertChangelog(existingContent, entryMarkdown, version) {
  const escapedVersion = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const existingSectionRe = new RegExp(
    `## \\[${escapedVersion}\\][^\\n]*\\n[\\s\\S]*?(?=\\n## \\[|$)`,
  );

  if (existingSectionRe.test(existingContent)) {
    return existingContent.replace(existingSectionRe, entryMarkdown);
  }

  const unreleasedHeader = "## [Unreleased]";
  const idx = existingContent.indexOf(unreleasedHeader);
  if (idx === -1) {
    throw new Error("CHANGELOG.md is missing '## [Unreleased]' header");
  }
  const afterHeader = idx + unreleasedHeader.length;
  const before = existingContent.slice(0, afterHeader);
  const rest = existingContent.slice(afterHeader).replace(/^\n+/, "");
  return `${before}\n\n${entryMarkdown}\n\n${rest}`;
}

export function parseReleasePrepCommit(subject) {
  const m = subject
    .trim()
    .match(
      /^chore\(release\): prepare (v(\d+\.\d+\.\d+)) changelog \(#(\d+)\)$/,
    );
  if (!m) {
    return null;
  }
  return {
    tag: m[1],
    version: m[2],
    prNumber: Number(m[3]),
  };
}

function writeOutputs(entries) {
  for (const [key, value] of Object.entries(entries)) {
    process.stdout.write(`${key}=${value}\n`);
  }
}

function runCli(argv) {
  const [command, ...args] = argv;

  if (command === "should-release") {
    const headSubject = git(["log", "-1", "--format=%s", "HEAD"]);
    if (!/^fix\(security\):/i.test(headSubject)) {
      writeOutputs({
        should_release: "false",
        reason: "head_not_security_fix",
      });
      return;
    }

    const changedFiles = git([
      "diff-tree",
      "--no-commit-id",
      "--name-only",
      "-r",
      "HEAD",
    ])
      .split("\n")
      .filter(Boolean);

    const goModDiff = changedFiles.includes("go.mod")
      ? git(["diff", "HEAD~1", "HEAD", "--", "go.mod"], { allowFailure: true })
      : "";
    const prevWebuiPkg = changedFiles.includes("webui/package.json")
      ? git(["show", "HEAD~1:webui/package.json"], { allowFailure: true })
      : "";
    const currWebuiPkg = changedFiles.includes("webui/package.json")
      ? git(["show", "HEAD:webui/package.json"], { allowFailure: true })
      : "";

    const shippedCheck = analyzeShippedChange(changedFiles, {
      goModDiff,
      prevWebuiPkg,
      currWebuiPkg,
    });
    if (!shippedCheck.shipped) {
      writeOutputs({
        should_release: "false",
        reason: shippedCheck.reason,
      });
      return;
    }

    const tags = git(["tag", "--list", "v*.*.*"]).split("\n").filter(Boolean);
    const latest = findLatestStableTag(tags);
    if (!latest) {
      writeOutputs({
        should_release: "false",
        reason: "no_stable_tag_found",
      });
      return;
    }

    const commitsSinceTag = git([
      "log",
      "--reverse",
      "--format=%s",
      `${latest.tag}..HEAD`,
    ])
      .split("\n")
      .filter(Boolean);

    const next = computeNextPatchRelease(tags, commitsSinceTag);
    if (!next.ok) {
      writeOutputs({
        should_release: "false",
        reason: next.reason,
        latest_tag: next.latestTag || "",
      });
      return;
    }

    writeOutputs({
      should_release: "true",
      reason: shippedCheck.reason,
      latest_tag: next.latestTag,
      next_version: next.nextVersion,
      next_tag: next.nextTag,
    });
    return;
  }

  if (command === "update-changelog") {
    const opts = {};
    for (let i = 0; i < args.length; i += 2) {
      opts[args[i].replace(/^--/, "")] = args[i + 1];
    }
    const { version, since, date, file = "CHANGELOG.md" } = opts;
    if (!version || !since || !date) {
      throw new Error(
        "Usage: update-changelog --version X.Y.Z --since vA.B.C --date YYYY-MM-DD [--file CHANGELOG.md]",
      );
    }
    const commits = git(["log", "--reverse", "--format=%s", `${since}..HEAD`])
      .split("\n")
      .filter(Boolean);
    const entry = formatChangelogEntry({ version, date, commits });
    const existing = readFileSync(file, "utf8");
    const updated = upsertChangelog(existing, entry, version);
    writeFileSync(file, updated, "utf8");
    return;
  }

  if (command === "parse-release-commit") {
    const subject = git(["log", "-1", "--format=%s", "HEAD"]);
    const parsed = parseReleasePrepCommit(subject);
    if (!parsed) {
      writeOutputs({ is_release_prep: "false" });
      return;
    }
    writeOutputs({
      is_release_prep: "true",
      tag: parsed.tag,
      version: parsed.version,
      pr_number: String(parsed.prNumber),
    });
    return;
  }

  throw new Error(`Unknown command: ${command || "(none)"}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runCli(process.argv.slice(2));
}
