import * as path from "path";
import * as vscode from "vscode";

import type { Gateway } from "../gateway/gateway";
import type { HealthSnapshot } from "../gateway/health";
import { CONFIG_SECTION, type GatewayLogLevel } from "../utils/config";
import { logger } from "../utils/logger";
import { remoteStateText } from "./remotes";
import {
  type DevTunnelSharingState,
  devTunnelSharingState,
  devTunnelSharingText,
} from "./share";

export const CLAUDE_DESKTOP_DOCS_URL =
  "https://github.com/ness001/agent-gateway#claude-desktop-setup";
export const BUG_REPORT_BASE_URL =
  "https://github.com/ness001/agent-gateway/issues/new";

export type StatusAction =
  | "apiUrls"
  | "restart"
  | "changePort"
  | "fallbackModel"
  | "models"
  | "openErrorLog"
  | "showLog"
  | "logLevel"
  | "setApiKey"
  | "remotes"
  | "share"
  | "webSearch"
  | "clients"
  | "claudeDesktopDocs"
  | "reportIssue";

export interface StatusItem {
  label: string;
  description?: string;
  detail?: string;
  separator?: boolean;
  action?: StatusAction;
  url?: string;
}

/** Items of the API URLs sub-picker; empty when the listener is inactive. */
export function apiUrlItems(h: HealthSnapshot): StatusItem[] {
  if (!h.listener.active || !h.listener.address) {
    return [];
  }
  const base = h.listener.address.replace(/\/+$/, "");
  const geminiDetail =
    "Select to copy. Replace {model} with a model ID from GET /v1/models.";
  return [
    ...[
      ["Gateway base URL", "", "Base URL for Anthropic and Gemini clients."],
      [
        "OpenAI-compatible base URL",
        "/v1",
        "Base URL for OpenAI-compatible clients.",
      ],
      ["Models", "/v1/models", "GET — available model IDs for all APIs."],
      [
        "Chat Completions",
        "/v1/chat/completions",
        "POST — OpenAI-compatible chat.",
      ],
      ["Responses", "/v1/responses", "POST — OpenAI-compatible responses."],
      [
        "Anthropic messages",
        "/v1/messages",
        "POST — Anthropic-compatible messages.",
      ],
      [
        "Anthropic count tokens",
        "/v1/messages/count_tokens",
        "POST — returns input_tokens; no OpenAI token-count endpoint.",
      ],
      [
        "Gemini generate content",
        "/v1beta/models/{model}:generateContent",
        geminiDetail,
      ],
      [
        "Gemini stream content",
        "/v1beta/models/{model}:streamGenerateContent?alt=sse",
        geminiDetail,
      ],
      [
        "Gemini count tokens",
        "/v1beta/models/{model}:countTokens",
        `${geminiDetail} POST — returns totalTokens.`,
      ],
    ].map(([label, suffix, detail]) => ({
      label: `$(copy) ${label}`,
      description: `${base}${suffix}`,
      detail,
      url: `${base}${suffix}`,
    })),
  ];
}

export const STATUS_COMMANDS: Record<StatusAction, string> = {
  apiUrls: "agentGateway.showApiUrls",
  restart: "agentGateway.restart",
  changePort: "agentGateway.changePort",
  fallbackModel: "agentGateway.setFallbackModel",
  models: "agentGateway.showModels",
  openErrorLog: "agentGateway.openErrorLog",
  showLog: "agentGateway.showOutput",
  logLevel: "agentGateway.setLogLevel",
  setApiKey: "agentGateway.setGatewayApiKey",
  remotes: "agentGateway.manageRemoteUpstreams",
  share: "agentGateway.shareViaDevTunnel",
  webSearch: "agentGateway.setWebSearchEngine",
  clients: "agentGateway.configureClients",
  claudeDesktopDocs: "agentGateway.openClaudeDesktopDocs",
  reportIssue: "agentGateway.reportIssue",
};

export const STATUS_GROUPS = [
  {
    id: "agentSetup",
    label: "Agent Setup",
    actions: ["clients", "claudeDesktopDocs", "fallbackModel", "webSearch"],
  },
  {
    id: "connections",
    label: "Connections",
    actions: ["remotes", "share", "setApiKey", "apiUrls", "changePort"],
  },
  {
    id: "diagnostics",
    label: "Diagnostics",
    actions: ["showLog", "openErrorLog", "logLevel", "reportIssue"],
  },
] as const satisfies readonly {
  id: string;
  label: string;
  actions: readonly StatusAction[];
}[];

export async function showStatusGroup(
  id: (typeof STATUS_GROUPS)[number]["id"],
): Promise<void> {
  const group = STATUS_GROUPS.find((g) => g.id === id)!;
  const picked = await vscode.window.showQuickPick(
    group.actions.map((action) => ({
      label:
        action === "apiUrls"
          ? "$(link) API URLs"
          : ACTIONS.find(([key]) => key === action)![1],
      action,
    })),
    { title: `Agent Gateway: ${group.label}` },
  );
  if (picked) {
    await vscode.commands.executeCommand(STATUS_COMMANDS[picked.action]);
  }
}

const ACTIONS: [StatusAction, string, string?][] = [
  ["restart", "$(debug-restart) Restart gateway"],
  ["changePort", "$(plug) Change port"],
  ["fallbackModel", "$(arrow-swap) Set fallback model"],
  ["openErrorLog", "$(file) Open error log", "Failed requests, last 7 days"],
  ["showLog", "$(output) Open output log"],
  ["logLevel", "$(settings-gear) Set log level"],
  ["setApiKey", "$(key) Set gateway API key"],
  ["remotes", "$(remote) Manage remote APIs"],
  ["share", "$(radio-tower) Share gateway via dev tunnel"],
  ["webSearch", "$(search) Set web search engine"],
  ["clients", "$(gear) Configure coding agents"],
  ["claudeDesktopDocs", "$(book) Set up Claude Desktop"],
  ["reportIssue", "$(bug) File a bug"],
];

function copilotStatusText(copilot: HealthSnapshot["copilot"]): string {
  return copilot.installed
    ? copilot.active
      ? "Active"
      : "Installed, inactive"
    : "Not installed";
}

function statusActionItem(
  action: StatusAction,
  h: HealthSnapshot,
  logLevel: GatewayLogLevel,
  sharing: DevTunnelSharingState,
): StatusItem | undefined {
  if (action === "apiUrls") {
    return apiUrlItems(h).length > 0
      ? {
          label: "$(link) API URLs",
          detail: "Gateway endpoints for clients; select to copy a URL.",
          action: "apiUrls",
        }
      : undefined;
  }
  const [, label, description] = ACTIONS.find(([key]) => key === action)!;
  return {
    label:
      action === "share" && sharing.status !== "inactive"
        ? "$(radio-tower) Manage dev tunnel sharing"
        : label,
    description:
      action === "logLevel"
        ? `Current: ${logLevel}`
        : action === "share" && sharing.status !== "inactive"
          ? devTunnelSharingText(sharing)
          : description,
    action,
  };
}

/** Items of the Status picker: status info, Restart gateway, then grouped actions. */
export function statusItems(
  h: HealthSnapshot,
  logLevel: GatewayLogLevel = "info",
  sharing: DevTunnelSharingState = devTunnelSharingState(),
): StatusItem[] {
  const restartItem = statusActionItem("restart", h, logLevel, sharing)!;
  const groupDetails: Partial<Record<(typeof STATUS_GROUPS)[number]["id"], StatusItem[]>> = {
    agentSetup: [
      h.fallbackModel
        ? {
            label: `Fallback model: ${h.fallbackModel}`,
            description: h.fallbackModelSource ?? undefined,
          }
        : { label: "Fallback model: None" },
    ],
    connections: [
      {
        label: `Dev tunnel sharing: ${devTunnelSharingText(sharing)}`,
        description: sharing.url,
        detail:
          sharing.status === "connected"
            ? "Last connection check succeeded."
            : sharing.status === "checkFailed"
              ? sharing.reason
              : undefined,
      },
      ...h.remotes.map((r) => ({
        label: `Remote ${r.name}: ${remoteStateText(r)}`,
      })),
    ],
  };
  const groupedActions: StatusItem[] = STATUS_GROUPS.flatMap((group) => {
    const items = group.actions
      .map((action) => statusActionItem(action, h, logLevel, sharing))
      .filter((item): item is StatusItem => item !== undefined);
    return [
      { label: group.label, separator: true },
      ...(groupDetails[group.id] ?? []),
      ...items,
    ];
  });
  return [
    { label: `Gateway: ${h.status}` },
    ...(h.sharedStatus
      ? [{ label: `Active gateway: ${h.sharedStatus}` }]
      : []),
    { label: `Extension version: ${h.bridgeVersion}` },
    {
      label: `Copilot Chat: ${copilotStatusText(h.copilot)}`,
    },
    { label: `Listener: ${h.listener.address ?? "Inactive"}` },
    {
      label: `Available models: ${h.modelCount}`,
      detail:
        "Browse discovered local and remote models; select to copy a model ID.",
      action: "models",
    },
    ...(h.lastStartupError
      ? [{ label: `Last startup error: ${h.lastStartupError}` }]
      : []),
    restartItem,
    ...groupedActions,
  ];
}

export async function openErrorLog(gw: Gateway): Promise<void> {
  const dir = gw.errorJournal.logDirectory;
  if (!dir) {
    void vscode.window.showWarningMessage(
      "The error log is unavailable in this VS Code session.",
    );
    return;
  }
  await gw.errorJournal.flush();
  const directory = vscode.Uri.file(dir);
  let entries: [string, vscode.FileType][];
  try {
    entries = await vscode.workspace.fs.readDirectory(directory);
  } catch (error) {
    if (
      !(error instanceof vscode.FileSystemError) ||
      error.code !== "FileNotFound"
    ) {
      throw error;
    }
    entries = [];
  }
  const names = entries
    .filter(
      ([name, type]) =>
        type === vscode.FileType.File &&
        /^errors-\d{4}-\d{2}-\d{2}\.jsonl$/.test(name),
    )
    .map(([name]) => name)
    .sort();
  const today = `errors-${new Date().toISOString().slice(0, 10)}.jsonl`;
  const name = names.includes(today) ? today : names.at(-1);
  if (name) {
    await vscode.window.showTextDocument(
      vscode.Uri.file(path.join(dir, name)),
      { preview: true },
    );
    return;
  }
  const document = await vscode.workspace.openTextDocument({
    language: "jsonl",
    content: "",
  });
  await vscode.window.showTextDocument(document, { preview: true });
  void vscode.window.showInformationMessage(
    "No gateway errors have been recorded in this window. This empty document is not a saved log file.",
  );
}

export async function showModels(gw: Gateway): Promise<void> {
  const models = gw.nativeModels();
  if (models.length === 0) {
    void vscode.window.showInformationMessage("No models discovered yet.");
    return;
  }
  const picked = await vscode.window.showQuickPick(
    models
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((model) => ({
        label: model.id,
        description: model.remote ? `Remote: ${model.remote}` : "Local",
        detail: model.displayName,
      })),
    {
      title: `Discovered models (${models.length}) — select to copy a model ID`,
      matchOnDescription: true,
      matchOnDetail: true,
    },
  );
  if (picked) {
    await vscode.env.clipboard.writeText(picked.label);
    void vscode.window.showInformationMessage(
      `Model ID copied: ${picked.label}`,
    );
  }
}

export async function showApiUrls(gw: Gateway): Promise<void> {
  const picked = await vscode.window.showQuickPick(apiUrlItems(gw.health()), {
    title: "Gateway API URLs — select to copy",
    matchOnDescription: true,
  });
  if (picked?.url) {
    await vscode.env.clipboard.writeText(picked.url);
    void vscode.window.showInformationMessage("Gateway API URL copied.");
  }
}

export async function showStatus(
  gw: Gateway,
  run?: Partial<Record<StatusAction, () => Thenable<unknown>>>,
): Promise<void> {
  const level = vscode.workspace
    .getConfiguration(CONFIG_SECTION)
    .get<GatewayLogLevel>("logLevel", "info");
  const h = gw.health();
  const items = statusItems(
    {
      ...h,
      modelCount: h.sharedStatus ? h.modelCount : gw.nativeModels().length,
    },
    level,
  ).map((i) => ({
    ...i,
    kind: i.separator ? vscode.QuickPickItemKind.Separator : undefined,
  }));
  const picked = await vscode.window.showQuickPick(items, {
    title: "Agent Gateway",
  });
  if (!picked?.action) {
    return;
  }
  const handler = run?.[picked.action];
  if (handler) {
    await handler();
  } else {
    await vscode.commands.executeCommand(STATUS_COMMANDS[picked.action]);
  }
}

export async function openClaudeDesktopDocs(): Promise<void> {
  logger.info("Opening Claude Desktop setup documentation.");
  await vscode.env.openExternal(vscode.Uri.parse(CLAUDE_DESKTOP_DOCS_URL));
}

export function bugReportUrl(
  h: Pick<
    HealthSnapshot,
    "bridgeVersion" | "vscodeVersion" | "status" | "copilot"
  >,
  platform: NodeJS.Platform = process.platform,
): string {
  const body = [
    "## What happened",
    "",
    "",
    "## Steps to reproduce",
    "",
    "1. ",
    "",
    "## Request ID (optional)",
    "",
    "From **Open error log** or **Open output log** (do not paste prompts, paths, URLs or keys):",
    "",
    "## Environment",
    "",
    `- Agent Gateway: ${h.bridgeVersion}`,
    `- VS Code: ${h.vscodeVersion}`,
    `- OS: ${platform}`,
    `- Gateway status: ${h.status}`,
    `- Copilot Chat: ${copilotStatusText(h.copilot)}`,
    "",
  ].join("\n");
  return `${BUG_REPORT_BASE_URL}?body=${encodeURIComponent(body)}`;
}

export async function reportIssue(gw: Gateway): Promise<void> {
  logger.info("Opening GitHub bug report form.");
  await vscode.env.openExternal(vscode.Uri.parse(bugReportUrl(gw.health())));
}
