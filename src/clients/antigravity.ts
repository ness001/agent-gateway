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
    "API-key mode applies only to the launched CLI session. Account-authenticated Remote Control is unavailable in this mode.",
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
        "No persistent Antigravity settings are changed. Use Agent Gateway: Launch Antigravity CLI to verify and run a temporary gateway session.",
      ],
    };
  },
  unplan() {
    return {
      changes: [],
      summary: [
        "The session launcher changes no saved Antigravity settings; there is nothing to remove.",
      ],
    };
  },
};
