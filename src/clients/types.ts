// Contract for "Configure Coding Agents". Adapters are pure: they read and
// return file text so they can be unit-tested without vscode or the disk.

export interface GatewayModel {
  id: string;
  displayName: string;
  contextWindow: number | null;
  maxOutputTokens?: number;
  inputModalities: string[];
  supportsToolCalling: boolean | null;
  reasoning: boolean;
}

export interface ClientConfigInput {
  /** Gateway origin without trailing slash, e.g. http://127.0.0.1:24444. */
  gatewayUrl: string;
  /** Gateway API key when one is set; adapters write a placeholder otherwise. */
  apiKey?: string;
  /** Advertised gateway models (local + remote, no aliases). */
  models: GatewayModel[];
  /** Model the user picked as the client's default. */
  defaultModel: string;
  /**
   * Role choices for this adapter, keyed by ClientRole.id: a value sets the
   * role, null removes it, and an absent key leaves it unchanged.
   */
  roles?: Record<string, string | null>;
  /** Absolute path of the user's home directory. */
  home: string;
  platform: NodeJS.Platform;
}

export interface PlannedFileChange {
  path: string;
  /** Current text, or undefined when the file does not exist. */
  before: string | undefined;
  /** New text; undefined means delete the file. */
  after: string | undefined;
}

export interface ClientPlan {
  /** Explicit refusal: an empty change list must not be interpreted as a match. */
  blocked?: string;
  changes: PlannedFileChange[];
  /** One-line human summaries shown before applying. */
  summary: string[];
  /** Manual steps when the client cannot be configured from files (Cursor). */
  manualSteps?: string[];
  /** Text to copy to the clipboard for manual steps. */
  clipboard?: string;
  /** Follow-up shown after applying, e.g. "Restart Codex". */
  afterApply?: string;
}

/** A built-in model role or reasoning setting besides the main model. */
export interface ClientRole {
  id: string;
  label: string;
  /** "model" offers gateway models; "level" offers the listed values. */
  kind: "model" | "level";
  levels?: readonly string[];
}

export interface ClientAdapter {
  id: string;
  label: string;
  /** "auto" = client lists models; "static" = config writes a list; "single" = one model; "manual" = UI setup; "session" = launch-only config. */
  discovery: "auto" | "static" | "single" | "manual" | "session";
  /** Notes about behaviour that is documented but not verified live. */
  caveat?: string;
  /** Built-in roles that Configure Coding Agents can set. */
  roles?: readonly ClientRole[];
  /** Current role values keyed by ClientRole.id, shown in the role picker. */
  roleValues?(
    input: ClientConfigInput,
    files: Record<string, string | undefined>,
  ): Record<string, string | undefined>;
  /** Config paths whose existence suggests the client is installed. */
  detectPaths(home: string, platform: NodeJS.Platform): string[];
  /** Files the plan reads (so the caller can load them). */
  configPaths(home: string, platform: NodeJS.Platform): string[];
  /** Build the change from current file contents keyed by path. */
  plan(
    input: ClientConfigInput,
    files: Record<string, string | undefined>,
  ): ClientPlan;
  /** Remove only what plan() added; returns the reverting change. */
  unplan(
    input: ClientConfigInput,
    files: Record<string, string | undefined>,
  ): ClientPlan;
}

export {
  GATEWAY_PROVIDER_ID,
  GATEWAY_PROVIDER_NAME,
  PLACEHOLDER_API_KEY,
} from "./defaults";
