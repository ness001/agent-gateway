import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";

import { PLACEHOLDER_API_KEY } from "../clients/types";
import type { Gateway } from "../gateway/gateway";
import {
  builtInGeminiAliasTargets,
  isValidGeminiModelSegment,
} from "../gateway/match";
import type { CatalogEntry } from "../gateway/types";
import { CONFIG_SECTION } from "../utils/config";
import { LLM_API_KEY_SECRET_KEY } from "../utils/constant";
import { antigravityTerminalOptions } from "./antigravityTerminal";

const VERIFY_TOKEN = "AGENT_GATEWAY_ANTIGRAVITY_OK_41B7";
const VERIFY_PROMPT = `Reply with exactly ${VERIFY_TOKEN}.`;
const VERIFY_TIMEOUT_MS = 60_000;

export const ANTIGRAVITY_BUILTIN_MODELS = [
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-3-pro-preview",
  "gemini-2.5-pro",
] as const;

export interface AntigravityModelChoice {
  id: string;
  target: string;
  viaFallback: boolean;
}

export interface AntigravityLaunchOptions {
  executable: string;
  modelId: string;
  settings: string;
  env: NodeJS.ProcessEnv;
  args: string[];
  terminal: vscode.TerminalOptions;
}

/** Build one-session Antigravity model settings without touching the user file. */
export function antigravitySessionSettings(modelId: string): string {
  if (!isValidGeminiModelSegment(modelId)) {
    throw new Error("Invalid Antigravity model ID.");
  }
  return JSON.stringify({
    modelProvider: "gemini",
    model: modelId,
    customModelsConfig: {
      customModels: {
        [modelId]: {
          modelName: `gemini-api://${modelId}`,
          label: modelId,
        },
      },
    },
  });
}

/** Build a safe process launch: the key is environment-only, never an argument. */
export function antigravityLaunchOptions(
  executable: string,
  gatewayUrl: string,
  apiKey: string,
  modelId: string,
  processEnv: NodeJS.ProcessEnv = process.env,
  cwd = os.homedir(),
): AntigravityLaunchOptions {
  const settings = antigravitySessionSettings(modelId);
  const baseUrl = gatewayUrl.replace(/\/+$/, "");
  const env = {
    ...processEnv,
    GEMINI_API_KEY: apiKey,
    GOOGLE_GEMINI_BASE_URL: baseUrl,
    // Avoid inheriting other agents' Gemini routing into Antigravity.
    GEMINI_MODEL: undefined,
    AGY_ADC_AUTH: undefined,
  };
  const args = ["--settings", settings, "--model", modelId];
  return {
    executable,
    modelId,
    settings,
    env,
    args,
    terminal: {
      name: `Antigravity CLI · ${modelId}`,
      shellPath: executable,
      shellArgs: args,
      env: {
        GEMINI_API_KEY: apiKey,
        GOOGLE_GEMINI_BASE_URL: baseUrl,
        GEMINI_MODEL: null,
        AGY_ADC_AUTH: null,
      },
      cwd,
    },
  };
}

/** Resolve common installer locations and PATH without invoking a shell. */
export function findAntigravityExecutable(
  home: string,
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv = process.env,
  exists: (file: string) => boolean = existsSync,
): string | undefined {
  const windows = platform === "win32";
  const join = windows ? path.win32.join : path.posix.join;
  const names = windows
    ? ["agy.exe", "antigravity.exe", "agy"]
    : ["agy", "antigravity"];
  const pathValue = env.PATH ?? env.Path ?? "";
  const candidates = [
    env.AGY_EXE,
    ...(windows && env.LOCALAPPDATA
      ? [join(env.LOCALAPPDATA, "agy", "bin", "agy.exe")]
      : []),
    ...(!windows ? [join(home, ".local", "bin", "agy")] : []),
    ...pathValue
      .split(windows ? ";" : ":")
      .filter(Boolean)
      .flatMap((dir) => names.map((name) => join(dir, name))),
  ].filter((candidate): candidate is string => !!candidate?.trim());
  return candidates.find(exists);
}

export type AntigravityExec = (
  executable: string,
  args: string[],
  options: {
    cwd: string;
    env: NodeJS.ProcessEnv;
    timeout: number;
    windowsHide: boolean;
  },
) => Promise<string>;

const execAntigravity: AntigravityExec = (executable, args, options) =>
  new Promise((resolve, reject) => {
    execFile(
      executable,
      args,
      { ...options, maxBuffer: 128 * 1024, shell: false },
      (error, stdout) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(stdout);
      },
    );
  });

/** Run one quiet-turn probe in an isolated temp home and directory. */
export async function verifyAntigravity(
  options: AntigravityLaunchOptions,
  exec: AntigravityExec = execAntigravity,
): Promise<boolean> {
  let cwd: string | undefined;
  try {
    cwd = await mkdtemp(path.join(os.tmpdir(), "agent-gateway-agy-verify-"));
    const env = { ...options.env, HOME: cwd, USERPROFILE: cwd };
    const output = await exec(
      options.executable,
      [
        "--settings",
        options.settings,
        "--model",
        options.modelId,
        "--print",
        VERIFY_PROMPT,
        "--print-timeout",
        "45s",
      ],
      {
        cwd,
        env,
        timeout: VERIFY_TIMEOUT_MS,
        windowsHide: true,
      },
    );
    return output.includes(VERIFY_TOKEN);
  } catch {
    // CLI errors may contain prompts or endpoint details; do not surface/log them.
    return false;
  } finally {
    if (cwd) {
      await rm(cwd, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

export function antigravityModelChoices(
  models: CatalogEntry[],
  aliases: Record<string, unknown>,
  fallbackModel?: string,
): AntigravityModelChoice[] {
  const targets = builtInGeminiAliasTargets(models, {
    userAliases: aliases,
    fallbackModel,
  });
  return ANTIGRAVITY_BUILTIN_MODELS.flatMap((id) => {
    const resolved = targets[id];
    if (!resolved || resolved.fallback) {
      return [];
    }
    const target = models.find((model) => model.id === resolved.target);
    if (!target || target.supportsToolCalling === false) {
      return [];
    }
    return [{ id, target: resolved.target, viaFallback: resolved.fallback }];
  });
}

export async function launchAntigravity(
  context: vscode.ExtensionContext,
  gateway: Pick<Gateway, "port" | "nativeModels">,
): Promise<void> {
  const port = gateway.port;
  if (port === undefined) {
    void vscode.window.showErrorMessage(
      "The gateway is not listening. Start it before launching Antigravity CLI.",
    );
    return;
  }
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  const aliases = config.get<Record<string, unknown>>("modelMappings", {});
  const fallbackModel = config.get<string>("fallbackModel", "");
  const nativeModels = gateway.nativeModels();
  const targets = builtInGeminiAliasTargets(nativeModels, {
    userAliases: aliases,
    fallbackModel,
  });
  const choices = ANTIGRAVITY_BUILTIN_MODELS.flatMap((id) => {
    const resolved = targets[id];
    if (!resolved) {
      return [];
    }
    const model = nativeModels.find((entry) => entry.id === resolved.target);
    if (!model || model.supportsToolCalling === false) {
      return [];
    }
    const mapped = Object.prototype.hasOwnProperty.call(aliases, id);
    return [
      {
        id,
        target: resolved.target,
        fallback: resolved.fallback,
        label: id,
        description: resolved.fallback
          ? `fallback → ${resolved.target}`
          : mapped
            ? `mapped → ${resolved.target}`
            : `Gemini model → ${resolved.target}`,
      },
    ];
  });
  if (choices.length === 0) {
    void vscode.window.showErrorMessage(
      "No Antigravity Gemini model names resolve to an available Gemini model or explicit model mapping. Add a Gemini-capable gateway model or map a supported Gemini name first.",
    );
    return;
  }
  const executable = findAntigravityExecutable(
    os.homedir(),
    process.platform,
    process.env,
  );
  if (!executable) {
    void vscode.window.showErrorMessage(
      "Antigravity CLI (agy) was not found. Install it or add it to PATH, then retry.",
    );
    return;
  }
  const selected = await vscode.window.showQuickPick(choices, {
    title: "Launch Antigravity CLI through Agent Gateway",
    placeHolder:
      "Choose a built-in Antigravity model name and inspect its gateway route.",
    ignoreFocusOut: true,
  });
  if (!selected) {
    return;
  }
  const warning = selected.fallback
    ? `This name routes through fallback model ${selected.target}. The gateway model may not have native Gemini semantics.`
    : `This name routes through gateway model ${selected.target}. The gateway uses Copilot models, so Gemini compatibility is not guaranteed.`;
  const confirmation = await vscode.window.showWarningMessage(
    `Send one short verification request for ${selected.id} → ${selected.target}? It uses one gateway model request. ${warning} The key is not written to a file or shell command; local process inspection can see the running agy environment.`,

    { modal: true },
    "Verify and launch",
  );
  if (confirmation !== "Verify and launch") {
    return;
  }

  const savedKey = await context.secrets.get(LLM_API_KEY_SECRET_KEY);
  const enteredKey = savedKey
    ? undefined
    : await vscode.window.showInputBox({
        title: "Antigravity CLI gateway key",
        prompt:
          "Enter the gateway key. Leave blank only if the gateway has no key configured. This value is used for this launch only.",
        password: true,
        ignoreFocusOut: true,
      });
  if (enteredKey === undefined && !savedKey) {
    return;
  }
  const apiKey = savedKey || enteredKey?.trim() || PLACEHOLDER_API_KEY;
  const options = antigravityLaunchOptions(
    executable,
    `http://127.0.0.1:${port}`,
    apiKey,
    selected.id,
  );
  let verified = false;
  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: `Verifying Antigravity with ${selected.id}`,
      cancellable: false,
    },
    async () => {
      verified = await verifyAntigravity(options);
    },
  );
  if (!verified) {
    void vscode.window.showErrorMessage(
      "Antigravity's Gemini request did not receive the expected verification response. Check the key, Gemini-compatible model route, and gateway logs; CLI output was suppressed to protect prompts and credentials.",
    );
    return;
  }

  const terminal = vscode.window.createTerminal(
    antigravityTerminalOptions(
      options.executable,
      options.args,
      options.env,
      selected.id,
      os.homedir(),
    ),
  );
  terminal.show();
  void vscode.window.showInformationMessage(
    `Antigravity verified with ${selected.id} and launched. No saved Antigravity settings or parent shell environment were changed.`,
  );
}
