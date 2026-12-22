import * as assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";

import { clineAdapter } from "../../clients/cline";
import { CLIENT_DEFAULTS, sharedDefaultModel } from "../../clients/defaults";
import { ALL_CLIENT_ADAPTERS } from "../../clients/index";
import { openclawAdapter } from "../../clients/openclawHermes";
import type {
  ClientAdapter,
  ClientConfigInput,
  GatewayModel,
} from "../../clients/types";
import {
  clientConfigState,
  runClientConfiguration,
} from "../../commands/clients";
import { previewText } from "../../commands/previewDocuments";
import type { Gateway } from "../../gateway/gateway";

suite("shared client defaults", () => {
  const models: GatewayModel[] = ["z-model", "claude-model", "a-model"].map(
    (id) => ({
      id,
      displayName: id,
      contextWindow: 1000,
      inputModalities: ["text"],
      supportsToolCalling: true,
      reasoning: false,
    }),
  );
  const input: ClientConfigInput = {
    gatewayUrl: "http://127.0.0.1:24444",
    models,
    defaultModel: "claude-model",
    home: "/example",
    platform: "linux",
  };

  test("shared fallback does not depend on catalog order and honors saved selection", () => {
    assert.equal(sharedDefaultModel(models)?.id, "claude-model");
    assert.equal(sharedDefaultModel([...models].reverse())?.id, "claude-model");
    assert.equal(sharedDefaultModel(models, "z-model")?.id, "z-model");
  });

  test("invalid OpenClaw is not matching and reordered Cline settings are matching", () => {
    const openclawFile = openclawAdapter.configPaths(
      input.home,
      input.platform,
    )[0];
    assert.equal(
      clientConfigState(openclawAdapter, input, { [openclawFile]: "{" }),
      "invalid configuration",
    );
    const plan = clineAdapter.plan(input, {});
    const file = JSON.parse(plan.changes[0].after!);
    file.providers["openai-compatible"].settings = Object.fromEntries(
      Object.entries(file.providers["openai-compatible"].settings).reverse(),
    );
    assert.equal(
      clientConfigState(clineAdapter, input, {
        [plan.changes[0].path]: JSON.stringify(file),
      }),
      "up to date",
    );
  });

  test("Antigravity launch button bypasses the persistent configure flow", async () => {
    const adapters = ALL_CLIENT_ADAPTERS as ClientAdapter[];
    const originalAdapters = [...adapters];
    const createQuickPick = vscode.window.createQuickPick;
    const quickPick = vscode.window.showQuickPick;
    const warning = vscode.window.showWarningMessage;
    const inputBox = vscode.window.showInputBox;
    const writes: unknown[] = [];
    let launches = 0;
    let showModelPicker = false;
    const accept = new vscode.EventEmitter<void>();
    const hide = new vscode.EventEmitter<void>();
    const button = new vscode.EventEmitter<unknown>();
    adapters.splice(0, adapters.length, {
      id: "antigravity",
      label: "Antigravity CLI",
      discovery: "session",
      detectPaths: () => [],
      configPaths: () => [],
      plan: () => ({ changes: [], summary: [] }),
      unplan: () => ({ changes: [], summary: [] }),
    });
    Object.assign(vscode.window, {
      createQuickPick: () => ({
        items: [] as (vscode.QuickPickItem & {
          adapter: ClientAdapter;
          picked: boolean;
        })[],
        selectedItems: [] as (vscode.QuickPickItem & {
          adapter: ClientAdapter;
          picked: boolean;
        })[],
        onDidAccept: accept.event,
        onDidHide: hide.event,
        onDidTriggerItemButton: button.event,
        show() {
          const item = this.items[0];
          assert.ok(
            item.buttons?.some(
              (b) => b.tooltip === "Configure and launch (session)",
            ),
          );
          assert.equal(item.picked, false);
          button.fire({ item, button: item.buttons![0] });
        },
        hide() {
          hide.fire();
        },
        dispose() {},
      }),
      showQuickPick: async () => {
        showModelPicker = true;
        return undefined;
      },
      showWarningMessage: async () => undefined,
      showInputBox: async () => "secret",
    });
    try {
      await runClientConfiguration(
        {
          secrets: { get: async () => undefined },
          globalState: {
            get: () => undefined,
            update: async (...args: unknown[]) => writes.push(args),
          },
        } as unknown as vscode.ExtensionContext,
        {
          port: 24444,
          nativeModels: () =>
            models.map((model) => ({ ...model, supportedReasoningLevels: [] })),
        } as unknown as Gateway,
        "configure",
        async () => {
          launches++;
        },
      );
      await Promise.resolve();
      assert.equal(launches, 1);
      assert.equal(showModelPicker, false);
      assert.deepEqual(writes, []);
    } finally {
      adapters.splice(0, adapters.length, ...originalAdapters);
      Object.assign(vscode.window, {
        createQuickPick,
        showQuickPick: quickPick,
        showWarningMessage: warning,
        showInputBox: inputBox,
      });
      accept.dispose();
      hide.dispose();
      button.dispose();
    }
  });

  test("preview button opens redacted diffs without selecting a model or saving state", async () => {
    const adapters = ALL_CLIENT_ADAPTERS as ClientAdapter[];
    const originalAdapters = [...adapters];
    const createQuickPick = vscode.window.createQuickPick;
    const quickPick = vscode.window.showQuickPick;
    const open = vscode.workspace.openTextDocument;
    const execute = vscode.commands.executeCommand;
    const documents: string[] = [];
    const commands: string[] = [];
    const writes: unknown[] = [];
    const accept = new vscode.EventEmitter<void>();
    const hide = new vscode.EventEmitter<void>();
    const button = new vscode.EventEmitter<unknown>();
    adapters.splice(0, adapters.length, {
      id: "preview",
      label: "Preview client",
      discovery: "auto",
      detectPaths: () => [],
      configPaths: () => [],
      plan: () => ({
        changes: [
          {
            path: "preview.json",
            before: '{"api_key":"old-secret","model":"old"}',
            after: '{"api_key":"new-secret","model":"claude-model"}',
          },
        ],
        summary: [],
      }),
      unplan: () => ({ changes: [], summary: [] }),
    });
    Object.assign(vscode.window, {
      createQuickPick: () => ({
        items: [],
        selectedItems: [],
        onDidAccept: accept.event,
        onDidHide: hide.event,
        onDidTriggerItemButton: button.event,
        show() {
          button.fire({ item: this.items[0] });
        },
        hide() {
          hide.fire();
        },
        dispose() {},
      }),
      showQuickPick: async () => {
        throw new Error("Preview must not open model picker");
      },
    });
    const schemes: string[] = [];
    Object.assign(vscode.commands, {
      executeCommand: async (id: string, ...args: unknown[]) => {
        commands.push(id);
        for (const uri of args.slice(0, 2) as vscode.Uri[]) {
          schemes.push(uri.scheme);
          documents.push(previewText(uri) ?? "");
        }
        hide.fire();
      },
    });
    try {
      await runClientConfiguration(
        {
          secrets: { get: async () => undefined },
          globalState: {
            get: () => "claude-model",
            update: async (...args: unknown[]) => {
              writes.push(args);
            },
          },
        } as unknown as vscode.ExtensionContext,
        {
          port: 24444,
          nativeModels: () =>
            models.map((model) => ({ ...model, supportedReasoningLevels: [] })),
        } as unknown as Gateway,
        "configure",
      );
      assert.deepEqual(commands, ["vscode.diff"]);
      assert.equal(documents.length, 2);
      assert.ok(schemes.every((scheme) => scheme !== "untitled"));
      assert.ok(
        documents.every(
          (text) => text.includes("<redacted>") && !text.includes("secret"),
        ),
      );
      assert.deepEqual(writes, []);
    } finally {
      adapters.splice(0, adapters.length, ...originalAdapters);
      Object.assign(vscode.window, {
        createQuickPick,
        showQuickPick: quickPick,
      });
      Object.assign(vscode.workspace, { openTextDocument: open });
      Object.assign(vscode.commands, { executeCommand: execute });
      accept.dispose();
      hide.dispose();
      button.dispose();
    }
  });

  for (const outcome of ["cancel", "failure", "success"] as const) {
    test(`shared choice is saved only after successful configuration: ${outcome}`, async () => {
      const adapters = ALL_CLIENT_ADAPTERS as ClientAdapter[];
      const originalAdapters = [...adapters];
      const quickPick = vscode.window.showQuickPick;
      const createQuickPick = vscode.window.createQuickPick;
      const info = vscode.window.showInformationMessage;
      const error = vscode.window.showErrorMessage;
      const open = vscode.workspace.openTextDocument;
      const execute = vscode.commands.executeCommand;
      const writes: unknown[][] = [];
      let picker = 0;
      const adapter: ClientAdapter = {
        id: "test",
        label: "test",
        discovery: "auto",
        detectPaths: () => [],
        configPaths: () => [],
        plan: () => ({
          changes:
            outcome === "success"
              ? []
              : [
                  {
                    path: "nonexistent-defaults-test-file",
                    before: "old",
                    after: "new",
                  },
                ],
          summary: [],
        }),
        unplan: () => ({ changes: [], summary: [] }),
      };
      adapters.splice(0, adapters.length, adapter);
      Object.assign(vscode.window, {
        createQuickPick: () => {
          const accept = new vscode.EventEmitter<void>();
          const hide = new vscode.EventEmitter<void>();
          const button = new vscode.EventEmitter<unknown>();
          return {
            items: [],
            selectedItems: [],
            onDidAccept: accept.event,
            onDidHide: hide.event,
            onDidTriggerItemButton: button.event,
            show() {
              this.selectedItems = [this.items[0]];
              accept.fire();
            },
            hide() {
              hide.fire();
            },
            dispose() {
              accept.dispose();
              hide.dispose();
              button.dispose();
            },
          };
        },
        showQuickPick: async () => {
          picker++;
          return { label: "z-model" };
        },
        showInformationMessage: async (
          _message: string,
          options: unknown,
          apply: string,
        ) => (options && outcome !== "cancel" ? apply : undefined),
        showErrorMessage: async () => undefined,
      });
      Object.assign(vscode.workspace, {
        openTextDocument: async () => ({
          uri: vscode.Uri.parse("untitled:defaults-test"),
        }),
      });
      Object.assign(vscode.commands, { executeCommand: async () => undefined });
      const context = {
        secrets: { get: async () => undefined },
        globalState: {
          get: () => "claude-model",
          update: async (...args: unknown[]) => {
            writes.push(args);
          },
        },
      } as unknown as vscode.ExtensionContext;
      const gateway = {
        port: 24444,
        nativeModels: () =>
          models.map((model) => ({ ...model, supportedReasoningLevels: [] })),
      } as unknown as Gateway;
      try {
        await runClientConfiguration(context, gateway, "configure");
        assert.deepEqual(
          writes,
          outcome === "success"
            ? [[CLIENT_DEFAULTS.modelStateKey, "z-model"]]
            : [],
        );
      } finally {
        adapters.splice(0, adapters.length, ...originalAdapters);
        Object.assign(vscode.window, {
          showQuickPick: quickPick,
          createQuickPick,
          showInformationMessage: info,
          showErrorMessage: error,
        });
        Object.assign(vscode.workspace, { openTextDocument: open });
        Object.assign(vscode.commands, { executeCommand: execute });
      }
    });
  }

  for (const scenario of [
    {
      name: "configure with changes",
      mode: "configure" as const,
      withChanges: true,
    },
    {
      name: "configure with zero changes",
      mode: "configure" as const,
      withChanges: false,
    },
    {
      name: "unconfigure",
      mode: "unconfigure" as const,
      withChanges: true,
    },
  ]) {
    test(`runClientConfiguration skips post-apply markdown preview for ${scenario.name}`, async () => {
      const adapters = ALL_CLIENT_ADAPTERS as ClientAdapter[];
      const originalAdapters = [...adapters];
      const quickPick = vscode.window.showQuickPick;
      const createQuickPick = vscode.window.createQuickPick;
      const info = vscode.window.showInformationMessage;
      const warning = vscode.window.showWarningMessage;
      const error = vscode.window.showErrorMessage;
      const execute = vscode.commands.executeCommand;
      const executed: { id: string; args: unknown[] }[] = [];
      const infoMessages: string[] = [];
      const warningMessages: string[] = [];
      const writes: unknown[][] = [];
      const tmpDir = await fs.mkdtemp(
        path.join(os.tmpdir(), "agent-gateway-no-md-"),
      );
      const targetPath = path.join(tmpDir, "config.json");
      await fs.writeFile(targetPath, "{\"model\":\"old\"}", "utf8");
      const adapter: ClientAdapter = {
        id: "test-no-md",
        label: "Test Client",
        discovery: "auto",
        detectPaths: () => [],
        configPaths: () => [targetPath],
        plan: () => ({
          changes: scenario.withChanges
            ? [
                {
                  path: targetPath,
                  before: "{\"model\":\"old\"}",
                  after: "{\"model\":\"z-model\"}",
                },
              ]
            : [],
          summary: ["Updated model"],
          afterApply: "Restart client",
        }),
        unplan: () => ({
          changes: [
            {
              path: targetPath,
              before: "{\"model\":\"old\"}",
              after: "{}",
            },
          ],
          summary: ["Removed gateway"],
        }),
      };
      adapters.splice(0, adapters.length, adapter);
      Object.assign(vscode.window, {
        createQuickPick: () => {
          const accept = new vscode.EventEmitter<void>();
          const hide = new vscode.EventEmitter<void>();
          const button = new vscode.EventEmitter<unknown>();
          return {
            items: [],
            selectedItems: [],
            onDidAccept: accept.event,
            onDidHide: hide.event,
            onDidTriggerItemButton: button.event,
            show() {
              this.selectedItems = [this.items[0]];
              accept.fire();
            },
            hide() {
              hide.fire();
            },
            dispose() {
              accept.dispose();
              hide.dispose();
              button.dispose();
            },
          };
        },
        showQuickPick: async () => ({ label: "z-model" }),
        showInformationMessage: async (
          message: string,
          options?: unknown,
          apply?: string,
        ) => {
          if (options && apply) {
            return apply;
          }
          infoMessages.push(message);
          return undefined;
        },
        showWarningMessage: async (message: string) => {
          warningMessages.push(message);
          return undefined;
        },
        showErrorMessage: async () => undefined,
      });
      Object.assign(vscode.commands, {
        executeCommand: async (id: string, ...args: unknown[]) => {
          executed.push({ id, args });
          return undefined;
        },
      });
      const context = {
        secrets: { get: async () => undefined },
        globalState: {
          get: () => "claude-model",
          update: async (...args: unknown[]) => {
            writes.push(args);
          },
        },
      } as unknown as vscode.ExtensionContext;
      const gateway = {
        port: 24444,
        nativeModels: () =>
          models.map((model) => ({ ...model, supportedReasoningLevels: [] })),
      } as unknown as Gateway;
      try {
        await runClientConfiguration(context, gateway, scenario.mode);
        assert.equal(
          executed.some((c) => c.id === "markdown.showPreview"),
          false,
        );
        assert.equal(
          executed.some((c) =>
            c.args.some(
              (arg) =>
                arg instanceof vscode.Uri &&
                arg.path.toLowerCase().endsWith(".md"),
            ),
          ),
          false,
        );
        assert.equal(warningMessages.length, 0);
        assert.equal(infoMessages.length, 1);
        assert.match(
          infoMessages[0],
          scenario.withChanges ? /1 file\(s\) updated/ : /0 file\(s\) updated/,
        );
        assert.deepEqual(
          writes,
          scenario.mode === "configure"
            ? [[CLIENT_DEFAULTS.modelStateKey, "z-model"]]
            : [],
        );
      } finally {
        adapters.splice(0, adapters.length, ...originalAdapters);
        Object.assign(vscode.window, {
          showQuickPick: quickPick,
          createQuickPick,
          showInformationMessage: info,
          showWarningMessage: warning,
          showErrorMessage: error,
        });
        Object.assign(vscode.commands, { executeCommand: execute });
        await fs.rm(tmpDir, { recursive: true, force: true });
      }
    });
  }

  test("runClientConfiguration warns when all selected adapters fail without opening markdown preview", async () => {
    const adapters = ALL_CLIENT_ADAPTERS as ClientAdapter[];
    const originalAdapters = [...adapters];
    const quickPick = vscode.window.showQuickPick;
    const createQuickPick = vscode.window.createQuickPick;
    const info = vscode.window.showInformationMessage;
    const warning = vscode.window.showWarningMessage;
    const execute = vscode.commands.executeCommand;
    const executed: string[] = [];
    const infoMessages: string[] = [];
    const warningMessages: string[] = [];
    adapters.splice(0, adapters.length, {
      id: "blocked-client",
      label: "Blocked Client",
      discovery: "auto",
      detectPaths: () => [],
      configPaths: () => [],
      plan: () => ({
        changes: [],
        summary: [],
        blocked: "Invalid JSON in config",
      }),
      unplan: () => ({ changes: [], summary: [] }),
    });
    Object.assign(vscode.window, {
      createQuickPick: () => {
        const accept = new vscode.EventEmitter<void>();
        const hide = new vscode.EventEmitter<void>();
        const button = new vscode.EventEmitter<unknown>();
        return {
          items: [],
          selectedItems: [],
          onDidAccept: accept.event,
          onDidHide: hide.event,
          onDidTriggerItemButton: button.event,
          show() {
            this.selectedItems = [this.items[0]];
            accept.fire();
          },
          hide() {
            hide.fire();
          },
          dispose() {
            accept.dispose();
            hide.dispose();
            button.dispose();
          },
        };
      },
      showQuickPick: async () => ({ label: "z-model" }),
      showInformationMessage: async (message: string) => {
        infoMessages.push(message);
        return undefined;
      },
      showWarningMessage: async (message: string) => {
        warningMessages.push(message);
        return undefined;
      },
    });
    Object.assign(vscode.commands, {
      executeCommand: async (id: string) => {
        executed.push(id);
        return undefined;
      },
    });
    const context = {
      secrets: { get: async () => undefined },
      globalState: {
        get: () => "claude-model",
        update: async () => undefined,
      },
    } as unknown as vscode.ExtensionContext;
    const gateway = {
      port: 24444,
      nativeModels: () =>
        models.map((model) => ({ ...model, supportedReasoningLevels: [] })),
    } as unknown as Gateway;
    try {
      await runClientConfiguration(context, gateway, "configure");
      assert.deepEqual(executed, []);
      assert.deepEqual(infoMessages, []);
      assert.equal(warningMessages.length, 1);
      assert.match(
        warningMessages[0],
        /Blocked Client: Invalid JSON in config/,
      );
    } finally {
      adapters.splice(0, adapters.length, ...originalAdapters);
      Object.assign(vscode.window, {
        showQuickPick: quickPick,
        createQuickPick,
        showInformationMessage: info,
        showWarningMessage: warning,
      });
      Object.assign(vscode.commands, { executeCommand: execute });
    }
  });
});
