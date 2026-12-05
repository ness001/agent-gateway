import { existsSync } from "node:fs";
import * as os from "node:os";
import * as vscode from "vscode";

import { applyPlan, loadFiles, redactSecrets } from "../clients/apply";
import {
  CLIENT_DEFAULTS,
  agentModels,
  sharedDefaultModel,
} from "../clients/defaults";
import {
  describeDifferences,
  redactConfigCredentials,
  settingDifferences,
} from "../clients/differences";
import { ALL_CLIENT_ADAPTERS, DISCOVERY_LABELS } from "../clients/index";
import type {
  ClientAdapter,
  ClientConfigInput,
  ClientPlan,
  ClientRole,
  GatewayModel,
} from "../clients/types";
import { GATEWAY_PROVIDER_ID } from "../clients/types";
import { ALIAS_PREFIX } from "../gateway/catalog";
import type { Gateway } from "../gateway/gateway";
import type { CatalogEntry } from "../gateway/types";
import { LLM_API_KEY_SECRET_KEY } from "../utils/constant";
import { logger } from "../utils/logger";
import { previewUri } from "./previewDocuments";

const LAST_MODEL_KEY = CLIENT_DEFAULTS.modelStateKey;

export function toGatewayModel(e: CatalogEntry): GatewayModel {
  return {
    id: e.id,
    displayName: e.displayName,
    contextWindow: e.contextWindow,
    inputModalities: [...e.inputModalities],
    supportsToolCalling: e.supportsToolCalling,
    reasoning: e.supportedReasoningLevels.length > 0,
  };
}

export type ClientConfigState =
  | "up to date"
  | "configured"
  | "not configured"
  | "manual setup required"
  | "session launch available"
  | "invalid configuration";

/** Compare managed values with the shared target; restore records and formatting are ignored. */
export function clientConfigState(
  adapter: ClientAdapter,
  input: ClientConfigInput,
  files: Record<string, string | undefined>,
): ClientConfigState {
  if (adapter.discovery === "manual") {
    return "manual setup required";
  }
  if (adapter.discovery === "session") {
    return "session launch available";
  }
  try {
    const plan = adapter.plan(input, files);
    if (plan.blocked) {
      return "invalid configuration";
    }
    if (settingDifferences(plan).length === 0) {
      return "up to date";
    }
    return adapter
      .unplan(input, files)
      .changes.some((c) => c.before !== c.after)
      ? "configured"
      : "not configured";
  } catch {
    return "invalid configuration";
  }
}

export function clientItemDescription(
  installed: boolean,
  discovery: ClientAdapter["discovery"],
  state: ClientConfigState | undefined,
  differences: string[] = [],
): string {
  const status =
    state === "up to date"
      ? "Configured — matches shared gateway defaults"
      : state === "configured"
        ? `Differs from shared gateway defaults: ${differences.length ? differences.join(", ") : "configuration files"}`
        : state === "invalid configuration"
          ? "Invalid configuration — repair required"
          : state === "manual setup required"
            ? "Manual setup required"
            : state === "session launch available"
              ? "Use the launch button on this row"
              : state === "not configured"
                ? "Not configured"
                : "Configuration could not be read";
  return [installed ? "installed" : "", DISCOVERY_LABELS[discovery], status]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Pre-ticked in the agent picker: only agents the gateway is already set up
 * in, so OK updates or removes them. Installed agents that were never set up
 * start unticked; the user opts in.
 */
export function pickedByDefault(state: ClientConfigState | undefined): boolean {
  return state === "configured" || state === "up to date";
}

export type ClientAction = "configure" | "updateModels" | "unconfigure";

export const CLIENT_ACTION_LABELS: Record<ClientAction, string> = {
  configure: "Configure / update",
  updateModels: "Update model list",
  unconfigure: "Remove gateway",
};

/** Actions offered for the picked clients ("Update model list" only for static-list clients). */
export function clientActions(adapters: ClientAdapter[]): ClientAction[] {
  return adapters.length > 0 && adapters.every((a) => a.discovery === "static")
    ? ["configure", "updateModels", "unconfigure"]
    : ["configure", "unconfigure"];
}

async function pickClients(
  home: string,
  verb: string,
  input: ClientConfigInput,
  launchAntigravity?: () => Promise<void>,
): Promise<ClientAdapter[] | undefined> {
  const items = await Promise.all(
    ALL_CLIENT_ADAPTERS.map(async (a) => {
      const installed = a
        .detectPaths(home, process.platform)
        .some((p) => existsSync(p));
      let state: ClientConfigState | undefined;
      let differences: string[] = [];
      let paths: string[] = [];
      try {
        const files = await loadFiles(a.configPaths(home, process.platform));
        state = clientConfigState(a, input, files);
        if (state === "configured") {
          const plan = a.plan(input, files);
          differences = describeDifferences(plan);
          paths = plan.changes
            .filter((c) => c.before !== c.after)
            .map((c) => c.path);
        }
      } catch {
        state = undefined;
      }
      return {
        label: a.label,
        description: clientItemDescription(
          installed,
          a.discovery,
          state,
          differences,
        ),
        detail: [
          paths.length
            ? `Files: ${paths.join(", ")}. Preview before applying; existing choices may be intentional.`
            : "",
          a.caveat,
        ]
          .filter(Boolean)
          .join(" "),
        picked: pickedByDefault(state),
        adapter: a,
      };
    }),
  );
  const picker = vscode.window.createQuickPick<(typeof items)[number]>();
  picker.canSelectMany = true;
  picker.ignoreFocusOut = true;
  picker.title = `${verb}: select coding agents`;
  picker.placeholder = `${input.defaultModel ? `Shared target: ${input.defaultModel}. ` : "No gateway models yet. "}Use the diff button to preview without applying.`;
  picker.items = items.map((item) => ({
    ...item,
    buttons: [
      ...(item.adapter.id === "antigravity" && launchAntigravity
        ? [
            {
              iconPath: new vscode.ThemeIcon("play"),
              tooltip: "Configure and launch (session)",
            },
          ]
        : []),
      {
        iconPath: new vscode.ThemeIcon("diff"),
        tooltip: "Preview differences",
      },
    ],
  }));
  picker.selectedItems = picker.items.filter((item) => item.picked);
  return new Promise((resolve) => {
    const subscriptions = [
      picker.onDidAccept(() => {
        const selected = picker.selectedItems.map((item) => item.adapter);
        resolve(selected.length ? selected : undefined);
        picker.hide();
      }),
      picker.onDidHide(() => {
        resolve(undefined);
        subscriptions.forEach((subscription) => subscription.dispose());
        picker.dispose();
      }),
      picker.onDidTriggerItemButton(async ({ item, button }) => {
        if (
          item.adapter.id === "antigravity" &&
          button.tooltip === "Configure and launch (session)" &&
          launchAntigravity
        ) {
          resolve(undefined);
          picker.hide();
          void launchAntigravity();
          return;
        }
        try {
          const files = await loadFiles(
            item.adapter.configPaths(home, process.platform),
          );
          const plan = item.adapter.plan(input, files);
          if (plan.blocked) {
            void vscode.window.showWarningMessage(plan.blocked);
          } else if (
            !plan.changes.some((change) => change.before !== change.after)
          ) {
            void vscode.window.showInformationMessage(
              `${item.label} matches shared gateway defaults (model: ${input.defaultModel}).`,
            );
          } else {
            await showDiffs([[item.adapter, plan]], [input.apiKey]);
          }
        } catch (error) {
          void vscode.window.showErrorMessage(
            `Cannot preview ${item.label}: ${error instanceof Error ? error.message : "configuration could not be read"}`,
          );
        }
      }),
    ];
    picker.show();
  });
}

async function pickDefaultModel(
  context: vscode.ExtensionContext,
  models: GatewayModel[],
): Promise<string | undefined> {
  const sorted = [...models].sort((a, b) => a.id.localeCompare(b.id));
  const previous = context.globalState.get<string>(LAST_MODEL_KEY);
  const preferred = sharedDefaultModel(models, previous)!;
  const items = [preferred, ...sorted.filter((m) => m !== preferred)].map(
    (m) => ({ label: m.id, description: m.displayName }),
  );
  const picked = await vscode.window.showQuickPick(items, {
    title: "Shared default model for coding agents (saved after applying)",
  });
  return picked?.label;
}

export interface RoleItem {
  label: string;
  description?: string;
  /** undefined keeps the current value; null removes it. */
  value?: string | null;
}

/** Choices for one role: keep, remove when set, then levels or agent models. */
export function roleItems(
  role: ClientRole,
  models: GatewayModel[],
  current: string | undefined,
): RoleItem[] {
  const values =
    role.kind === "level"
      ? [...(role.levels ?? [])]
      : agentModels(models)
          .map((m) => m.id)
          .sort((a, b) => a.localeCompare(b));
  const isCurrent = (value: string): boolean =>
    current !== undefined &&
    [value, `${GATEWAY_PROVIDER_ID}/${value}`, ALIAS_PREFIX + value].includes(
      current,
    );
  return [
    { label: "Keep current", description: current ?? "not set" },
    ...(current === undefined
      ? []
      : [{ label: "Remove assignment", value: null }]),
    ...values.map((value) => ({
      label: value,
      value,
      description: isCurrent(value) ? "current" : undefined,
    })),
  ];
}

/** Role choices keyed by adapter ID; undefined when the user cancels. */
async function pickModelRoles(
  home: string,
  adapters: ClientAdapter[],
  input: ClientConfigInput,
): Promise<Record<string, Record<string, string | null>> | undefined> {
  const scope = await vscode.window.showQuickPick(
    [
      { label: "Main model only", roles: false },
      {
        label: "Also set model roles",
        description: adapters.map((a) => a.label).join(", "),
        roles: true,
      },
    ],
    { title: "Configure Coding Agents: model roles", ignoreFocusOut: true },
  );
  if (!scope) {
    return undefined;
  }
  const selections: Record<string, Record<string, string | null>> = {};
  if (!scope.roles) {
    return selections;
  }
  for (const adapter of adapters) {
    let current: Record<string, string | undefined> = {};
    try {
      const files = await loadFiles(
        adapter.configPaths(home, process.platform),
      );
      current = adapter.roleValues?.(input, files) ?? {};
    } catch {
      // The plan step reports unreadable configuration.
    }
    const choices: Record<string, string | null> = {};
    for (const role of adapter.roles ?? []) {
      const picked = await vscode.window.showQuickPick(
        roleItems(role, input.models, current[role.id]),
        {
          title: `${adapter.label}: ${role.label}`,
          placeHolder: `Main model: ${input.defaultModel}`,
          ignoreFocusOut: true,
        },
      );
      if (!picked) {
        return undefined;
      }
      if (picked.value !== undefined) {
        choices[role.id] = picked.value;
      }
    }
    selections[adapter.id] = choices;
  }
  return selections;
}

async function showDiffs(
  plans: [ClientAdapter, ClientPlan][],
  secrets: (string | undefined)[],
): Promise<void> {
  for (const [adapter, plan] of plans) {
    for (const c of plan.changes) {
      if (c.before === c.after) {
        continue;
      }
      const name = c.path.split(/[\\/]/).pop() ?? "config";
      const left = previewUri(
        `before/${name}`,
        redactConfigCredentials(redactSecrets(c.before ?? "", secrets)),
      );
      const right = previewUri(
        `after/${name}`,
        redactConfigCredentials(redactSecrets(c.after ?? "", secrets)),
      );
      await vscode.commands.executeCommand(
        "vscode.diff",
        left,
        right,
        `${adapter.label}: ${c.path}${c.after === undefined ? " (delete)" : ""}`,
      );
    }
  }
}

export async function runClientConfiguration(
  context: vscode.ExtensionContext,
  gw: Gateway,
  requested?: "configure" | "unconfigure",
  launchAntigravity?: () => Promise<void>,
): Promise<void> {
  const port = gw.port;
  if (port === undefined) {
    void vscode.window.showErrorMessage(
      "The gateway is not listening; start it before configuring coding agents.",
    );
    return;
  }
  const models = gw.nativeModels().map(toGatewayModel);
  if (requested === "configure" && models.length === 0) {
    void vscode.window.showErrorMessage("The gateway has no models yet.");
    return;
  }
  const home = os.homedir();
  const previous = context.globalState.get<string>(LAST_MODEL_KEY);
  const input: ClientConfigInput = {
    gatewayUrl: `http://127.0.0.1:${port}`,
    apiKey: (await context.secrets.get(LLM_API_KEY_SECRET_KEY)) || undefined,
    models,
    defaultModel: sharedDefaultModel(models, previous)?.id ?? "",
    home,
    platform: process.platform,
  };
  const adapters = await pickClients(
    home,
    requested === "unconfigure"
      ? "Remove Gateway From Coding Agents"
      : "Configure Coding Agents",
    input,
    requested === "unconfigure" ? undefined : launchAntigravity,
  );
  if (!adapters) {
    return;
  }
  let mode = requested;
  if (!mode) {
    const action = await vscode.window.showQuickPick(
      clientActions(adapters).map((id) => ({
        label: CLIENT_ACTION_LABELS[id],
        id,
      })),
      { title: `Coding agents: ${adapters.map((x) => x.label).join(", ")}` },
    );
    if (!action) {
      return;
    }
    mode = action.id === "unconfigure" ? "unconfigure" : "configure";
  }
  if (mode === "configure" && models.length === 0) {
    void vscode.window.showErrorMessage("The gateway has no models yet.");
    return;
  }
  const verb =
    mode === "configure"
      ? "Configure Coding Agents"
      : "Remove Gateway From Coding Agents";
  const roleSelections: Record<string, Record<string, string | null>> = {};
  if (mode === "configure") {
    const picked = await pickDefaultModel(context, models);
    if (!picked) {
      return;
    }
    input.defaultModel = picked;
    const withRoles = adapters.filter((a) => a.roles?.length);
    if (withRoles.length > 0) {
      const selected = await pickModelRoles(home, withRoles, input);
      if (!selected) {
        return;
      }
      Object.assign(roleSelections, selected);
    }
  }

  const plans: [ClientAdapter, ClientPlan][] = [];
  const failures: string[] = [];
  for (const a of adapters) {
    try {
      const files = await loadFiles(a.configPaths(home, process.platform));
      const plan =
        mode === "configure"
          ? a.plan({ ...input, roles: roleSelections[a.id] }, files)
          : a.unplan(input, files);
      if (plan.blocked) {
        throw new Error(plan.blocked);
      }
      plans.push([a, plan]);
    } catch (err) {
      failures.push(`${a.label}: ${(err as Error).message}`);
    }
  }
  const changed = plans.flatMap(([, p]) =>
    p.changes.filter((c) => c.before !== c.after),
  );
  // Only the agents whose files change; details are in Show diff.
  const preview = [
    ...plans
      .filter(([, p]) => p.changes.some((c) => c.before !== c.after))
      .map(
        ([a, plan]) =>
          `- ${a.label}: ${describeDifferences(plan).join(", ")}\n${plan.changes
            .filter((c) => c.before !== c.after)
            .map((c) => `  ${c.path}`)
            .join("\n")}`,
      ),
    ...failures.map((f) => `Skipped ${f}`),
  ].join("\n");

  let backups: string[] = [];
  if (changed.length > 0) {
    const apply = `Apply changes to ${changed.length} file${changed.length === 1 ? "" : "s"} (backups are created)`;
    let choice = await vscode.window.showInformationMessage(
      verb,
      { modal: true, detail: preview },
      apply,
      "Review differences",
    );
    if (choice === "Review differences") {
      await showDiffs(plans, [input.apiKey]);
      // A picker that stays open while the diff editors are scrolled
      // (a modal blocks them; a notification hides itself).
      const pick = await vscode.window.showQuickPick(
        [
          { label: apply, apply: true },
          { label: "Cancel", apply: false },
        ],
        {
          title: `${verb}: review the diffs, then apply or cancel`,
          ignoreFocusOut: true,
        },
      );
      choice = pick?.apply ? apply : undefined;
    }
    if (choice !== apply) {
      return;
    }
    try {
      for (const [, p] of plans) {
        backups.push(...(await applyPlan(p)));
      }
    } catch (err) {
      void vscode.window.showErrorMessage(
        `Applying changes failed: ${(err as Error).message}`,
      );
      return;
    }
  }

  if (
    mode === "configure" &&
    failures.length === 0 &&
    plans.length > 0 &&
    plans.every(([adapter]) => adapter.discovery !== "manual")
  ) {
    await context.globalState.update(LAST_MODEL_KEY, input.defaultModel);
  }

  const clipboard = plans
    .map(([, p]) => p.clipboard)
    .filter((c): c is string => !!c)
    .join("\n\n");
  if (clipboard) {
    await vscode.env.clipboard.writeText(clipboard);
  }
  const md = [
    `# ${verb}`,
    "",
    ...plans.flatMap(([a, p]) => [
      `## ${a.label}`,
      "",
      ...p.summary.map((s) => `- ${s}`),
      ...(p.manualSteps?.length
        ? [
            "",
            "Manual steps:",
            "",
            ...p.manualSteps.map((s, i) => `${i + 1}. ${s}`),
          ]
        : []),
      ...(p.afterApply && mode === "configure"
        ? ["", `**Next:** ${p.afterApply}`]
        : []),
      "",
    ]),
    ...(failures.length
      ? ["## Skipped", "", ...failures.map((f) => `- ${f}`), ""]
      : []),
    ...(backups.length
      ? ["## Backups", "", ...backups.map((b) => `- ${b}`), ""]
      : []),
    ...(clipboard
      ? ["Manual-step values were copied to the clipboard.", ""]
      : []),
  ].join("\n");
  await vscode.commands.executeCommand(
    "markdown.showPreview",
    previewUri(`${verb.toLowerCase().replace(/\s+/g, "-")}.md`, md),
  );
  logger.info(
    `${verb}: ${plans.map(([a]) => a.id).join(", ")}; ${changed.length} file(s) changed, ${backups.length} backup(s).`,
  );
  void vscode.window.showInformationMessage(
    `${verb}: ${changed.length} file(s) updated${clipboard ? "; manual-step values copied to clipboard" : ""}.`,
  );
}
