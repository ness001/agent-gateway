import * as assert from "node:assert/strict";
import * as vscode from "vscode";

import {
  STATUS_COMMANDS,
  STATUS_GROUPS,
  showStatus,
  statusItems,
} from "../../commands/status";
import type { Gateway } from "../../gateway/gateway";
import type { HealthSnapshot } from "../../gateway/health";
import {
  registerStatusView,
  statusSidebarRows,
  statusSidebarSections,
} from "../../views/status";
import { statusHtml } from "../../views/statusHtml";

suite("Gateway status sidebar", () => {
  test("reads current health and counts native models without aliases", () => {
    const health = {
      status: "Starting",
      bridgeVersion: "0.1.8",
      listener: { active: false, address: null },
      copilot: { installed: true, active: false },
      remotes: [],
      fallbackModel: null,
      lastStartupError: null,
    } as unknown as HealthSnapshot;
    let models = 0;
    assert.equal(
      statusSidebarRows(health, models).find((i) => i.id === "state")?.value,
      "Starting",
    );
    assert.equal(
      statusSidebarRows(health, models).find((i) => i.id === "listener")?.value,
      "Inactive",
    );
    health.status = "Ready";
    health.listener = { active: true, address: "http://127.0.0.1:24444" };
    models = 3;
    const rows = statusSidebarRows(health, models);
    assert.equal(rows.find((i) => i.id === "state")?.value, "Ready");
    assert.equal(
      rows.find((i) => i.id === "listener")?.value,
      health.listener.address,
    );
    assert.equal(rows.find((i) => i.id === "models")?.value, "3");
    assert.equal(rows.at(-1)?.id, "restart");
    const sectionIds = ["agentSetup", "connections", "diagnostics"] as const;
    const childrenBySection = sectionIds.map((section) =>
      statusSidebarRows(health, models, section),
    );
    const children = childrenBySection.flat();
    assert.deepEqual(
      childrenBySection.map((items) => items.map((i) => i.id)),
      [
        ["clients", "claudeDesktop", "fallback", "search"],
        ["remotes", "sharing", "apiKey", "apiUrls", "changePort"],
        ["output", "errors", "logLevel", "reportIssue"],
      ],
    );
    assert.deepEqual(
      childrenBySection.map((items) => items.map((i) => i.action)),
      STATUS_GROUPS.map((group) =>
        group.actions.map((action) => STATUS_COMMANDS[action]),
      ),
    );
    const allCommands = new Set(Object.values(STATUS_COMMANDS));
    assert.deepEqual(
      new Set(
        [...rows, ...children].flatMap((i) => (i.action ? [i.action] : [])),
      ),
      allCommands,
    );
    assert.deepEqual(
      new Set(
        statusItems({
          ...health,
          vscodeVersion: "1.140.0",
          buildTime: "unbundled",
          modelCount: models,
          lastDiscoveryTime: null,
          fallbackModelSource: null,
          errors: { counts: {}, recent: [] },
        })
          .filter((i) => i.action)
          .map((i) => STATUS_COMMANDS[i.action!]),
      ),
      allCommands,
    );
    assert.equal(rows.find((i) => i.id === "listener")?.action, undefined);
    assert.equal(
      rows.find((i) => i.id === "models")?.action,
      STATUS_COMMANDS.models,
    );
    assert.equal(
      children.find((i) => i.id === "claudeDesktop")?.label,
      "Set up Claude Desktop",
    );
    assert.equal(
      children.find((i) => i.id === "claudeDesktop")?.action,
      STATUS_COMMANDS.claudeDesktopDocs,
    );
    assert.equal(
      children.find((i) => i.id === "reportIssue")?.label,
      "File a bug",
    );
    assert.equal(
      children.find((i) => i.id === "reportIssue")?.action,
      STATUS_COMMANDS.reportIssue,
    );
    assert.equal(
      children.find((i) => i.id === "remotes")?.label,
      "Remote APIs",
    );
    assert.equal(
      children.find((i) => i.id === "remotes")?.action,
      STATUS_COMMANDS.remotes,
    );
    assert.equal(rows.find((i) => i.id === "launchAntigravity"), undefined);
    assert.equal(
      children.find((i) => i.id === "fallback")?.action,
      STATUS_COMMANDS.fallbackModel,
    );
    assert.equal(
      rows.find((i) => i.id === "restart")?.action,
      "agentGateway.restart",
    );
  });

  test("statusHtml defines a distinct icon path for every sidebar row", () => {
    const html = statusHtml();
    const match = /const icons = \{([\s\S]*?)\};/.exec(html);
    assert.ok(match, "icons map present in statusHtml");
    const icons = new Map(
      [...match[1].matchAll(/(\w+):\s*'([^']+)'/g)].map(([, key, value]) => [
        key,
        value,
      ]),
    );
    const fullHealth = {
      status: "Running in another window",
      sharedStatus: "Ready",
      bridgeVersion: "0.23.1",
      listener: { active: true, address: "http://127.0.0.1:24444" },
      copilot: { installed: true, active: true },
      modelCount: 2,
      remotes: [],
      fallbackModel: null,
      lastStartupError: "Port busy",
    } as unknown as HealthSnapshot;
    const rowIds = statusSidebarSections(fullHealth, 2).flatMap((section) =>
      section.rows.map((item) => item.id),
    );
    for (const id of rowIds) {
      assert.ok(icons.has(id), `missing icon for sidebar row '${id}'`);
      if (id !== "state" && id !== "version") {
        assert.notEqual(
          icons.get(id),
          icons.get("state"),
          `row '${id}' must not reuse state fallback icon`,
        );
      }
    }
    for (const id of ["claudeDesktop", "reportIssue", "changePort"]) {
      const path = icons.get(id);
      assert.ok(path);
      const samePathKeys = [...icons.entries()]
        .filter(([, v]) => v === path)
        .map(([k]) => k);
      assert.deepEqual(samePathKeys, [id]);
    }
  });

  test("registerStatusView disposes per-view listeners on dispose and re-resolution", () => {
    const origRegisterProvider = vscode.window.registerWebviewViewProvider;
    const origRegisterCommand = vscode.commands.registerCommand;
    let provider: vscode.WebviewViewProvider | undefined;
    Object.assign(vscode.window, {
      registerWebviewViewProvider: (
        _id: string,
        p: vscode.WebviewViewProvider,
      ) => {
        provider = p;
        return { dispose() {} };
      },
    });
    Object.assign(vscode.commands, {
      registerCommand: () => ({ dispose() {} }),
    });
    const subscriptions: vscode.Disposable[] = [];
    const gw = {
      health: () =>
        ({
          status: "Ready",
          bridgeVersion: "0.24.0",
          listener: { active: true, address: "http://127.0.0.1:24444" },
          copilot: { installed: true, active: true },
          modelCount: 2,
          remotes: [],
          fallbackModel: null,
          lastStartupError: null,
        }) as unknown as HealthSnapshot,
      nativeModels: () => [{}, {}],
      onDidChangeStatus: () => ({ dispose() {} }),
    } as unknown as Gateway;

    const makeView = () => {
      let disposedCount = 0;
      let disposeCallback: (() => void) | undefined;
      const track = () => ({
        dispose() {
          disposedCount += 1;
        },
      });
      const view = {
        visible: false,
        webview: {
          options: {},
          html: "",
          postMessage: async () => true,
          onDidReceiveMessage: () => track(),
        },
        onDidChangeVisibility: () => track(),
        onDidDispose: (cb: () => void) => {
          disposeCallback = cb;
          return track();
        },
      } as unknown as vscode.WebviewView;
      return {
        view,
        get disposedCount() {
          return disposedCount;
        },
        triggerDispose() {
          disposeCallback?.();
        },
      };
    };

    try {
      registerStatusView(
        { subscriptions } as unknown as vscode.ExtensionContext,
        gw,
      );
      assert.ok(provider, "provider registered");
      const baseSubscriptions = subscriptions.length;

      const first = makeView();
      provider.resolveWebviewView(
        first.view,
        {} as vscode.WebviewViewResolveContext,
        {} as vscode.CancellationToken,
      );
      assert.equal(subscriptions.length, baseSubscriptions);
      first.triggerDispose();
      assert.equal(first.disposedCount, 3);

      const second = makeView();
      provider.resolveWebviewView(
        second.view,
        {} as vscode.WebviewViewResolveContext,
        {} as vscode.CancellationToken,
      );
      assert.equal(subscriptions.length, baseSubscriptions);
      second.triggerDispose();
      assert.equal(second.disposedCount, 3);
    } finally {
      for (const s of subscriptions) {
        s.dispose();
      }
      Object.assign(vscode.window, {
        registerWebviewViewProvider: origRegisterProvider,
      });
      Object.assign(vscode.commands, {
        registerCommand: origRegisterCommand,
      });
    }
  });

  test("showStatus uses shared gateway modelCount in multi-window mode", async () => {
    const origShowQuickPick = vscode.window.showQuickPick;
    let captured: readonly vscode.QuickPickItem[] = [];
    Object.assign(vscode.window, {
      showQuickPick: async (items: readonly vscode.QuickPickItem[]) => {
        captured = items;
        return undefined;
      },
    });
    const gw = {
      health: () =>
        ({
          status: "Running in another window",
          sharedStatus: "Ready",
          bridgeVersion: "0.24.0",
          buildTime: "unbundled",
          vscodeVersion: "1.140.0",
          listener: { active: true, address: "http://127.0.0.1:24444" },
          copilot: { installed: true, active: true },
          modelCount: 11,
          lastDiscoveryTime: null,
          lastStartupError: null,
          remotes: [],
          fallbackModel: null,
          fallbackModelSource: null,
          errors: { counts: {}, recent: [] },
        }) as unknown as HealthSnapshot,
      nativeModels: () => [{ id: "local-only" }],
    } as unknown as Gateway;
    try {
      await showStatus(gw);
      assert.ok(
        captured.some((i) => i.label === "Available models: 11"),
        `expected shared model count 11, got: ${captured.map((i) => i.label).join(", ")}`,
      );
    } finally {
      Object.assign(vscode.window, { showQuickPick: origShowQuickPick });
    }
  });
});
