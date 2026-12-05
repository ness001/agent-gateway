import * as os from "node:os";
import * as vscode from "vscode";

/** Start agy itself as the terminal process; no shell receives the API key. */
export function antigravityTerminalOptions(
  executable: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  modelId: string,
  cwd = os.homedir(),
): vscode.TerminalOptions {
  return {
    name: `Antigravity CLI · ${modelId}`,
    shellPath: executable,
    shellArgs: args,
    cwd,
    env: {
      GEMINI_API_KEY: env.GEMINI_API_KEY,
      GOOGLE_GEMINI_BASE_URL: env.GOOGLE_GEMINI_BASE_URL,
      GEMINI_MODEL: null,
      AGY_ADC_AUTH: null,
    },
  };
}
