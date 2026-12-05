import { ParseError, applyEdits, modify, parse } from "jsonc-parser";
import * as path from "path";

import { ALIAS_PREFIX } from "../gateway/catalog";
import { selectedContextWindow } from "./contextWindow";
import { CLIENT_DEFAULTS, gatewayApiKey, roleChoices } from "./defaults";
import { ClientAdapter, ClientConfigInput, ClientPlan } from "./types";

const MANAGED_KEYS = [
  "ANTHROPIC_BASE_URL",
  "ANTHROPIC_AUTH_TOKEN",
  "CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY",
  "ANTHROPIC_MODEL",
  // Auto mode's server-side checks need Anthropic's API; through the gateway
  // Claude Code uses its own classifier, and this skips the notice about it.
  "CLAUDE_CODE_AUTO_MODE_SERVER",
] as const;
/** Older versions kept the restore record in settings.json env; read and migrate it. */
const LEGACY_PREVIOUS_KEY = "AGENT_GATEWAY_PREVIOUS";
const CONTEXT_KEY = "CLAUDE_CODE_MAX_CONTEXT_TOKENS";
const OUTPUT_KEY = "CLAUDE_CODE_MAX_OUTPUT_TOKENS";
const DEFAULT_OUTPUT_TOKENS = CLIENT_DEFAULTS.claudeOutputTokens;
/** ClientRole.id -> environment variable. */
const ROLE_KEYS: Record<string, string> = {
  opus: "ANTHROPIC_DEFAULT_OPUS_MODEL",
  sonnet: "ANTHROPIC_DEFAULT_SONNET_MODEL",
  haiku: "ANTHROPIC_DEFAULT_HAIKU_MODEL",
  subagent: "CLAUDE_CODE_SUBAGENT_MODEL",
};
const INVALID_BACKUP =
  "Claude Code gateway backup is invalid; restore it before configuring.";

type Previous = Record<string, unknown>;

function pathApi(platform: NodeJS.Platform): path.PlatformPath {
  return platform === "win32" ? path.win32 : path.posix;
}

function settingsPath(home: string, platform: NodeJS.Platform): string {
  return pathApi(platform).join(home, ".claude", "settings.json");
}

function backupPath(home: string, platform: NodeJS.Platform): string {
  return pathApi(platform).join(home, ".claude", "agent-gateway-default.json");
}

function cachePath(home: string, platform: NodeJS.Platform): string {
  return pathApi(platform).join(
    home,
    ".claude",
    "cache",
    "gateway-models.json",
  );
}

function readEnv(text: string | undefined): Record<string, unknown> {
  if (!text || !text.trim()) {
    return {};
  }
  const errors: ParseError[] = [];
  const root = parse(text, errors, { allowTrailingComma: true });
  if (
    errors.length > 0 ||
    !root ||
    typeof root !== "object" ||
    Array.isArray(root)
  ) {
    throw new Error(
      "Claude Code settings.json is not valid JSON; fix it before configuring Claude Code.",
    );
  }
  const env = (root as Record<string, unknown>).env;
  return env && typeof env === "object" && !Array.isArray(env)
    ? (env as Record<string, unknown>)
    : {};
}

/** Restore record from its own file, else from the legacy env key; undefined when none. */
function readPrevious(
  backupText: string | undefined,
  env: Record<string, unknown>,
): Previous | undefined {
  const text =
    backupText ??
    (typeof env[LEGACY_PREVIOUS_KEY] === "string"
      ? env[LEGACY_PREVIOUS_KEY]
      : undefined);
  if (text === undefined) {
    return undefined;
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(INVALID_BACKUP);
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(INVALID_BACKUP);
  }
  return value as Previous;
}

function setValue(text: string, keyPath: string[], value: unknown): string {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const edits = modify(text, keyPath, value, {
    formattingOptions: { insertSpaces: true, tabSize: 2, eol },
  });
  return applyEdits(text, edits);
}

const claudeModel = (id: string): string =>
  id.startsWith(ALIAS_PREFIX) ? id : ALIAS_PREFIX + id;

function desiredValues(input: ClientConfigInput): Record<string, string> {
  return {
    ANTHROPIC_BASE_URL: input.gatewayUrl,
    ANTHROPIC_AUTH_TOKEN: gatewayApiKey(input),
    CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY:
      CLIENT_DEFAULTS.claudeModelDiscovery,
    // Use the catalog's Claude-compatible alias only for this client.
    ANTHROPIC_MODEL: claudeModel(input.defaultModel),
    CLAUDE_CODE_AUTO_MODE_SERVER: CLIENT_DEFAULTS.claudeAutoModeServer,
  };
}

export const claudeCodeAdapter: ClientAdapter = {
  id: "claude-code",
  label: "Claude Code CLI",
  discovery: "auto",
  caveat:
    "Configures the CLI only. Claude Desktop requires separate third-party inference configuration; these settings do not enable its Code tab or change subscription access.",
  detectPaths(home, platform) {
    return [pathApi(platform).join(home, ".claude")];
  },
  configPaths(home, platform) {
    return [settingsPath(home, platform), backupPath(home, platform)];
  },
  roles: [
    {
      id: "opus",
      label: "Opus alias (opus; opusplan in Plan Mode)",
      kind: "model",
    },
    { id: "sonnet", label: "Sonnet alias", kind: "model" },
    { id: "haiku", label: "Haiku alias and background tasks", kind: "model" },
    { id: "subagent", label: "Default subagent model", kind: "model" },
  ],
  roleValues(input, files) {
    const env = readEnv(files[settingsPath(input.home, input.platform)]);
    return Object.fromEntries(
      Object.entries(ROLE_KEYS).map(([id, key]) => [
        id,
        typeof env[key] === "string" ? env[key] : undefined,
      ]),
    );
  },
  plan(input, files): ClientPlan {
    const file = settingsPath(input.home, input.platform);
    const backup = backupPath(input.home, input.platform);
    const cache = cachePath(input.home, input.platform);
    const before = files[file];
    const backupBefore = files[backup];
    const env = readEnv(before);
    const saved = readPrevious(backupBefore, env);
    const desired = desiredValues(input);
    let text = before && before.trim() ? before : "{}\n";
    const summary = [
      `Set env ANTHROPIC_BASE_URL, ANTHROPIC_AUTH_TOKEN, ANTHROPIC_MODEL=${desired.ANTHROPIC_MODEL}, gateway model discovery and CLAUDE_CODE_AUTO_MODE_SERVER=0 in ${file}.`,
      "This configures Claude Code CLI only; Claude Desktop needs separate third-party inference configuration and its account access is unchanged.",
    ];
    // Record each value once, before the gateway first changes it.
    const previous: Previous = { ...(saved ?? {}) };
    const record = (key: string): void => {
      if (!Object.hasOwn(previous, key)) {
        previous[key] = key in env ? env[key] : null;
      }
    };
    if (saved === undefined) {
      MANAGED_KEYS.forEach(record);
    }
    record(OUTPUT_KEY);
    if (LEGACY_PREVIOUS_KEY in env) {
      text = setValue(text, ["env", LEGACY_PREVIOUS_KEY], undefined);
      summary.push(`Move the restore record from settings.json to ${backup}.`);
    }
    for (const key of MANAGED_KEYS) {
      if (env[key] !== desired[key]) {
        text = setValue(text, ["env", key], desired[key]);
      }
    }
    if (env[OUTPUT_KEY] !== DEFAULT_OUTPUT_TOKENS) {
      text = setValue(text, ["env", OUTPUT_KEY], DEFAULT_OUTPUT_TOKENS);
    }
    summary.push(
      `Set ${OUTPUT_KEY}=${DEFAULT_OUTPUT_TOKENS} (overrides the existing output budget).`,
    );
    const capacity = selectedContextWindow(input);
    if (capacity !== undefined) {
      record(CONTEXT_KEY);
      text = setValue(text, ["env", CONTEXT_KEY], String(capacity));
      summary.push(
        `Set ${CONTEXT_KEY}=${capacity} from the selected model's advertised context window.`,
      );
    } else {
      if (Object.hasOwn(previous, CONTEXT_KEY)) {
        text = setValue(
          text,
          ["env", CONTEXT_KEY],
          previous[CONTEXT_KEY] ?? undefined,
        );
      }
      summary.push(
        "Context window unavailable; no capacity is guessed and any gateway context override is restored.",
      );
    }
    for (const [id, model] of roleChoices(input, Object.keys(ROLE_KEYS))) {
      const key = ROLE_KEYS[id];
      record(key);
      const value = model === null ? undefined : claudeModel(model);
      if (env[key] !== value) {
        text = setValue(text, ["env", key], value);
      }
      summary.push(
        value === undefined ? `Remove ${key}.` : `Set ${key}=${value}.`,
      );
    }
    summary.push(`If /model does not list gateway models, delete ${cache}.`);
    const unchanged =
      backupBefore !== undefined &&
      JSON.stringify(saved) === JSON.stringify(previous);
    const backupAfter = unchanged
      ? backupBefore
      : JSON.stringify(previous, null, 2) + "\n";
    if (!unchanged) {
      summary.push(
        `Record previous values in ${backup} so Remove gateway can restore them.`,
      );
    }
    return {
      changes: [
        ...(text === before ? [] : [{ path: file, before, after: text }]),
        ...(backupAfter === backupBefore
          ? []
          : [{ path: backup, before: backupBefore, after: backupAfter }]),
      ],
      summary,
      afterApply: `Restart Claude Code; /model shows "From gateway" models (delete ${cache} if the list is stale).`,
    };
  },
  unplan(input, files): ClientPlan {
    const file = settingsPath(input.home, input.platform);
    const backup = backupPath(input.home, input.platform);
    const before = files[file];
    const backupBefore = files[backup];
    const removeBackup =
      backupBefore === undefined
        ? []
        : [{ path: backup, before: backupBefore, after: undefined }];
    if (before === undefined) {
      return {
        changes: removeBackup,
        summary: [`${file} does not exist; nothing to restore.`],
      };
    }
    const env = readEnv(before);
    let previous: Previous | undefined;
    try {
      previous = readPrevious(backupBefore, env);
    } catch {
      previous = undefined;
    }
    let text = before;
    for (const key of MANAGED_KEYS) {
      const prev = previous ? previous[key] : undefined;
      if (prev !== null && prev !== undefined) {
        if (env[key] !== prev) {
          text = setValue(text, ["env", key], prev);
        }
      } else if (key in env) {
        text = setValue(text, ["env", key], undefined);
      }
    }
    // Backups from older versions do not own these settings.
    for (const key of [OUTPUT_KEY, CONTEXT_KEY, ...Object.values(ROLE_KEYS)]) {
      if (previous && Object.hasOwn(previous, key)) {
        text = setValue(text, ["env", key], previous[key] ?? undefined);
      }
    }
    if (LEGACY_PREVIOUS_KEY in env) {
      text = setValue(text, ["env", LEGACY_PREVIOUS_KEY], undefined);
    }
    return {
      changes: [
        ...(text === before ? [] : [{ path: file, before, after: text }]),
        ...removeBackup,
      ],
      summary: [
        previous
          ? `Restored previous Claude Code env values in ${file}.`
          : `Removed gateway env keys from ${file}; no previous values were recorded, so they are left unset.`,
      ],
    };
  },
};
