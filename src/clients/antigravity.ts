import * as path from "path";

import type { ClientAdapter, ClientConfigInput } from "./types";

function agyDir(home: string, platform: NodeJS.Platform): string {
  return (platform === "win32" ? path.win32 : path.posix).join(
    home,
    ".gemini",
    "antigravity-cli",
  );
}

/** Launches agy with session-only Gemini API settings and environment. */
export const antigravityAdapter: ClientAdapter = {
  id: "antigravity",
  label: "Antigravity CLI",
  discovery: "session",
  caveat:
    "API-key mode for the launched session only; Remote Control is unavailable.",
  detectPaths(home, platform) {
    return [agyDir(home, platform)];
  },
  configPaths() {
    return [];
  },
  plan() {
    return {
      changes: [],
      summary: [
        "Saved settings are not changed. Use the launch button on this row to verify and run a session.",
      ],
    };
  },
  unplan() {
    return {
      changes: [],
      summary: [
        "Saved Antigravity settings were not changed; nothing to remove.",
      ],
    };
  },
};
