import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeShippedChange,
  computeNextPatchRelease,
  didWebuiProdDependenciesChange,
  formatChangelogEntry,
  isTestOnlyGoModDiff,
  parseReleasePrepCommit,
  upsertChangelog,
} from "./security-release.mjs";

test("isTestOnlyGoModDiff distinguishes test-only Go updates from runtime updates", () => {
  const testOnlyDiff = [
    "diff --git a/go.mod b/go.mod",
    "--- a/go.mod",
    "+++ b/go.mod",
    "-	github.com/onsi/ginkgo/v2 v2.38.0",
    "+	github.com/onsi/ginkgo/v2 v2.40.3",
    "-	github.com/onsi/gomega v1.46.0",
    "+	github.com/onsi/gomega v1.47.2",
  ].join("\n");
  assert.equal(isTestOnlyGoModDiff(testOnlyDiff), true);

  const runtimeDiff = [
    "diff --git a/go.mod b/go.mod",
    "--- a/go.mod",
    "+++ b/go.mod",
    "-	github.com/jackc/pgx/v5 v5.13.0",
    "+	github.com/jackc/pgx/v5 v5.14.0",
  ].join("\n");
  assert.equal(isTestOnlyGoModDiff(runtimeDiff), false);
});

test("didWebuiProdDependenciesChange distinguishes prod dependencies from devDependencies", () => {
  const prev = JSON.stringify({
    dependencies: { react: "^19.2.1" },
    devDependencies: { vitest: "^3.2.4" },
  });
  const devOnlyBump = JSON.stringify({
    dependencies: { react: "^19.2.1" },
    devDependencies: { vitest: "^3.2.5" },
  });
  const prodBump = JSON.stringify({
    dependencies: { react: "^19.2.2" },
    devDependencies: { vitest: "^3.2.4" },
  });

  assert.equal(didWebuiProdDependenciesChange(prev, devOnlyBump), false);
  assert.equal(didWebuiProdDependenciesChange(prev, prodBump), true);
});

test("analyzeShippedChange filters out docs and dev-only updates", () => {
  assert.equal(
    analyzeShippedChange(["docs/package.json", "docs/bun.lock"]).shipped,
    false,
  );

  const prev = JSON.stringify({
    dependencies: { react: "^19.2.1" },
    devDependencies: { vitest: "^3.2.4" },
  });
  const devBump = JSON.stringify({
    dependencies: { react: "^19.2.1" },
    devDependencies: { vitest: "^3.2.5" },
  });
  assert.equal(
    analyzeShippedChange(["webui/package.json", "webui/bun.lock"], {
      prevWebuiPkg: prev,
      currWebuiPkg: devBump,
    }).shipped,
    false,
  );

  // Transitive lockfile-only security bump still triggers a release.
  assert.equal(analyzeShippedChange(["webui/bun.lock"]).shipped, true);

  // Dockerfile / Go runtime security bumps trigger a release.
  assert.equal(
    analyzeShippedChange(["Dockerfile", "ci.Dockerfile"]).shipped,
    true,
  );
});

test("computeNextPatchRelease ignores prereleases and blocks when unreleased features exist", () => {
  const tags = ["v1.0.0-rc.6", "v1.0.0", "v1.0.1", "v0.14.0"];

  const ok = computeNextPatchRelease(tags, [
    "fix(security): update module github.com/jackc/pgx/v5 to v5.14.0 (#96)",
  ]);
  assert.deepEqual(ok, {
    ok: true,
    latestTag: "v1.0.1",
    nextVersion: "1.0.2",
    nextTag: "v1.0.2",
  });

  const blocked = computeNextPatchRelease(tags, [
    "feat: add new search facet (#97)",
    "fix(security): update react to 19.2.2 (#98)",
  ]);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, "unreleased_feature_or_breaking_commits");
});

test("formatChangelogEntry and upsertChangelog produce Prettier-clean Keep a Changelog output and stay idempotent", () => {
  const existing = `# Changelog

## [Unreleased]

## [1.0.1] - 2027-01-02

### Security

- Previous fix (#94).
`;

  const entry = formatChangelogEntry({
    version: "1.0.2",
    date: "2027-01-05",
    commits: [
      "build(deps): update go-dependencies (#99)",
      "fix(security): update react to 19.2.2 (#100)",
    ],
  });

  const inserted = upsertChangelog(existing, entry, "1.0.2");
  assert.match(
    inserted,
    /## \[Unreleased\]\n\n## \[1\.0\.2\] - 2027-01-05\n\n### Security\n\n- Update react to 19\.2\.2 \(#100\)\n\n### Changed\n\n- Update go-dependencies \(#99\)\n\n## \[1\.0\.1\] - 2027-01-02/,
  );

  const entryUpdated = formatChangelogEntry({
    version: "1.0.2",
    date: "2027-01-05",
    commits: [
      "fix(security): update react to 19.2.2 (#100)",
      "fix(security): update pgx to v5.14.1 (#101)",
    ],
  });
  const replaced = upsertChangelog(inserted, entryUpdated, "1.0.2");
  assert.equal(replaced.match(/## \[1\.0\.2\]/g)?.length, 1);
  assert.match(replaced, /Update pgx to v5\.14\.1 \(#101\)/);
});

test("parseReleasePrepCommit parses squash-merged release PR titles", () => {
  assert.deepEqual(
    parseReleasePrepCommit("chore(release): prepare v1.0.2 changelog (#105)"),
    {
      tag: "v1.0.2",
      version: "1.0.2",
      prNumber: 105,
    },
  );
  assert.equal(
    parseReleasePrepCommit(
      "chore(release): prepare v1.0.0-rc.1 changelog (#76)",
    ),
    null,
  );
});
