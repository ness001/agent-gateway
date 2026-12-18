import * as vscode from "vscode";

import type { Gateway } from "../gateway/gateway";
import type { CatalogEntry } from "../gateway/types";
import { CONFIG_SECTION, configWriteTarget } from "../utils/config";

export interface FallbackModelItem {
  label: string;
  /** Model ID to save; "" clears the setting. */
  id: string;
  description?: string;
  detail?: string;
}

/** Lists "No fallback" and local and remote non-alias models, marking the current selection. */
export function fallbackModelItems(
  models: readonly (Pick<CatalogEntry, "id" | "displayName"> &
    Partial<Pick<CatalogEntry, "remote" | "isAlias">>)[],
  current: { id: string | null; source: "setting" | null },
): FallbackModelItem[] {
  const mark = (id: string): string | undefined =>
    current.id === id ? `current (${current.source})` : undefined;
  return [
    {
      label: "No fallback",
      id: "",
      description: current.source === "setting" ? undefined : "current",
    },
    ...models
      .filter((m) => !m.isAlias)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((m) => ({
        label: m.id,
        id: m.id,
        description: mark(m.id),
        detail:
          m.displayName && m.displayName !== m.id ? m.displayName : undefined,
      })),
  ];
}

/** Picks the model used for unknown model names; read per request, no restart. */
export async function setFallbackModel(
  gw: Pick<Gateway, "nativeModels" | "health">,
): Promise<void> {
  const models = gw.nativeModels();
  const h = gw.health();
  const picked = await vscode.window.showQuickPick(
    fallbackModelItems(models, {
      id: h.fallbackModel,
      source: h.fallbackModelSource,
    }),
    {
      title: "Fallback model for unknown model names",
      ignoreFocusOut: true,
    },
  );
  if (!picked) {
    return;
  }
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  await config.update(
    "fallbackModel",
    picked.id === "" ? undefined : picked.id,
    configWriteTarget(config, "fallbackModel"),
  );
  const now = picked.id;
  void vscode.window.showInformationMessage(
    now
      ? `Fallback model: ${now}. Agents asking for a model you don't have now use it.`
      : "Fallback model: none. Agents asking for a model you don't have get an error.",
  );
}
