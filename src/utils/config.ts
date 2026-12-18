import * as vscode from "vscode";

import type { RemoteUpstreamConfig } from "../gateway/types";
import {
  DEFAULT_MAX_SEARCHES_PER_REQUEST,
  clampMaxSearchesPerRequest,
} from "../protocol/hosted/catalog";
import { DEV_PORT } from "./constant";

/** Update the most specific existing override (folder, then workspace), otherwise the user preference. */
export function configWriteTarget(
  config: vscode.WorkspaceConfiguration,
  key: string,
): vscode.ConfigurationTarget {
  const inspected = config.inspect(key);
  if (inspected?.workspaceFolderValue !== undefined) {
    return vscode.ConfigurationTarget.WorkspaceFolder;
  }
  if (inspected?.workspaceValue !== undefined) {
    return vscode.ConfigurationTarget.Workspace;
  }
  return vscode.ConfigurationTarget.Global;
}

/** Reads the value at the given configuration target so read-modify-write preserves that scope. */
export function readConfigAtTarget<T>(
  config: vscode.WorkspaceConfiguration,
  key: string,
  target: vscode.ConfigurationTarget,
): T | undefined {
  const inspected = config.inspect<T>(key);
  if (target === vscode.ConfigurationTarget.WorkspaceFolder) {
    return inspected?.workspaceFolderValue;
  }
  if (target === vscode.ConfigurationTarget.Workspace) {
    return inspected?.workspaceValue;
  }
  return inspected?.globalValue;
}

/** Validates a configured release port, falling back to DEFAULT_CONFIG.port. */
export function readValidPort(value: unknown): number {
  if (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1024 &&
    value <= 65535 &&
    value !== DEV_PORT
  ) {
    return value;
  }
  return DEFAULT_CONFIG.port;
}

export type GatewayLogLevel = "error" | "warning" | "info" | "debug";
export type WebSearchProviderName =
  | "none"
  | "exa"
  | "firecrawl"
  | "tavily"
  | "jina"
  | "you"
  | "brave"
  | "kagi";

export interface GatewayConfiguration {
  enabled: boolean;
  port: number;
  logLevel: GatewayLogLevel;
  remoteUpstreams: RemoteUpstreamConfig[];
  /** Requested model -> local model ID; an empty value disables a built-in alias. */
  modelMappings: Record<string, string>;
  /** Model for unknown non-Gemini names; empty disables fallback. */
  fallbackModel: string;
  webSearch: {
    provider: WebSearchProviderName;
    model: string;
    maxSearchesPerRequest: number;
  };
}

export const CONFIG_SECTION = "agentGateway";

export const DEFAULT_CONFIG: GatewayConfiguration = {
  enabled: true,
  port: 24444,
  logLevel: "info",
  remoteUpstreams: [],
  modelMappings: { "claude-haiku-5.5": "", "claude-sonnet-5": "" },
  fallbackModel: "",
  webSearch: {
    provider: "none",
    model: "",
    maxSearchesPerRequest: DEFAULT_MAX_SEARCHES_PER_REQUEST,
  },
};

/** Keeps only string values; anything else is ignored. */
export const readModelAliases = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const aliases: Record<string, string> = {};
  for (const [key, target] of Object.entries(value)) {
    if (typeof target === "string" && key.trim()) {
      aliases[key] = target;
    }
  }
  return aliases;
};

export const readConfiguration = (): GatewayConfiguration => {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  return {
    enabled: config.get<boolean>("enabled", DEFAULT_CONFIG.enabled),
    port: readValidPort(config.get<unknown>("port", DEFAULT_CONFIG.port)),
    logLevel: config.get<GatewayLogLevel>("logLevel", DEFAULT_CONFIG.logLevel),
    remoteUpstreams: config.get<RemoteUpstreamConfig[]>(
      "remoteUpstreams",
      DEFAULT_CONFIG.remoteUpstreams,
    ),
    modelMappings: readModelAliases(config.get<unknown>("modelMappings", {})),
    fallbackModel: config.get<string>(
      "fallbackModel",
      DEFAULT_CONFIG.fallbackModel,
    ),
    webSearch: {
      provider: config.get<WebSearchProviderName>(
        "webSearch.provider",
        DEFAULT_CONFIG.webSearch.provider,
      ),
      model: config.get<string>(
        "webSearch.model",
        DEFAULT_CONFIG.webSearch.model,
      ),
      maxSearchesPerRequest: clampMaxSearchesPerRequest(
        config.get<number>(
          "webSearch.maxSearchesPerRequest",
          DEFAULT_CONFIG.webSearch.maxSearchesPerRequest,
        ),
      ),
    },
  };
};
