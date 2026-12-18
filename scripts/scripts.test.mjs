// Node-only unit tests for the build scripts; run with `node --test`.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { checkBudget, packageOf, summarize } from "./bundle-budget.mjs";
import { transitivelyRequiresVscode } from "./run-node-tests.mjs";

test("packageOf handles scoped, nested and app inputs", () => {
  assert.equal(
    packageOf("node_modules/.pnpm/a@1/node_modules/@scope/pkg/x.js"),
    "@scope/pkg",
  );
  assert.equal(packageOf("node_modules\\zod\\lib\\index.js"), "zod");
  assert.equal(packageOf("src/extension.ts"), "(app)");
});

test("summarize sorts inputs and sums per package", () => {
  const meta = {
    outputs: {
      "dist/extension.cjs": {
        inputs: {
          "src/a.ts": { bytesInOutput: 5 },
          "node_modules/z/a.js": { bytesInOutput: 7 },
          "node_modules/z/b.js": { bytesInOutput: 4 },
        },
      },
    },
  };
  const s = summarize(meta);
  assert.equal(s.inputs[0].path, "node_modules/z/a.js");
  assert.deepEqual(s.packages, [
    { name: "z", bytes: 11 },
    { name: "(app)", bytes: 5 },
  ]);
});

test("checkBudget passes at or below ceiling and fails above", () => {
  assert.equal(checkBudget(450_000, 700_000).ok, true);
  assert.equal(checkBudget(700_000, 700_000).ok, true);
  assert.equal(checkBudget(700_001, 700_000).ok, false);
});

test("transitivelyRequiresVscode handles cyclic imports without false negatives", () => {
  const dir = mkdtempSync(join(tmpdir(), "ag-cycle-"));
  try {
    // a.js <-> b.js cycle, and a.js also requires c.js -> vscode.
    // Querying b.js first must still discover vscode via a.js -> c.js,
    // and querying a.js second must also return true.
    writeFileSync(
      join(dir, "a.js"),
      'require("./b.js"); require("./c.js");\n',
    );
    writeFileSync(join(dir, "b.js"), 'require("./a.js");\n');
    writeFileSync(join(dir, "c.js"), 'require("vscode");\n');
    writeFileSync(join(dir, "pureA.js"), 'require("./pureB.js");\n');
    writeFileSync(join(dir, "pureB.js"), 'require("./pureA.js");\n');
    assert.equal(transitivelyRequiresVscode(join(dir, "b.js")), true);
    assert.equal(transitivelyRequiresVscode(join(dir, "a.js")), true);
    assert.equal(transitivelyRequiresVscode(join(dir, "pureA.js")), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("run-node-tests.mjs --bail stops executing tests after the first failure", () => {
  const dir = mkdtempSync(join(tmpdir(), "ag-bail-"));
  try {
    const suiteFile = join(dir, "bail.test.js");
    writeFileSync(
      suiteFile,
      [
        'suite("bail-check", () => {',
        '  test("passes first", () => {});',
        '  test("fails second", () => { throw new Error("boom"); });',
        '  test("must not run third", () => { console.log("SHOULD_NOT_RUN"); });',
        "});",
      ].join("\n"),
    );
    const res = spawnSync(
      process.execPath,
      ["scripts/run-node-tests.mjs", "--bail", suiteFile],
      { encoding: "utf8" },
    );
    assert.equal(res.status, 1);
    assert.ok(!res.stdout.includes("SHOULD_NOT_RUN"));
    assert.ok(res.stdout.includes("bailed after earlier failure"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
