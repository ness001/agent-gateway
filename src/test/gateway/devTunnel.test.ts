import * as assert from "assert";
import { ChildProcess } from "node:child_process";

import {
  DevTunnelCli,
  DevTunnelError,
  DevTunnelHost,
  type ExecFn,
  type ExecResult,
  TUNNEL_ID_PATTERN,
  type TunnelHostExit,
  clientSetupText,
  deriveTunnelUrl,
  findDevTunnelCli,
  sanitizeCliMessage,
} from "../../gateway/devTunnel";

type Handler = (args: string[]) => ExecResult;

function fakeExec(handler: Handler, calls: string[][] = []): ExecFn {
  return async (_file, args) => {
    calls.push(args);
    return handler(args);
  };
}

const ok = (stdout: string): ExecResult => ({ code: 0, stdout, stderr: "" });

function tunnelJson(
  id: string,
  ports: { portNumber: number; portUri?: string }[],
  anonymous = false,
): string {
  return JSON.stringify({
    tunnel: {
      tunnelId: id,
      ports,
      accessControl: anonymous
        ? [{ type: "Anonymous", subjects: [], scopes: ["connect"] }]
        : [],
    },
  });
}

suite("devTunnel", () => {
  test("CLI missing: not on PATH and no WinGet link", async () => {
    const exec = fakeExec(() => ({
      code: -1,
      stdout: "",
      stderr: "",
      spawnError: "ENOENT",
    }));
    assert.strictEqual(
      await findDevTunnelCli({
        exec,
        platform: "win32",
        localAppData: "C:\\x",
        exists: () => false,
      }),
      undefined,
    );
  });

  test("CLI falls back to WinGet links on Windows", async () => {
    const exec: ExecFn = async (file) =>
      file === "devtunnel"
        ? { code: -1, stdout: "", stderr: "", spawnError: "ENOENT" }
        : ok("1.0");
    const found = await findDevTunnelCli({
      exec,
      platform: "win32",
      localAppData: "C:\\x",
      exists: () => true,
    });
    assert.ok(found?.endsWith("devtunnel.exe"));
  });

  test("CLI on PATH is preferred", async () => {
    assert.strictEqual(
      await findDevTunnelCli({ exec: fakeExec(() => ok("1.0")) }),
      "devtunnel",
    );
  });

  test("version check timeout is reported rather than classified as missing", async () => {
    await assert.rejects(
      findDevTunnelCli({
        exec: fakeExec(() => ({
          code: -1,
          stdout: "",
          stderr: "",
          timedOut: true,
        })),
        platform: "win32",
        localAppData: "C:\\x",
        exists: () => false,
      }),
      /devtunnel --version timed out after 10s/,
    );
  });

  test("version check failure reports exit code and redacted CLI output", async () => {
    await assert.rejects(
      findDevTunnelCli({
        exec: fakeExec(() => ({
          code: 7,
          stdout: "",
          stderr:
            "Failed to load configuration. token=eyJhbGciOi.eyJzdWIiOiIx.abc",
        })),
        platform: "win32",
        localAppData: "C:\\x",
        exists: () => false,
      }),
      (error: Error) => {
        assert.match(
          error.message,
          /devtunnel --version failed \(exit code 7\)/,
        );
        assert.match(error.message, /Failed to load configuration/);
        assert.ok(!error.message.includes("eyJhbGciOi"));
        return true;
      },
    );
  });

  test("an invalid configured path reports a start error without falling back", async () => {
    const files: string[] = [];
    await assert.rejects(
      findDevTunnelCli({
        cliPath: "C:\\missing\\devtunnel.exe",
        exec: async (file) => {
          files.push(file);
          return { code: -1, stdout: "", stderr: "", spawnError: "ENOENT" };
        },
      }),
      /Could not start devtunnel --version \(ENOENT\)/,
    );
    assert.deepStrictEqual(files, ["C:\\missing\\devtunnel.exe"]);
  });

  test("a permission error reports a start error instead of missing", async () => {
    await assert.rejects(
      findDevTunnelCli({
        exec: fakeExec(() => ({
          code: -1,
          stdout: "",
          stderr: "",
          spawnError: "EACCES",
        })),
      }),
      /Could not start devtunnel --version \(EACCES\)/,
    );
  });

  test("explicit executable path is checked before PATH", async () => {
    const files: string[] = [];
    assert.strictEqual(
      await findDevTunnelCli({
        cliPath: "C:\\tools\\devtunnel.exe",
        exec: async (file) => {
          files.push(file);
          return ok("1.0");
        },
      }),
      "C:\\tools\\devtunnel.exe",
    );
    assert.deepStrictEqual(files, ["C:\\tools\\devtunnel.exe"]);
  });

  test("not logged in", async () => {
    const cli = new DevTunnelCli(
      "devtunnel",
      fakeExec(() => ok("Not logged in.")),
    );
    assert.strictEqual(await cli.isLoggedIn(), false);
    const cli2 = new DevTunnelCli(
      "devtunnel",
      fakeExec(() => ({ code: 1, stdout: "", stderr: "x" })),
    );
    assert.strictEqual(await cli2.isLoggedIn(), false);
    const cli3 = new DevTunnelCli(
      "devtunnel",
      fakeExec(() => ok("Logged in as a@b.com using Microsoft.")),
    );
    assert.strictEqual(await cli3.isLoggedIn(), true);
  });

  test("reuses an existing tunnel without creating anything", async () => {
    const calls: string[][] = [];
    const cli = new DevTunnelCli(
      "devtunnel",
      fakeExec(
        () =>
          ok(
            tunnelJson(
              "neat-fog.jpe1",
              [
                {
                  portNumber: 24445,
                  portUri: "https://99vsjvtz-24445.jpe1.devtunnels.ms/",
                },
              ],
              true,
            ),
          ),
        calls,
      ),
    );
    const r = await cli.ensureTunnel("neat-fog.jpe1", 24445);
    assert.deepStrictEqual(calls, [["show", "neat-fog.jpe1", "--json"]]);
    assert.strictEqual(r.url, "https://99vsjvtz-24445.jpe1.devtunnels.ms");
    assert.strictEqual(r.urlSource, "portUri");
    assert.strictEqual(r.created, false);
  });

  test("existing tunnel with a different port gets the port added", async () => {
    const calls: string[][] = [];
    let shows = 0;
    const cli = new DevTunnelCli(
      "devtunnel",
      fakeExec((args) => {
        if (args[0] === "show") {
          shows++;
          return ok(
            tunnelJson(
              "t.jpe1",
              shows === 1
                ? [{ portNumber: 8080 }]
                : [
                    { portNumber: 8080 },
                    {
                      portNumber: 24445,
                      portUri: "https://t-24445.jpe1.devtunnels.ms/",
                    },
                  ],
              true,
            ),
          );
        }
        return ok("");
      }, calls),
    );
    const r = await cli.ensureTunnel("t.jpe1", 24445);
    assert.deepStrictEqual(
      calls.map((c) => c.slice(0, 2).join(" ")),
      ["show t.jpe1", "port create", "show t.jpe1"],
    );
    assert.strictEqual(r.portAdded, true);
    assert.strictEqual(r.url, "https://t-24445.jpe1.devtunnels.ms");
  });

  test("creates tunnel, port and anonymous access when stored ID is gone", async () => {
    const calls: string[][] = [];
    let created = false;
    const cli = new DevTunnelCli(
      "devtunnel",
      fakeExec((args) => {
        if (args[0] === "show" && args[1] === "old.jpe1") {
          return { code: 2, stdout: "", stderr: "Tunnel not found in jpe1" };
        }
        if (args[0] === "create") {
          created = true;
          return ok(tunnelJson("new-one.jpe1", []));
        }
        if (args[0] === "show") {
          return ok(tunnelJson("new-one.jpe1", [{ portNumber: 24445 }]));
        }
        return ok("");
      }, calls),
    );
    const r = await cli.ensureTunnel("old.jpe1", 24445);
    assert.ok(created);
    assert.deepStrictEqual(calls[1], [
      "create",
      "--expiration",
      "30d",
      "--json",
    ]);
    assert.deepStrictEqual(calls[2], [
      "port",
      "create",
      "new-one.jpe1",
      "-p",
      "24445",
      "--protocol",
      "http",
    ]);
    assert.deepStrictEqual(calls[3], [
      "access",
      "create",
      "new-one.jpe1",
      "-p",
      "24445",
      "--anonymous",
    ]);
    assert.strictEqual(r.created, true);
    assert.strictEqual(r.urlSource, "derived");
    assert.strictEqual(r.url, "https://new-one-24445.jpe1.devtunnels.ms");
  });

  test("create failure reports exit code, hint and redacted CLI message", async () => {
    const cli = new DevTunnelCli(
      "devtunnel",
      fakeExec(() => ({
        code: 1,
        stdout: "",
        stderr:
          "Anonymous does not have 'create' access scope. token=eyJhbGciOi.eyJzdWIiOiIx.abc\n",
      })),
    );
    await assert.rejects(cli.create(), (e: unknown) => {
      assert.ok(e instanceof DevTunnelError);
      assert.strictEqual(e.exitCode, 1);
      assert.match(e.message, /exit code 1/);
      assert.match(e.message, /devtunnel user login/);
      assert.match(e.message, /create' access scope/);
      assert.ok(!e.message.includes("eyJhbGciOi"));
      return true;
    });
  });

  test("timeouts produce a fixed hint", async () => {
    const cli = new DevTunnelCli(
      "devtunnel",
      fakeExec(() => ({ code: -1, stdout: "", stderr: "", timedOut: true })),
      undefined,
      5000,
    );
    await assert.rejects(cli.show("x.jpe1"), /Timed out after 5s/);
  });

  test("URL derivation and sanitizing", () => {
    assert.strictEqual(
      deriveTunnelUrl("kind-horse.jpe1", 24445),
      "https://kind-horse-24445.jpe1.devtunnels.ms",
    );
    assert.strictEqual(
      deriveTunnelUrl("abc", 80),
      "https://abc-80.devtunnels.ms",
    );
    assert.strictEqual(sanitizeCliMessage("\n\n"), undefined);
    assert.strictEqual(
      sanitizeCliMessage("key " + "A".repeat(40)),
      "key [redacted]",
    );
  });

  test("client setup text has name and URL but no key", () => {
    const text = clientSetupText(
      "My PC#1",
      "https://x-1.jpe1.devtunnels.ms/v1",
    );
    assert.match(text, /Suggested name: My-PC-1/);
    assert.match(
      text,
      /OpenAI-compatible base URL: https:\/\/x-1\.jpe1\.devtunnels\.ms\/v1\n/,
    );
    assert.match(
      text,
      /Use this URL and the gateway API key in an OpenAI-compatible client/,
    );
    assert.match(
      text,
      /To add it as an upstream.*Manage Remote APIs.*Add remote API/,
    );
  });
});

suite("devTunnel background host", () => {
  test("spawns without a shell or terminal and coalesces starts", async () => {
    const child = new ChildProcess();
    let calls = 0;
    const host = new DevTunnelHost((file, args, options) => {
      calls++;
      assert.strictEqual(file, "/cli path/devtunnel");
      assert.deepStrictEqual(args, ["host", "t.jpe1"]);
      assert.deepStrictEqual(options, {
        shell: false,
        windowsHide: true,
        stdio: "ignore",
      });
      return child;
    });
    const first = host.start("/cli path/devtunnel", "t.jpe1");
    assert.strictEqual(first, host.start("ignored", "other.jpe1"));
    assert.strictEqual(host.active, true);
    child.emit("spawn");
    await first;
    await host.start("ignored", "other.jpe1");
    assert.strictEqual(calls, 1);
    child.emit("exit", 0, null);
    assert.strictEqual(host.active, false);
  });

  test("spawn failures clear state without exposing CLI output", async () => {
    const child = new ChildProcess();
    const host = new DevTunnelHost(() => child);
    const started = host.start("devtunnel", "t.jpe1");
    child.emit("error", new Error("private CLI output"));
    await assert.rejects(started, (error: Error) => {
      assert.strictEqual(
        error.message,
        "Could not start the background dev tunnel host.",
      );
      return true;
    });
    assert.strictEqual(host.active, false);
  });

  test("unexpected exit reports only fixed process metadata and permits restart", async () => {
    const exits: TunnelHostExit[] = [];
    let child = new ChildProcess();
    const host = new DevTunnelHost(
      () => child,
      (exit) => exits.push(exit),
    );
    let started = host.start("devtunnel", "t.jpe1");
    child.emit("spawn");
    await started;
    child.emit("exit", 3, null);
    assert.strictEqual(host.active, false);
    assert.deepStrictEqual(exits, [{ kind: "exit", code: 3, signal: null }]);
    child = new ChildProcess();
    started = host.start("devtunnel", "t.jpe1");
    child.emit("spawn");
    await started;
    child.emit("exit", 0, null);
  });

  test("stop awaits exit and suppresses unexpected-exit notifications", async () => {
    const child = new ChildProcess();
    const signals: (NodeJS.Signals | number | undefined)[] = [];
    child.kill = (signal) => {
      signals.push(signal);
      return true;
    };
    const exits: TunnelHostExit[] = [];
    const host = new DevTunnelHost(
      () => child,
      (exit) => exits.push(exit),
    );
    const started = host.start("devtunnel", "t.jpe1");
    child.emit("spawn");
    await started;
    const stopped = host.stop();
    assert.strictEqual(stopped, host.stop());
    await Promise.resolve();
    assert.deepStrictEqual(signals, ["SIGTERM"]);
    assert.strictEqual(host.active, true);
    child.emit("exit", null, "SIGTERM");
    await stopped;
    assert.strictEqual(host.active, false);
    assert.deepStrictEqual(exits, []);
  });

  test("dispose force-kills an unresponsive host within a bounded delay", async () => {
    const child = new ChildProcess();
    const signals: (NodeJS.Signals | number | undefined)[] = [];
    child.kill = (signal) => {
      signals.push(signal);
      if (signal === "SIGKILL") {
        child.emit("exit", null, "SIGKILL");
      }
      return true;
    };
    const host = new DevTunnelHost(() => child, undefined, 5);
    const started = host.start("devtunnel", "t.jpe1");
    child.emit("spawn");
    await started;
    host.dispose();
    await host.stop();
    assert.deepStrictEqual(signals, ["SIGTERM", "SIGKILL"]);
    assert.strictEqual(host.active, false);
    await assert.rejects(host.start("devtunnel", "t.jpe1"), /disposed/);
  });

  test("failed forced stop retains active state and reports failure", async () => {
    const child = new ChildProcess();
    child.kill = () => false;
    const host = new DevTunnelHost(() => child, undefined, 5);
    const started = host.start("devtunnel", "t.jpe1");
    child.emit("spawn");
    await started;
    await assert.rejects(host.stop(), /did not stop/);
    assert.strictEqual(host.active, true);
    child.emit("exit", 0, null);
    assert.strictEqual(host.active, false);
  });
});

suite("devTunnel id validation", () => {
  test("TUNNEL_ID_PATTERN rejects shell metacharacters", () => {
    assert.ok(TUNNEL_ID_PATTERN.test("brave-cat-abc123.usw2"));
    for (const bad of ["x; rm -rf ~", "a&b", "$(x)", "a b", "`x`", "-flag"]) {
      assert.ok(!TUNNEL_ID_PATTERN.test(bad), bad);
    }
  });
});
