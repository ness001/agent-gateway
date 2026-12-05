import * as path from "path";

import { ClientAdapter, ClientPlan } from "./types";

export const cursorAdapter: ClientAdapter = {
  id: "cursor",
  label: "Cursor",
  discovery: "manual",
  caveat: "Manual BYOK setup; requests pass through Cursor's servers.",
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
      summary: ["Cursor: manual setup (see README)."],
      manualSteps: [
        "Follow Cursor manual setup in the README; Cursor settings are not changed.",
      ],
    };
  },
  unplan(): ClientPlan {
    return {
      changes: [],
      summary: ["Cursor settings were not changed."],
    };
  },
};
