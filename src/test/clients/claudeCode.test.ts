import * as assert from "assert";
import { parse } from "jsonc-parser";

import { claudeCodeAdapter } from "../../clients/claudeCode";
import {
  ClientConfigInput,
  ClientPlan,
  PLACEHOLDER_API_KEY,
} from "../../clients/types";

type Files = Record<string, string | undefined>;

const HOME = "C:\\Users\\me";
const FILE = "C:\\Users\\me\\.claude\\settings.json";
const BACKUP = "C:\\Users\\me\\.claude\\agent-gateway-default.json";

const input: ClientConfigInput = {
  gatewayUrl: "http://127.0.0.1:24444",
  models: [],
  defaultModel: "claude-sonnet-4.5",
  home: HOME,
  platform: "win32",
};

const realistic = `{
  // user settings
  "permissions": {
    "allow": ["Bash(git status)", "Read(*)"],
    "deny": []
  },
  "hooks": {
    "Stop": [{ "hooks": [{ "type": "command", "command": "echo done" }] }]
  },
  "env": {
    "DISABLE_TELEMETRY": "1",
    "ANTHROPIC_MODEL": "opus"
  },
  "theme": "dark"
}
`;

function applied(files: Files, plan: ClientPlan): Files {
  const next = { ...files };
  for (const change of plan.changes) {
    next[change.path] = change.after;
  }
  return next;
}
const configure = (files: Files, config = input): Files =>
  applied(files, claudeCodeAdapter.plan(config, files));
const remove = (files: Files, config = input): Files =>
  applied(files, claudeCodeAdapter.unplan(config, files));
const settings = (files: Files) => parse(files[FILE] as string);

suite("claudeCodeAdapter", () => {
  test("configuration scope excludes Desktop account and provider setup", () => {
    assert.strictEqual(claudeCodeAdapter.label, "Claude Code CLI");
    assert.ok(
      claudeCodeAdapter.caveat?.includes("separate third-party inference"),
    );
    const plan = claudeCodeAdapter.plan(input, {});
    assert.deepStrictEqual(
      plan.changes.map((change) => change.path),
      [FILE, BACKUP],
    );
    assert.ok(plan.summary.some((line) => line.includes("CLI only")));
    assert.ok(
      plan.summary.some((line) => line.includes("account access is unchanged")),
    );
  });

  test("paths use platform home", () => {
    assert.deepStrictEqual(claudeCodeAdapter.configPaths(HOME, "win32"), [
      FILE,
      BACKUP,
    ]);
    assert.deepStrictEqual(claudeCodeAdapter.configPaths("/home/u", "linux"), [
      "/home/u/.claude/settings.json",
      "/home/u/.claude/agent-gateway-default.json",
    ]);
  });

  test("plan sets env keys, preserves others and records previous values outside settings", () => {
    const files = configure({ [FILE]: realistic });
    const obj = settings(files);
    assert.strictEqual(obj.env.ANTHROPIC_BASE_URL, "http://127.0.0.1:24444");
    assert.strictEqual(obj.env.ANTHROPIC_AUTH_TOKEN, PLACEHOLDER_API_KEY);
    assert.strictEqual(obj.env.CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY, "1");
    assert.strictEqual(
      obj.env.ANTHROPIC_MODEL,
      "gateway-claude-claude-sonnet-4.5",
    );
    assert.strictEqual(obj.env.CLAUDE_CODE_AUTO_MODE_SERVER, "0");
    assert.strictEqual(obj.env.CLAUDE_CODE_MAX_OUTPUT_TOKENS, "128000");
    assert.strictEqual(obj.env.DISABLE_TELEMETRY, "1");
    assert.deepStrictEqual(obj.permissions.allow, [
      "Bash(git status)",
      "Read(*)",
    ]);
    assert.strictEqual(obj.hooks.Stop[0].hooks[0].command, "echo done");
    assert.strictEqual(obj.theme, "dark");
    assert.ok((files[FILE] as string).includes("// user settings"));
    assert.ok(!("AGENT_GATEWAY_PREVIOUS" in obj.env));
    assert.deepStrictEqual(JSON.parse(files[BACKUP] as string), {
      ANTHROPIC_BASE_URL: null,
      ANTHROPIC_AUTH_TOKEN: null,
      CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY: null,
      ANTHROPIC_MODEL: "opus",
      CLAUDE_CODE_AUTO_MODE_SERVER: null,
      CLAUDE_CODE_MAX_OUTPUT_TOKENS: null,
    });
  });

  for (const [selected, expected] of [
    ["gpt-6-astra", "gateway-claude-gpt-6-astra"],
    ["gateway-claude-gpt-6-astra", "gateway-claude-gpt-6-astra"],
    ["remote--gpt-6-astra", "gateway-claude-remote--gpt-6-astra"],
    ["gpt-6-astra[1m]", "gateway-claude-gpt-6-astra[1m]"],
    ["gateway-claude-gpt-6-astra[1m]", "gateway-claude-gpt-6-astra[1m]"],
  ]) {
    test(`uses Claude-compatible alias for ${selected}`, () => {
      const selectedInput = { ...input, defaultModel: selected };
      const start = { [FILE]: realistic };
      const plan = claudeCodeAdapter.plan(selectedInput, start);
      const files = applied(start, plan);
      assert.strictEqual(settings(files).env.ANTHROPIC_MODEL, expected);
      assert.ok(
        plan.summary.some((s) => s.includes(`ANTHROPIC_MODEL=${expected}`)),
      );
      assert.strictEqual(selectedInput.defaultModel, selected);
      assert.strictEqual(
        claudeCodeAdapter.plan(selectedInput, files).changes.length,
        0,
      );
      const back = remove(files, selectedInput);
      assert.deepStrictEqual(settings(back), parse(realistic));
      assert.strictEqual(back[BACKUP], undefined);
    });
  }

  test("uses apiKey when given", () => {
    const files = configure({ [FILE]: realistic }, { ...input, apiKey: "k1" });
    assert.strictEqual(settings(files).env.ANTHROPIC_AUTH_TOKEN, "k1");
  });

  test("idempotent", () => {
    const once = configure({ [FILE]: realistic });
    assert.strictEqual(claudeCodeAdapter.plan(input, once).changes.length, 0);
  });

  test("unplan restores previous values exactly and deletes the record", () => {
    const back = remove(configure({ [FILE]: realistic }));
    assert.deepStrictEqual(settings(back), parse(realistic));
    assert.ok((back[FILE] as string).includes("// user settings"));
    assert.strictEqual(back[BACKUP], undefined);
  });

  test("missing file is created; unplan removes keys", () => {
    const files = configure({ [FILE]: undefined });
    assert.strictEqual(
      JSON.parse(files[BACKUP] as string).CLAUDE_CODE_MAX_OUTPUT_TOKENS,
      null,
    );
    assert.deepStrictEqual(settings(remove(files)), { env: {} });
  });

  test("unplan keeps user-owned keys that already matched the gateway", () => {
    const owned = JSON.stringify(
      {
        env: {
          ANTHROPIC_BASE_URL: input.gatewayUrl,
          ANTHROPIC_AUTH_TOKEN: PLACEHOLDER_API_KEY,
          CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY: "1",
          ANTHROPIC_MODEL: input.defaultModel,
          CLAUDE_CODE_AUTO_MODE_SERVER: "0",
          MCP_TIMEOUT: "60000",
        },
      },
      null,
      2,
    );
    const once = configure({ [FILE]: owned });
    assert.strictEqual(claudeCodeAdapter.plan(input, once).changes.length, 0);
    assert.deepStrictEqual(settings(remove(once)), parse(owned));
  });

  test("summary mentions gateway model cache", () => {
    const p = claudeCodeAdapter.plan(input, { [FILE]: realistic });
    assert.ok(
      p.summary.some((s) =>
        s.includes("C:\\Users\\me\\.claude\\cache\\gateway-models.json"),
      ),
    );
  });

  for (const existing of [undefined, "64000", "128000"]) {
    for (const legacy of [false, true]) {
      test(`output configuration overrides and restores ${existing} (legacy=${legacy})`, () => {
        const original = parse(realistic);
        if (existing !== undefined) {
          original.env.CLAUDE_CODE_MAX_OUTPUT_TOKENS = existing;
        }
        if (legacy) {
          original.env.AGENT_GATEWAY_PREVIOUS = JSON.stringify({
            ANTHROPIC_MODEL: "opus",
          });
        }
        const start = { [FILE]: JSON.stringify(original) };
        const plan = claudeCodeAdapter.plan(input, start);
        const files = applied(start, plan);
        const env = settings(files).env;
        assert.strictEqual(env.CLAUDE_CODE_MAX_OUTPUT_TOKENS, "128000");
        assert.ok(!("AGENT_GATEWAY_PREVIOUS" in env));
        assert.ok(
          plan.summary.some((s) =>
            s.includes("CLAUDE_CODE_MAX_OUTPUT_TOKENS=128000"),
          ),
        );
        assert.strictEqual(
          claudeCodeAdapter.plan(input, files).changes.length,
          0,
        );
        assert.strictEqual(
          settings(remove(files)).env.CLAUDE_CODE_MAX_OUTPUT_TOKENS,
          existing,
        );
      });
    }
  }

  test("reconfigure overwrites user edits without losing the original backup", () => {
    const original = parse(realistic);
    original.env.CLAUDE_CODE_MAX_OUTPUT_TOKENS = "64000";
    const once = configure({ [FILE]: JSON.stringify(original) });
    const edited = settings(once);
    edited.env.CLAUDE_CODE_MAX_OUTPUT_TOKENS = "16000";
    const twice = configure({ ...once, [FILE]: JSON.stringify(edited) });
    assert.strictEqual(
      settings(twice).env.CLAUDE_CODE_MAX_OUTPUT_TOKENS,
      "128000",
    );
    assert.deepStrictEqual(settings(remove(twice)), original);
  });

  test("a legacy record in settings.json moves to its own file and still restores", () => {
    const files = configure({
      [FILE]: JSON.stringify({
        env: {
          ANTHROPIC_MODEL: "gateway-claude-old",
          AGENT_GATEWAY_PREVIOUS: JSON.stringify({ ANTHROPIC_MODEL: "opus" }),
        },
      }),
    });
    assert.ok(!("AGENT_GATEWAY_PREVIOUS" in settings(files).env));
    assert.strictEqual(
      JSON.parse(files[BACKUP] as string).ANTHROPIC_MODEL,
      "opus",
    );
    assert.strictEqual(settings(remove(files)).env.ANTHROPIC_MODEL, "opus");
  });

  test("unconfigure legacy settings does not remove an unmanaged output limit", () => {
    for (const previous of [
      undefined,
      JSON.stringify({ ANTHROPIC_MODEL: "opus" }),
    ]) {
      const before = JSON.stringify({
        env: {
          ANTHROPIC_MODEL: "gpt-6-astra",
          CLAUDE_CODE_MAX_OUTPUT_TOKENS: "64000",
          AGENT_GATEWAY_PREVIOUS: previous,
        },
      });
      const restored = settings(remove({ [FILE]: before })).env;
      assert.strictEqual(restored.CLAUDE_CODE_MAX_OUTPUT_TOKENS, "64000");
      assert.ok(!("AGENT_GATEWAY_PREVIOUS" in restored));
    }
  });

  test("invalid saved backup is not overwritten", () => {
    for (const saved of ["not json", "null", "[]", "42"]) {
      const legacy = JSON.stringify({ env: { AGENT_GATEWAY_PREVIOUS: saved } });
      assert.throws(() => claudeCodeAdapter.plan(input, { [FILE]: legacy }));
      assert.throws(() =>
        claudeCodeAdapter.plan(input, { [FILE]: "{}", [BACKUP]: saved }),
      );
    }
  });

  test("invalid JSON throws", () => {
    assert.throws(() => claudeCodeAdapter.plan(input, { [FILE]: "{ nope" }));
  });
});
