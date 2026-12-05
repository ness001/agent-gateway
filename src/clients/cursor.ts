import * as path from "path";

import { ClientAdapter, ClientPlan } from "./types";

function homeJoin(
  home: string,
  platform: NodeJS.Platform,
  ...parts: string[]
): string {
  return platform === "win32"
    ? path.win32.join(home, ...parts)
    : path.posix.join(home, ...parts);
}

export const cursorAdapter: ClientAdapter = {
  id: "cursor",
  label: "Cursor",
  discovery: "manual",
  caveat:
    "Cursor BYOK settings are manual. Requests and API keys pass through Cursor's servers; the gateway must be publicly reachable.",
  detectPaths(home, platform) {
    if (platform === "win32") {
      return [path.win32.join(home, "AppData", "Roaming", "Cursor")];
    }
    if (platform === "darwin") {
      return [
        path.posix.join(home, "Library", "Application Support", "Cursor"),
      ];
    }
    return [path.posix.join(home, ".config", "Cursor")];
  },
  configPaths() {
    return [];
  },
  plan(_input): ClientPlan {
    return {
      changes: [],
      summary: [
        "Cursor requires manual setup; see the Cursor setup section in the README.",
      ],
      manualSteps: [
        "Configure Cursor manually using the Cursor setup steps in the Agent Gateway README. The extension does not change or verify Cursor settings.",
      ],
    };
  },
  unplan(): ClientPlan {
    return {
      changes: [],
      summary: ["Cursor settings were not changed by Agent Gateway."],
    };
  },
};
