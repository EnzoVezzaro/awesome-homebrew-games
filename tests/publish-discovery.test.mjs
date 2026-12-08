import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const run = (cwd, bin, ...args) =>
  spawnSync(bin, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, DISCOVERY_BRANCH: "main" },
  });
const git = (cwd, ...args) => {
  const result = run(cwd, "git", ...args);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};

test("publishes discovery on top of concurrent main updates without losing report state", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "discovery-publish-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const remote = join(dir, "remote.git");
  const writer = join(dir, "writer");
  const runner = join(dir, "runner");
  git(dir, "init", "--bare", "--initial-branch=main", remote);
  git(dir, "clone", remote, writer);
  git(writer, "config", "user.name", "Concurrent writer");
  git(writer, "config", "user.email", "writer@example.test");
  mkdirSync(join(writer, "scripts"));
  mkdirSync(join(writer, "discovery"));
  const report = "discovery/report.txt";
  writeFileSync(join(writer, report), "initial\n");
  copyFileSync(new URL("../scripts/publish-discovery.sh", import.meta.url),
    join(writer, "scripts/publish-discovery.sh"));
  writeFileSync(join(writer, "scripts/discover.mjs"), `
    import { readFileSync, writeFileSync } from "node:fs";
    import { execFileSync } from "node:child_process";
    const report = ${JSON.stringify(report)};
    const writer = ${JSON.stringify(writer)};
    const previous = readFileSync(report, "utf8");
    if (previous === "initial\\n") {
      writeFileSync(${JSON.stringify(join(writer, report))}, "human review\\n");
      execFileSync("git", ["commit", "-am", "human review"], { cwd: writer });
      execFileSync("git", ["push", "origin", "main"], { cwd: writer });
    }
    if (!previous.includes("scanned")) writeFileSync(report, previous + "scanned\\n");
  `);
  git(writer, "add", ".");
  git(writer, "commit", "-m", "initial fixture");
  git(writer, "push", "origin", "main");
  // Match checkout's default shallow initial fetch.
  git(dir, "clone", "--depth=1", new URL(`file://${remote}`).href, runner);
  const result = run(runner, "bash", "scripts/publish-discovery.sh");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Default branch advanced during discovery \(attempt 1\/3\)/);
  assert.equal(readFileSync(join(runner, report), "utf8"), "human review\nscanned\n");
  assert.equal(git(remote, "show", "main:" + report), "human review\nscanned");
  assert.equal(git(remote, "log", "-3", "--format=%s"), [
    "chore: update daily discovery report", "human review", "initial fixture",
  ].join("\n"));
  const noChange = run(runner, "bash", "scripts/publish-discovery.sh");
  assert.equal(noChange.status, 0, noChange.stderr);
  assert.match(noChange.stdout, /No new candidates/);
  assert.equal(git(remote, "rev-list", "--count", "main"), "3");
});
