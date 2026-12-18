import * as vscode from "vscode";

import { devTunnelSharingState, devTunnelSharingText } from "../commands/share";
import { STATUS_COMMANDS, type StatusAction } from "../commands/status";
import type { Gateway } from "../gateway/gateway";
import type { HealthSnapshot } from "../gateway/health";
import { WEB_SEARCH_ENGINES } from "../protocol/hosted/catalog";
import { readConfiguration } from "../utils/config";
import { type SidebarRow, type SidebarSection, statusHtml } from "./statusHtml";

export const STATUS_VIEW_ID = "agentGateway.status";

export type StatusSectionId =
  | "status"
  | "agentSetup"
  | "connections"
  | "diagnostics";

const STATUS_SECTIONS: readonly [StatusSectionId, string][] = [
  ["status", "Status"],
  ["agentSetup", "Agent Setup"],
  ["connections", "Connections"],
  ["diagnostics", "Diagnostics"],
];

export function statusSidebarRows(
  h: HealthSnapshot,
  modelCount: number,
  section: StatusSectionId = "status",
): SidebarRow[] {
  const config = readConfiguration();
  const sharing = devTunnelSharingState();
  const row = (
    id: string,
    label: string,
    value: string,
    action?: StatusAction,
  ): SidebarRow => ({
    id,
    label,
    value,
    action: action ? STATUS_COMMANDS[action] : undefined,
  });
  const rows: SidebarRow[] = [
    row("state", "Gateway", h.status),
    ...(h.sharedStatus ? [row("owner", "Active gateway", h.sharedStatus)] : []),
    row("listener", "Listener", h.listener.address ?? "Inactive"),
    row(
      "apiUrls",
      "API URLs",
      h.listener.active ? "Select to copy" : "Inactive",
      "apiUrls",
    ),
    row(
      "models",
      "Available models",
      String(h.sharedStatus ? h.modelCount : modelCount),
      "models",
    ),
    row(
      "remotes",
      "Remote APIs",
      `${h.remotes.filter((r) => r.status === "ready").length}/${h.remotes.length} ready`,
      "remotes",
    ),
    row(
      "fallback",
      "Fallback model",
      h.fallbackModel ?? "None",
      "fallbackModel",
    ),
    row(
      "sharing",
      "Dev tunnel sharing",
      devTunnelSharingText(sharing),
      "share",
    ),
    row(
      "search",
      "Web search engine",
      WEB_SEARCH_ENGINES.find((e) => e.id === config.webSearch.provider)
        ?.label ?? "Off",
      "webSearch",
    ),
    row("logLevel", "Log level", config.logLevel, "logLevel"),
    row("apiKey", "Set gateway API key", "", "setApiKey"),
    row("clients", "Configure coding agents", "", "clients"),
    row(
      "claudeDesktop",
      "Set up Claude Desktop",
      "",
      "claudeDesktopDocs",
    ),
    ...(h.lastStartupError
      ? [row("error", "Startup error", h.lastStartupError)]
      : []),
    row("output", "Open output log", "", "showLog"),
    row("errors", "Open error log", "", "openErrorLog"),
    row("reportIssue", "File a bug", "", "reportIssue"),
    row("restart", "Restart gateway", "", "restart"),
    row(
      "copilot",
      "Copilot Chat",
      h.copilot.installed
        ? h.copilot.active
          ? "Active"
          : "Installed, inactive"
        : "Not installed",
    ),
    row("version", "Extension version", h.bridgeVersion),
    row("changePort", "Change port", "", "changePort"),
  ];
  const byId = new Map(rows.map((item) => [item.id, item]));
  const groupRows: Record<Exclude<StatusSectionId, "status">, string[]> = {
    agentSetup: ["clients", "claudeDesktop", "fallback", "search"],
    connections: ["remotes", "sharing", "apiKey", "apiUrls", "changePort"],
    diagnostics: ["output", "errors", "logLevel", "reportIssue"],
  };
  if (section !== "status") {
    return groupRows[section].map((id) => byId.get(id)!);
  }
  return [
    "state",
    "owner",
    "version",
    "copilot",
    "listener",
    "models",
    "error",
    "restart",
  ]
    .map((id) => byId.get(id))
    .filter((item): item is SidebarRow => !!item);
}

export function statusSidebarSections(
  h: HealthSnapshot,
  modelCount: number,
): SidebarSection[] {
  return STATUS_SECTIONS.map(([id, label]) => ({
    id,
    label,
    rows: statusSidebarRows(h, modelCount, id),
  }));
}

export function registerStatusView(
  context: vscode.ExtensionContext,
  gw: Gateway,
): void {
  let currentView: vscode.WebviewView | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  const refresh = () => {
    if (!currentView?.visible) {
      return;
    }
    const data = statusSidebarSections(gw.health(), gw.nativeModels().length);
    void currentView.webview.postMessage({ type: "sections", sections: data });
  };
  const visibility = () => {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
    }
    if (currentView?.visible) {
      refresh();
      timer = setInterval(refresh, 2000);
    }
  };
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(STATUS_VIEW_ID, {
      resolveWebviewView(view) {
        currentView = view;
        view.webview.options = { enableScripts: true, localResourceRoots: [] };
        view.webview.html = statusHtml();
        const viewDisposables: vscode.Disposable[] = [];
        viewDisposables.push(
          view.webview.onDidReceiveMessage((message: unknown) => {
            if (!message || typeof message !== "object") {
              return;
            }
            const data = message as { type?: unknown; action?: unknown };
            if (data.type === "ready") {
              refresh();
            }
            if (
              data.type === "action" &&
              typeof data.action === "string" &&
              Object.values(STATUS_COMMANDS).includes(data.action)
            ) {
              void vscode.commands.executeCommand(data.action);
            }
          }),
          view.onDidChangeVisibility(visibility),
          view.onDidDispose(() => {
            for (const disposable of viewDisposables.splice(0)) {
              disposable.dispose();
            }
            if (currentView === view) {
              currentView = undefined;
            }
            visibility();
          }),
        );
        visibility();
      },
    }),
    gw.onDidChangeStatus(refresh),
    {
      dispose: () => {
        if (timer) {
          clearInterval(timer);
        }
      },
    },
    vscode.commands.registerCommand("agentGateway.openSidebar", () =>
      vscode.commands.executeCommand(`${STATUS_VIEW_ID}.focus`),
    ),
    vscode.commands.registerCommand("agentGateway.refreshStatus", refresh),
  );
}
