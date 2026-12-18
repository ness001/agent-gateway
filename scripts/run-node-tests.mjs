// Fast pure-Node runner for compiled Mocha TDD test suites in out/test/.
// Runs pure-Node tests directly via node:test without booting VS Code/Electron.
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, relative, resolve } from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const outTestRoot = join(root, "out", "test");
const require = createRequire(import.meta.url);

export function collectTestFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTestFiles(full));
    } else if (entry.name.endsWith(".test.js")) {
      results.push(full);
    }
  }
  return results.sort();
}

/**
 * Cycle-safe check: returns true if `entryPath` directly or transitively
 * calls `require("vscode")`. Runs an isolated BFS per root so cyclic back-edges
 * can never poison a shared negative cache.
 */
export function transitivelyRequiresVscode(entryPath, resolver = require.resolve) {
  const visited = new Set([entryPath]);
  const queue = [entryPath];
  const reqRegex = /\brequire\(["']([^"']+)["']\)/g;
  while (queue.length > 0) {
    const current = queue.shift();
    const content = readFileSync(current, "utf8");
    for (const match of content.matchAll(reqRegex)) {
      const spec = match[1];
      if (spec === "vscode") {
        return true;
      }
      if (!spec.startsWith(".")) {
        continue;
      }
      let resolved;
      try {
        resolved = resolver(spec, { paths: [dirname(current)] });
      } catch {
        continue;
      }
      if (resolved.endsWith(".js") && !visited.has(resolved)) {
        visited.add(resolved);
        queue.push(resolved);
      }
    }
  }
  return false;
}

function installMochaTddGlobals({ grep, bail }) {
  const suiteStack = [];
  let bailed = false;
  globalThis.suite = (name, fn) => {
    suiteStack.push(name);
    try {
      describe(name, fn);
    } finally {
      suiteStack.pop();
    }
  };
  globalThis.test = (name, fn) => {
    const fullName = [...suiteStack, name].join(" ");
    if (grep && !grep.test(fullName)) {
      return;
    }
    it(name, async (t) => {
      if (bail && bailed) {
        t.skip("bailed after earlier failure");
        return;
      }
      const ctx = {
        skip: () => {
          t.skip();
        },
        timeout: () => {},
      };
      try {
        if (fn.length > 0) {
          await new Promise((resolveDone, rejectDone) => {
            fn.call(ctx, (err) => (err ? rejectDone(err) : resolveDone()));
          });
        } else {
          await fn.call(ctx);
        }
      } catch (err) {
        if (bail) {
          bailed = true;
        }
        throw err;
      }
    });
  };
  globalThis.setup = (fn) => beforeEach(fn);
  globalThis.teardown = (fn) => afterEach(fn);
  globalThis.suiteSetup = (fn) => before(fn);
  globalThis.suiteTeardown = (fn) => after(fn);
}

export function parseArgs(argv) {
  let grep;
  let includePerf = false;
  let bail = process.env.TEST_NODE_BAIL === "1";
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--grep" && i + 1 < argv.length) {
      grep = new RegExp(argv[++i]);
    } else if (arg === "--include-perf") {
      includePerf = true;
    } else if (arg === "--bail") {
      bail = true;
    } else if (!arg.startsWith("-")) {
      files.push(resolve(root, arg));
    }
  }
  return { grep, includePerf, bail, files };
}

function main() {
  const { grep, includePerf, bail, files } = parseArgs(process.argv.slice(2));
  const candidates =
    files.length > 0
      ? files
      : collectTestFiles(outTestRoot).filter(
          (file) => includePerf || !basename(file).endsWith(".perf.test.js"),
        );

  const nodeFiles = [];
  const skippedVscode = [];
  for (const file of candidates) {
    if (transitivelyRequiresVscode(file)) {
      skippedVscode.push(relative(root, file));
    } else {
      nodeFiles.push(file);
    }
  }

  installMochaTddGlobals({ grep, bail });
  for (const file of nodeFiles) {
    require(file);
  }
  if (skippedVscode.length > 0 && files.length === 0) {
    console.log(
      `[test:node] running ${nodeFiles.length} pure-Node suite(s); skipped ${skippedVscode.length} vscode-host suite(s)`,
    );
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main();
}
