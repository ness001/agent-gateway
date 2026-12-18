import * as assert from "node:assert";
import * as fs from "node:fs";
import * as path from "node:path";
import * as vscode from "vscode";

import { piAdapter } from "../../clients/ompPi";
import type { ClientConfigInput } from "../../clients/types";
import {
  clientActions,
  clientConfigState,
  clientItemDescription,
  pickedByDefault,
} from "../../commands/clients";
import { fallbackModelItems } from "../../commands/fallback";
import { listeningOn, validatePort } from "../../commands/port";
import {
  remoteListItems,
  remoteStateText,
  removeRemoteUpstream,
  sanitizeRemoteUrlForLog,
} from "../../commands/remotes";
import { devTunnelLoginOptions, shareActionItems } from "../../commands/share";
import { statusItems } from "../../commands/status";
import { webSearchEngineItems } from "../../commands/webSearch";
import type { HealthSnapshot } from "../../gateway/health";
import { WEB_SEARCH_ENGINES } from "../../protocol/hosted/catalog";
import {
  DEFAULT_CONFIG,
  configWriteTarget,
  readConfigAtTarget,
  readValidPort,
} from "../../utils/config";

const ROOT = path.resolve(__dirname, "../../..");
const CMD = "agentGateway.";

function health(over: Partial<HealthSnapshot> = {}): HealthSnapshot {
  return {
    status: "Ready",
    bridgeVersion: "1",
    buildTime: "unbundled",
    listener: { active: true, address: "http://127.0.0.1:4141" },
    vscodeVersion: "1",
    copilot: { installed: true, active: true },
    modelCount: 3,
    lastDiscoveryTime: null,
    lastStartupError: null,
    remotes: [],
    fallbackModel: "gpt-6-astra",
    fallbackModelSource: "setting",
    errors: { counts: {}, recent: [] },
    ...over,
  };
}

suite("commands/devTunnelLogin", () => {
  test("launches a configured path with spaces and shell metacharacters as the executable", () => {
    assert.deepStrictEqual(
      devTunnelLoginOptions("C:\\Program Files\\Dev & Tunnel\\devtunnel.exe"),
      {
        name: "devtunnel login",
        shellPath: "C:\\Program Files\\Dev & Tunnel\\devtunnel.exe",
        shellArgs: ["user", "login"],
      },
    );
  });
});

suite("commands/palette", () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(ROOT, "package.json"), "utf8"),
  ) as {
    contributes: {
      commands: { command: string; title: string }[];
      menus: { commandPalette: { command: string; when: string }[] };
    };
  };
  const hidden = new Set(
    pkg.contributes.menus.commandPalette
      .filter((m) => m.when === "false")
      .map((m) => m.command),
  );
  const hiddenIds = [
    "setApiKey",
    "setRemoteApiKey",
    "openErrorLog",
    "openClaudeDesktopDocs",
    "reportIssue",
    "addRemoteUpstream",
    "removeRemoteUpstream",
    "unconfigureClients",
    "setWebSearchApiKey",
  ].map((c) => CMD + c);

  test("visible palette commands retain existing actions and include the sidebar", () => {
    const visible = pkg.contributes.commands
      .filter((c) => !hidden.has(c.command))
      .map((c) => `${c.command}=${c.title}`)
      .sort();
    assert.deepStrictEqual(
      visible,
      [
        "openSidebar=Open Sidebar",
        "agentSetup=Agent Setup",
        "connections=Connections",
        "diagnostics=Diagnostics",
        "showStatus=Status",
        "restart=Restart Gateway",
      ]
        .map((c) => CMD + c)
        .sort(),
    );
  });

  test("hidden ids stay contributed, hidden and registered", () => {
    const source = fs
      .readdirSync(path.join(ROOT, "src"), { recursive: true })
      .map(String)
      .filter((f) => f.endsWith(".ts") && !f.includes("test"))
      .map((f) => fs.readFileSync(path.join(ROOT, "src", f), "utf8"))
      .join("\n");
    const registered = new Set(
      [
        ...source.matchAll(
          /registerCommand\(\s*(?:`\$\{CMD\}\.(\w+)`|"agentGateway\.(\w+)")/g,
        ),
      ].map((m) => CMD + (m[1] ?? m[2])),
    );
    const contributed = new Set(pkg.contributes.commands.map((c) => c.command));
    for (const id of hiddenIds) {
      assert.ok(contributed.has(id), `${id} contributed`);
      assert.ok(hidden.has(id), `${id} hidden`);
      assert.ok(registered.has(id), `${id} registered`);
    }
    for (const id of contributed) {
      if (id.startsWith(CMD)) {
        assert.ok(registered.has(id), `${id} registered`);
      }
    }
  });

  test("every command uses the Agent Gateway category", () => {
    for (const c of pkg.contributes.commands as {
      command: string;
      category?: string;
    }[]) {
      assert.strictEqual(c.category, "Agent Gateway", c.command);
    }
  });
});

suite("commands/status", () => {
  test("lists state, remotes, recent errors and every action", () => {
    const recent = Array.from({ length: 8 }, (_, i) => ({
      time: `t${i}`,
      requestId: `r${i}`,
      protocol: "anthropic",
      method: "POST",
      path: "/v1/messages",
      status: 502,
      kind: "upstream",
      model: "m",
      elapsedMs: 5,
    }));
    const items = statusItems(
      health({
        lastStartupError: "boom",
        remotes: [
          { name: "a", url: "u", status: "ready", modelCount: 2 },
          { name: "b", url: "u", status: "skipped", reason: "401" },
        ],
        errors: { counts: {}, recent },
      }),
    );
    const labels = items.map((i) => i.label);
    assert.deepStrictEqual(labels.slice(0, 8), [
      "Gateway: Ready",
      "Extension version: 1",
      "Copilot Chat: Active",
      "Listener: http://127.0.0.1:4141",
      "Available models: 3",
      "Last startup error: boom",
      "$(debug-restart) Restart gateway",
      "Agent Setup",
    ]);
    assert.ok(labels.includes("Remote a: ready, 2 models"));
    assert.ok(labels.includes("Remote b: skipped: 401"));
    assert.ok(
      labels.indexOf("Fallback model: gpt-6-astra") >
        labels.indexOf("Agent Setup"),
    );
    assert.ok(
      labels.indexOf("Remote a: ready, 2 models") >
        labels.indexOf("Connections"),
    );
    assert.ok(
      labels.findIndex((l) => l.startsWith("Dev tunnel sharing:")) >
        labels.indexOf("Connections"),
    );
    assert.ok(!labels.includes("502 upstream m"));
    assert.ok(!items.some((i) => i.description?.startsWith("request ")));
    assert.ok(!items.some((i) => i.url));
    assert.deepStrictEqual(
      items.filter((i) => i.separator).map((i) => i.label),
      ["Agent Setup", "Connections", "Diagnostics"],
    );
    assert.deepStrictEqual(
      items.filter((i) => i.action).map((i) => [i.action, i.label]),
      [
        ["models", "Available models: 3"],
        ["restart", "$(debug-restart) Restart gateway"],
        ["clients", "$(gear) Configure coding agents"],
        ["claudeDesktopDocs", "$(book) Set up Claude Desktop"],
        ["fallbackModel", "$(arrow-swap) Set fallback model"],
        ["webSearch", "$(search) Set web search engine"],
        ["remotes", "$(remote) Manage remote APIs"],
        ["share", "$(radio-tower) Share gateway via dev tunnel"],
        ["setApiKey", "$(key) Set gateway API key"],
        ["apiUrls", "$(link) API URLs"],
        ["changePort", "$(plug) Change port"],
        ["showLog", "$(output) Open output log"],
        ["openErrorLog", "$(file) Open error log"],
        ["logLevel", "$(settings-gear) Set log level"],
        ["reportIssue", "$(bug) File a bug"],
      ],
    );
  });

  test("shows current log level beside its action", () => {
    assert.strictEqual(
      statusItems(health(), "debug").find((i) => i.action === "logLevel")
        ?.description,
      "Current: debug",
    );
  });

  test("shows the fallback model and its source", () => {
    const line = statusItems(health()).find((i) =>
      i.label.startsWith("Fallback model:"),
    );
    assert.strictEqual(line?.label, "Fallback model: gpt-6-astra");
    assert.strictEqual(line?.description, "setting");
    assert.ok(
      statusItems(
        health({ fallbackModel: null, fallbackModelSource: null }),
      ).some((i) => i.label === "Fallback model: None"),
    );
  });

  test("fallback model picker items", () => {
    const models = [
      { id: "gpt-5", displayName: "GPT-5" },
      { id: "claude-x", displayName: "claude-x" },
      { id: "box--gpt-9", displayName: "r", remote: "box" },
      { id: "gateway-claude-gpt-5", displayName: "a", isAlias: true },
    ];
    const items = fallbackModelItems(models, {
      id: "gpt-5",
      source: "setting",
    });
    assert.deepStrictEqual(
      items.map((i) => [i.id, i.description, i.detail]),
      [
        ["", undefined, undefined],
        ["box--gpt-9", undefined, "r"],
        ["claude-x", undefined, undefined],
        ["gpt-5", "current (setting)", "GPT-5"],
      ],
    );
    const remote = fallbackModelItems(models, {
      id: "box--gpt-9",
      source: "setting",
    });
    assert.strictEqual(
      remote.find((i) => i.id === "box--gpt-9")?.description,
      "current (setting)",
    );
    const def = fallbackModelItems(models, { id: null, source: null });
    assert.strictEqual(def[0].description, "current");
    assert.strictEqual(def[0].label, "No fallback");
  });

  test("no error section in the status panel", () => {
    assert.ok(!statusItems(health()).some((i) => i.label === "Recent errors"));
  });
});

suite("commands/remotes", () => {
  test("add item first, then remotes with their state", () => {
    const items = remoteListItems(
      [
        { name: "a", url: "https://a" },
        { name: "c", url: "https://c" },
      ],
      [{ name: "a", url: "https://a", status: "ready", modelCount: 1 }],
    );
    assert.strictEqual(items[0].name, undefined);
    assert.match(items[0].label, /Add remote API/);
    assert.match(items[0].detail ?? "", /OpenAI-compatible API URL/);
    assert.deepStrictEqual(
      items.slice(1).map((i) => [i.name, i.description, i.detail]),
      [
        ["a", "ready, 1 model", "https://a"],
        ["c", "not loaded yet", "https://c"],
      ],
    );
    assert.strictEqual(remoteStateText(undefined), "not loaded yet");
  });

  test("sanitizes remote URLs before logging", () => {
    assert.strictEqual(
      sanitizeRemoteUrlForLog("https://user:secret@example.test:8443/v1/?token=abc#frag"),
      "https://example.test:8443/v1",
    );
    assert.strictEqual(
      sanitizeRemoteUrlForLog("http://127.0.0.1:4143/"),
      "http://127.0.0.1:4143",
    );
    assert.strictEqual(sanitizeRemoteUrlForLog("not a url"), "<invalid-url>");
  });

  test("preserves WorkspaceFolder remotes instead of overwriting with Global remotes", async () => {
    const origGetConfig = vscode.workspace.getConfiguration;
    const origInfo = vscode.window.showInformationMessage;
    const folderRemotes = [
      { name: "folder-a", url: "http://127.0.0.1:4143/v1" },
      { name: "folder-b", url: "http://127.0.0.1:4144/v1" },
    ];
    const globalRemotes = [{ name: "global-only", url: "http://127.0.0.1:4145/v1" }];
    const updates: unknown[][] = [];
    const deletedSecrets: string[] = [];
    const fakeConfig = {
      inspect: () => ({
        globalValue: globalRemotes,
        workspaceValue: [{ name: "ws-only", url: "http://127.0.0.1:4146/v1" }],
        workspaceFolderValue: folderRemotes,
      }),
      update: async (...args: unknown[]) => {
        updates.push(args);
      },
    } as unknown as vscode.WorkspaceConfiguration;

    assert.strictEqual(
      configWriteTarget(fakeConfig, "remoteUpstreams"),
      vscode.ConfigurationTarget.WorkspaceFolder,
    );
    assert.deepStrictEqual(
      readConfigAtTarget(
        fakeConfig,
        "remoteUpstreams",
        vscode.ConfigurationTarget.WorkspaceFolder,
      ),
      folderRemotes,
    );

    Object.assign(vscode.workspace, {
      getConfiguration: () => fakeConfig,
    });
    Object.assign(vscode.window, {
      showInformationMessage: async () => undefined,
    });
    const fakeContext = {
      secrets: {
        delete: async (key: string) => {
          deletedSecrets.push(key);
        },
      },
    } as unknown as vscode.ExtensionContext;

    try {
      await removeRemoteUpstream(fakeContext, "folder-a");
      assert.deepStrictEqual(updates, [
        [
          "remoteUpstreams",
          [{ name: "folder-b", url: "http://127.0.0.1:4144/v1" }],
          vscode.ConfigurationTarget.WorkspaceFolder,
        ],
      ]);
      assert.strictEqual(deletedSecrets.length, 1);
    } finally {
      Object.assign(vscode.workspace, { getConfiguration: origGetConfig });
      Object.assign(vscode.window, { showInformationMessage: origInfo });
    }
  });
});

suite("commands/share", () => {
  test("offers copy actions only with a URL and remove only with a key", () => {
    assert.deepStrictEqual(
      shareActionItems("https://x", true).map((i) => i.id),
      ["copyUrl", "copySetup", "stop", "setKey", "removeKey"],
    );
    assert.deepStrictEqual(
      shareActionItems(undefined, false).map((i) => i.id),
      ["stop", "setKey"],
    );
  });
});

suite("commands/webSearch", () => {
  test("marks the current engine and describes anonymous use", () => {
    const items = webSearchEngineItems("exa");
    assert.strictEqual(items.length, WEB_SEARCH_ENGINES.length + 1);
    assert.strictEqual(
      items.find((i) => i.id === "exa")?.description,
      "current",
    );
    for (const e of WEB_SEARCH_ENGINES) {
      const detail = items.find((i) => i.id === e.id)?.detail ?? "";
      assert.ok(
        detail.includes(
          e.supportsFetch === false
            ? "URL fetch is not supported"
            : e.fetchAnonymous
              ? "URL fetch works without a key"
              : "URL fetch requires an API key",
        ),
      );
      assert.ok(
        detail.includes(e.anonymous ? "search works" : "search requires"),
      );
    }
  });
});

suite("commands/clients", () => {
  const input: ClientConfigInput = {
    gatewayUrl: "http://127.0.0.1:4141",
    models: [
      {
        id: "gpt-5",
        displayName: "GPT-5",
        contextWindow: 1000,
        inputModalities: ["text"],
        supportsToolCalling: true,
        reasoning: false,
      },
    ],
    defaultModel: "gpt-5",
    home: "/home/u",
    platform: "linux",
  };

  test("detects not configured, up to date and outdated", () => {
    const files: Record<string, string | undefined> = {};
    for (const p of piAdapter.configPaths(input.home, input.platform)) {
      files[p] = undefined;
    }
    assert.strictEqual(
      clientConfigState(piAdapter, input, files),
      "not configured",
    );
    for (const c of piAdapter.plan(input, files).changes) {
      files[c.path] = c.after;
    }
    assert.strictEqual(
      clientConfigState(piAdapter, input, files),
      "up to date",
    );
    assert.strictEqual(
      clientConfigState(
        piAdapter,
        { ...input, gatewayUrl: "http://127.0.0.1:5000" },
        files,
      ),
      "configured",
    );
  });

  test("describes items; model-list update only for static clients", () => {
    assert.strictEqual(
      clientItemDescription(true, "auto", "up to date"),
      "installed · auto discovery · Configured — matches shared gateway defaults",
    );
    assert.strictEqual(
      clientItemDescription(false, "static", "configured"),
      "writes model list · Differs from shared gateway defaults: configuration files",
    );
    assert.deepStrictEqual(clientActions([piAdapter]), [
      "configure",
      "updateModels",
      "unconfigure",
    ]);
  });

  test("only agents already set up for the gateway are pre-ticked", () => {
    assert.strictEqual(pickedByDefault("configured"), true);
    assert.strictEqual(pickedByDefault("up to date"), true);
    assert.strictEqual(pickedByDefault("not configured"), false);
    assert.strictEqual(pickedByDefault(undefined), false);
  });
});

suite("commands/port", () => {
  test("validates the new port", () => {
    assert.strictEqual(validatePort("25000", 24444), undefined);
    assert.match(validatePort("abc", 24444) ?? "", /whole number/);
    assert.match(validatePort("80", 24444) ?? "", /1024/);
    assert.match(validatePort("70000", 24444) ?? "", /65535/);
    assert.match(validatePort("24444", 24444) ?? "", /current/);
    assert.match(validatePort("24445", 24444) ?? "", /development/);
    assert.strictEqual(readValidPort(25000), 25000);
    assert.strictEqual(readValidPort(80), DEFAULT_CONFIG.port);
    assert.strictEqual(readValidPort(24445), DEFAULT_CONFIG.port);
    assert.strictEqual(readValidPort(70000), DEFAULT_CONFIG.port);
    assert.strictEqual(readValidPort("25000"), DEFAULT_CONFIG.port);
  });

  test("waits for the gateway to listen on the new port", async () => {
    let port: number | undefined = 24444;
    const listeners: (() => void)[] = [];
    const gw = {
      get port() {
        return port;
      },
      onDidChangeStatus: (fn: () => void) => {
        listeners.push(fn);
        return { dispose: () => listeners.splice(listeners.indexOf(fn), 1) };
      },
    } as unknown as Parameters<typeof listeningOn>[0];
    const ready = listeningOn(gw, 25000, 1000);
    port = 25000;
    listeners.forEach((l) => l());
    assert.strictEqual(await ready, true);
    assert.strictEqual(listeners.length, 0);
    assert.strictEqual(await listeningOn(gw, 26000, 10), false);
  });
});
