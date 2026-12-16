import * as assert from "node:assert/strict";

import {
  STATUS_COMMANDS,
  STATUS_GROUPS,
  statusItems,
} from "../../commands/status";
import type { HealthSnapshot } from "../../gateway/health";
import { GatewayStatusProvider } from "../../views/status";
import { statusHtml } from "../../views/statusHtml";

suite("Gateway status sidebar", () => {
  test("refresh reads current health and counts native models without aliases", () => {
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
    const provider = new GatewayStatusProvider(
      () => health,
      () => models,
    );
    let refreshes = 0;
    const subscription = provider.onDidChangeTreeData(() => refreshes++);
    try {
      assert.equal(
        provider.getChildren().find((i) => i.id === "state")?.description,
        "Starting",
      );
      assert.equal(
        provider.getChildren().find((i) => i.id === "listener")?.description,
        "Inactive",
      );
      health.status = "Ready";
      health.listener = { active: true, address: "http://127.0.0.1:24444" };
      models = 3;
      provider.refresh();
      assert.equal(refreshes, 1);
      const rows = provider.getChildren();
      assert.equal(rows.find((i) => i.id === "state")?.description, "Ready");
      assert.equal(
        rows.find((i) => i.id === "listener")?.description,
        health.listener.address,
      );
      assert.equal(rows.find((i) => i.id === "models")?.description, "3");
      assert.equal(rows.at(-1)?.id, "restart");
      const sectionIds = ["agentSetup", "connections", "diagnostics"] as const;
      const sections = sectionIds.map(
        (section) =>
          new GatewayStatusProvider(
            () => health,
            () => models,
            section,
          ),
      );
      const childrenBySection = sections.map((section) =>
        section.getChildren(),
      );
      const children = childrenBySection.flat();
      sections.forEach((section) => section.dispose());
      assert.deepEqual(
        childrenBySection.map((items) => items.map((i) => i.id)),
        [
          ["clients", "claudeDesktop", "fallback", "search"],
          ["remotes", "sharing", "apiKey", "apiUrls", "changePort"],
          ["output", "errors", "logLevel", "reportIssue"],
        ],
      );
      assert.deepEqual(
        childrenBySection.map((items) => items.map((i) => i.command?.command)),
        STATUS_GROUPS.map((group) =>
          group.actions.map((action) => STATUS_COMMANDS[action]),
        ),
      );
      const allCommands = new Set(Object.values(STATUS_COMMANDS));
      assert.deepEqual(
        new Set(
          [...rows, ...children].flatMap((i) =>
            i.command ? [i.command.command] : [],
          ),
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
      assert.equal(rows.find((i) => i.id === "listener")?.command, undefined);
      assert.equal(
        rows.find((i) => i.id === "models")?.command?.command,
        STATUS_COMMANDS.models,
      );
      assert.equal(
        children.find((i) => i.id === "claudeDesktop")?.label,
        "Set up Claude Desktop",
      );
      assert.equal(
        children.find((i) => i.id === "claudeDesktop")?.command?.command,
        STATUS_COMMANDS.claudeDesktopDocs,
      );
      assert.equal(
        children.find((i) => i.id === "reportIssue")?.label,
        "File a bug",
      );
      assert.equal(
        children.find((i) => i.id === "reportIssue")?.command?.command,
        STATUS_COMMANDS.reportIssue,
      );
      assert.equal(
        children.find((i) => i.id === "remotes")?.label,
        "Remote APIs",
      );
      assert.equal(
        children.find((i) => i.id === "remotes")?.command?.command,
        STATUS_COMMANDS.remotes,
      );
      assert.equal(
        rows.find((i) => i.id === "launchAntigravity"),
        undefined,
      );
      assert.equal(
        children.find((i) => i.id === "fallback")?.command?.command,
        STATUS_COMMANDS.fallbackModel,
      );
      assert.equal(
        rows.find((i) => i.id === "restart")?.command?.command,
        "agentGateway.restart",
      );
    } finally {
      subscription.dispose();
      provider.dispose();
    }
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
    const providers = [
      "status",
      "agentSetup",
      "connections",
      "diagnostics",
    ].map(
      (section) =>
        new GatewayStatusProvider(
          () => fullHealth,
          () => 2,
          section,
        ),
    );
    try {
      const rowIds = providers.flatMap((p) =>
        p.getChildren().map((item) => item.id!),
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
      for (const id of ["claudeDesktop", "reportIssue"]) {
        const path = icons.get(id);
        assert.ok(path);
        const samePathKeys = [...icons.entries()]
          .filter(([, v]) => v === path)
          .map(([k]) => k);
        assert.deepEqual(samePathKeys, [id]);
      }
    } finally {
      providers.forEach((p) => p.dispose());
    }
  });
});
