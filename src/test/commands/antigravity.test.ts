import * as assert from "node:assert/strict";
import * as vscode from "vscode";

import { PLACEHOLDER_API_KEY } from "../../clients/types";
import {
  antigravityLaunchOptions,
  antigravitySessionSettings,
  findAntigravityExecutable,
  verifyAntigravity,
} from "../../commands/antigravity";

suite("commands/Antigravity launch", () => {
  test("builds one-session model settings and rejects invalid model segments", () => {
    const settings = antigravitySessionSettings(
      "agent-gateway--claude-sonnet-5",
    );
    const parsed = JSON.parse(settings);
    assert.equal(parsed.modelProvider, "gemini");
    assert.equal(parsed.model, "agent-gateway--claude-sonnet-5");
    assert.deepEqual(
      parsed.customModelsConfig.customModels["agent-gateway--claude-sonnet-5"],
      {
        modelName: "gemini-api://agent-gateway--claude-sonnet-5",
        label: "agent-gateway--claude-sonnet-5",
      },
    );
    assert.ok(!settings.includes(PLACEHOLDER_API_KEY));
    assert.throws(() => antigravitySessionSettings("bad/model"));
  });

  test("passes key in terminal environment, never settings or args", () => {
    const launch = antigravityLaunchOptions(
      "C:\\agy.exe",
      "http://127.0.0.1:24444",
      "sensitive-key",
      "agent-gateway--claude-sonnet-5",
      { PATH: "C:\\bin", GEMINI_MODEL: "unrelated", AGY_ADC_AUTH: "1" },
      "C:\\Users\\me",
    );
    assert.equal(launch.env.GEMINI_API_KEY, "sensitive-key");
    assert.equal(launch.env.GOOGLE_GEMINI_BASE_URL, "http://127.0.0.1:24444");
    assert.equal(launch.env.GEMINI_MODEL, undefined);
    assert.equal(launch.env.AGY_ADC_AUTH, undefined);
    assert.deepEqual(launch.terminal.shellArgs, launch.args);
    assert.ok(!launch.args.join(" ").includes("sensitive-key"));
    assert.ok(!launch.settings.includes("sensitive-key"));
    assert.equal(launch.terminal.shellPath, "C:\\agy.exe");
    assert.equal(launch.terminal.cwd, "C:\\Users\\me");
    assert.equal(launch.terminal.env?.GEMINI_API_KEY, "sensitive-key");
  });

  test("finds the Antigravity installer path and executable on PATH", () => {
    assert.equal(
      findAntigravityExecutable(
        "C:\\Users\\me",
        "win32",
        { LOCALAPPDATA: "C:\\Users\\me\\AppData\\Local" },
        (file) => file === "C:\\Users\\me\\AppData\\Local\\agy\\bin\\agy.exe",
      ),
      "C:\\Users\\me\\AppData\\Local\\agy\\bin\\agy.exe",
    );
    assert.equal(
      findAntigravityExecutable(
        "/home/me",
        "linux",
        { PATH: "/opt/agy/bin" },
        (file) => file === "/opt/agy/bin/agy",
      ),
      "/opt/agy/bin/agy",
    );
  });

  test("requires the exact success marker and suppresses CLI output", async () => {
    const launch = antigravityLaunchOptions(
      "agy",
      "http://127.0.0.1:24444",
      "key",
      "agent-gateway--claude-sonnet-5",
    );
    let args: string[] = [];
    assert.equal(
      await verifyAntigravity(launch, async (_exe, passed) => {
        args = passed;
        return "before AGENT_GATEWAY_ANTIGRAVITY_OK_41B7 after";
      }),
      true,
    );
    assert.ok(args.includes("--print"));
    assert.ok(!args.join(" ").includes("key"));
    assert.equal(
      await verifyAntigravity(
        launch,
        async () => "provider response without marker",
      ),
      false,
    );
    assert.equal(
      await verifyAntigravity(launch, async () => {
        throw new Error("sensitive prompt/provider details");
      }),
      false,
    );
  });

  test("cancelling the user key prompt does not probe or launch", async () => {
    const original = {
      showQuickPick: vscode.window.showQuickPick,
      showWarningMessage: vscode.window.showWarningMessage,
      showInputBox: vscode.window.showInputBox,
      createTerminal: vscode.window.createTerminal,
      withProgress: vscode.window.withProgress,
    };
    let probes = 0;
    let terminals = 0;
    try {
      Object.assign(vscode.window, {
        showQuickPick: async (items: { model: unknown }[]) => items[0],
        showWarningMessage: async () => "Verify and launch",
        showInputBox: async () => undefined,
        createTerminal: () => {
          terminals++;
          throw new Error("terminal should not open on cancel");
        },
        withProgress: async (_options: unknown, task: () => Promise<void>) => {
          probes++;
          await task();
        },
      });
      const { launchAntigravity } = await import("../../commands/antigravity");
      await launchAntigravity(
        {
          secrets: { get: async () => undefined },
        } as unknown as vscode.ExtensionContext,
        {
          port: 24444,
          nativeModels: () => [
            {
              id: "gemini-3.8-flash",
              displayName: "Gemini Flash",
              family: "gemini",
              operations: ["gemini.generateContent"],
              supportsToolCalling: true,
              isAlias: false,
            },
          ],
        } as never,
      );
      assert.equal(probes, 0);
      assert.equal(terminals, 0);
    } finally {
      Object.assign(vscode.window, original);
    }
  });
});
