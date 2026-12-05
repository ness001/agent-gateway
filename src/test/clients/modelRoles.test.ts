import * as assert from "assert";
import { parse as parseJsonc } from "jsonc-parser";
import { parse as parseYaml } from "yaml";

import { claudeCodeAdapter } from "../../clients/claudeCode";
import { codexAdapter } from "../../clients/codex";
import { describeDifferences } from "../../clients/differences";
import { ompAdapter, piAdapter } from "../../clients/ompPi";
import type {
  ClientAdapter,
  ClientConfigInput,
  GatewayModel,
} from "../../clients/types";
import { ALIAS_PREFIX } from "../../gateway/catalog";

type Files = Record<string, string | undefined>;

const models: GatewayModel[] = ["main", "fast", "deep"].map((id) => ({
  id,
  displayName: id,
  contextWindow: null,
  inputModalities: ["text"],
  supportsToolCalling: true,
  reasoning: true,
}));

function input(roles?: Record<string, string | null>): ClientConfigInput {
  return {
    gatewayUrl: "http://127.0.0.1:24444",
    models,
    defaultModel: "main",
    home: "/home/u",
    platform: "linux",
    roles,
  };
}

function empty(adapter: ClientAdapter): Files {
  return Object.fromEntries(
    adapter.configPaths("/home/u", "linux").map((p) => [p, undefined]),
  );
}

function run(
  adapter: ClientAdapter,
  files: Files,
  roles?: Record<string, string | null>,
): Files {
  const next = { ...files };
  for (const c of adapter.plan(input(roles), files).changes) {
    next[c.path] = c.after;
  }
  return next;
}

function remove(adapter: ClientAdapter, files: Files): Files {
  const next = { ...files };
  for (const c of adapter.unplan(input(), files).changes) {
    next[c.path] = c.after;
  }
  return next;
}

suite("client model roles", () => {
  test("Claude Code sets role aliases and restores previous values", () => {
    const file = "/home/u/.claude/settings.json";
    const before = {
      ...empty(claudeCodeAdapter),
      [file]: JSON.stringify({
        env: { ANTHROPIC_DEFAULT_HAIKU_MODEL: "my-haiku" },
      }),
    };
    const roles = { opus: "deep", haiku: "fast", subagent: null };
    const configured = run(claudeCodeAdapter, before, roles);
    const env = parseJsonc(configured[file] as string).env;
    assert.strictEqual(env.ANTHROPIC_DEFAULT_OPUS_MODEL, ALIAS_PREFIX + "deep");
    assert.strictEqual(
      env.ANTHROPIC_DEFAULT_HAIKU_MODEL,
      ALIAS_PREFIX + "fast",
    );
    assert.ok(!("CLAUDE_CODE_SUBAGENT_MODEL" in env));
    assert.strictEqual(
      claudeCodeAdapter.roleValues!(input(), configured).opus,
      ALIAS_PREFIX + "deep",
    );
    assert.strictEqual(
      claudeCodeAdapter.plan(input(roles), configured).changes.length,
      0,
    );
    assert.strictEqual(
      claudeCodeAdapter.plan(input(), configured).changes.length,
      0,
    );
    const restored = parseJsonc(
      remove(claudeCodeAdapter, configured)[file] as string,
    ).env;
    assert.strictEqual(restored.ANTHROPIC_DEFAULT_HAIKU_MODEL, "my-haiku");
    assert.ok(!("ANTHROPIC_DEFAULT_OPUS_MODEL" in restored));
  });

  test("Oh My Pi sets built-in roles and restores previous assignments", () => {
    const config = "/home/u/.omp/agent/config.yml";
    const before = {
      ...empty(ompAdapter),
      [config]: "modelRoles:\n  smol: openai/mini\n  vision: x/y\n",
    };
    const configured = run(ompAdapter, before, {
      smol: "fast",
      slow: "deep",
      oracle: "deep",
    });
    assert.deepEqual(parseYaml(configured[config] as string).modelRoles, {
      smol: "agent-gateway/fast",
      vision: "x/y",
      default: "agent-gateway/main",
      slow: "agent-gateway/deep",
    });
    assert.strictEqual(ompAdapter.plan(input(), configured).changes.length, 0);
    const restored = remove(ompAdapter, configured);
    assert.deepEqual(parseYaml(restored[config] as string).modelRoles, {
      smol: "openai/mini",
      vision: "x/y",
    });
    assert.strictEqual(
      restored["/home/u/.omp/agent/agent-gateway-default.json"],
      undefined,
    );
  });

  test("Pi sets and restores the default thinking level", () => {
    const settings = "/home/u/.pi/agent/settings.json";
    const before = {
      ...empty(piAdapter),
      [settings]: JSON.stringify({
        defaultThinkingLevel: "low",
        theme: "dark",
      }),
    };
    const configured = run(piAdapter, before, { thinking: "high" });
    assert.strictEqual(
      JSON.parse(configured[settings] as string).defaultThinkingLevel,
      "high",
    );
    assert.strictEqual(
      piAdapter.roleValues!(input(), configured).thinking,
      "high",
    );
    assert.strictEqual(piAdapter.plan(input(), configured).changes.length, 0);
    assert.deepEqual(
      JSON.parse(remove(piAdapter, configured)[settings] as string),
      {
        defaultThinkingLevel: "low",
        theme: "dark",
      },
    );
  });

  test("Codex sets reasoning effort and review model and restores them", () => {
    const file = "/home/u/.codex/config.toml";
    const before = { [file]: 'model_reasoning_effort = "low"\n' };
    const configured = run(codexAdapter, before, {
      effort: "high",
      review: "deep",
    });
    const text = configured[file] as string;
    assert.match(text, /^model_reasoning_effort = "high"$/m);
    assert.match(text, /^review_model = "deep"$/m);
    assert.deepEqual(codexAdapter.roleValues!(input(), configured), {
      effort: "high",
      review: "deep",
    });
    assert.strictEqual(
      codexAdapter.plan(input(), configured).changes.length,
      0,
    );
    const restored = remove(codexAdapter, configured)[file] as string;
    assert.match(restored, /^model_reasoning_effort = "low"$/m);
    assert.ok(!restored.includes("review_model"));
    assert.ok(!restored.includes("agent-gateway"));
  });

  test("role changes are reported as model roles", () => {
    assert.deepEqual(
      describeDifferences({
        summary: [],
        changes: [
          {
            path: "/home/u/.pi/agent/settings.json",
            before: '{"defaultThinkingLevel":"low"}',
            after: '{"defaultThinkingLevel":"high"}',
          },
        ],
      }),
      ["model roles"],
    );
  });
});
