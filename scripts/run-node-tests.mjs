// Fast pure-Node runner for compiled Mocha TDD test suites in out/test/.
// Runs pure-Node tests directly via node:test without booting VS Code/Electron.
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, relative, resolve } from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const outTestRoot = join(root, "out", "test");
const require = createRequire(import.meta.url);

function collectTestFiles(dir) {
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

const vscodeDepsCache = new Map();

function transitivelyRequiresVscode(filePath, visiting = new Set()) {
  if (vscodeDepsCache.has(filePath)) {
    return vscodeDepsCache.get(filePath);
  }
  if (visiting.has(filePath)) {
    return false;
  }
  visiting.add(filePath);
  const content = readFileSync(filePath, "utf8");
  const reqRegex = /\brequire\(["']([^"']+)["']\)/g;
  let needsVscode = false;
  for (const match of content.matchAll(reqRegex)) {
    const spec = match[1];
    if (spec === "vscode") {
      needsVscode = true;
      break;
    }
    if (spec.startsWith(".")) {
      let resolved;
      try {
        resolved = require.resolve(spec, { paths: [dirname(filePath)] });
      } catch {
        continue;
      }
      if (
        resolved.endsWith(".js") &&
        transitivelyRequiresVscode(resolved, visiting)
      ) {
        needsVscode = true;
        break;
      }
    }
  }
  vscodeDepsCache.set(filePath, needsVscode);
  return needsVscode;
}

function installMochaTddGlobals(grepRegex) {
  let suiteStack = [];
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
    if (grepRegex && !grepRegex.test(fullName)) {
      return;
    }
    it(name, async (t) => {
      const ctx = {
        skip: () => {
          t.skip();
        },
        timeout: () => {},
      };
      if (fn.length > 0) {
        await new Promise((resolveDone, rejectDone) => {
          fn.call(ctx, (err) => (err ? rejectDone(err) : resolveDone()));
        });
      } else {
        await fn.call(ctx);
      }
    });
  };
  globalThis.setup = (fn) => beforeEach(fn);
  globalThis.teardown = (fn) => afterEach(fn);
  globalThis.suiteSetup = (fn) => before(fn);
  globalThis.suiteTeardown = (fn) => after(fn);
}

function parseArgs(argv) {
  let grep;
  let includePerf = false;
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--grep" && i + 1 < argv.length) {
      grep = new RegExp(argv[++i]);
    } else if (arg === "--include-perf") {
      includePerf = true;
    } else if (!arg.startsWith("-")) {
      files.push(resolve(root, arg));
    }
  }
  return { grep, includePerf, files };
}

const { grep, includePerf, files } = parseArgs(process.argv.slice(2));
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

installMochaTddGlobals(grep);
for (const file of nodeFiles) {
  require(file);
}
if (skippedVscode.length > 0 && files.length === 0) {
  console.log(
    `[test:node] running ${nodeFiles.length} pure-Node suite(s); skipped ${skippedVscode.length} vscode-host suite(s)`,
  );
}
