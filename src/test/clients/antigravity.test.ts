import * as assert from "node:assert/strict";

import { antigravityAdapter } from "../../clients/antigravity";
import type { ClientConfigInput } from "../../clients/types";
import { clientItemDescription } from "../../commands/clients";

const SETTINGS = "C:\\Users\\me\\.gemini\\antigravity-cli\\settings.json";

function input(over: Partial<ClientConfigInput> = {}): ClientConfigInput {
  return {
    gatewayUrl: "http://127.0.0.1:24444",
    models: [
      {
        id: "gemini-3.8-flash",
        displayName: "F",
        contextWindow: 1000000,
        inputModalities: ["text"],
        supportsToolCalling: true,
        reasoning: true,
      },
    ],
    defaultModel: "gemini-3.8-flash",
    home: "C:\\Users\\me",
    platform: "win32",
    ...over,
  };
}

suite("antigravity adapter", () => {
  test("configuration plan leaves saved settings and keys untouched", () => {
    const before = JSON.stringify({
      model: "GPT-5.6 Luna",
      modelProvider: "gemini",
      trustedWorkspaces: ["/w"],
      customModelsConfig: {
        customModels: {
          userModel: { modelName: "gemini-api://user-model", label: "Mine" },
        },
      },
    });
    const plan = antigravityAdapter.plan(input({ apiKey: "sensitive-key" }), {
      [SETTINGS]: before,
    });
    assert.deepEqual(plan.changes, []);
    assert.match(plan.summary[0], /Launch Antigravity CLI/);
    assert.doesNotMatch(
      JSON.stringify(plan),
      /sensitive-key|local-gateway-client/,
    );
    assert.deepEqual(
      antigravityAdapter.unplan(input(), { [SETTINGS]: before }).changes,
      [],
    );
    assert.deepEqual(JSON.parse(before).model, "GPT-5.6 Luna");
    assert.equal(
      JSON.parse(before).customModelsConfig.customModels.userModel.label,
      "Mine",
    );
  });

  test("declares session launch without reading or writing persisted settings", () => {
    assert.equal(antigravityAdapter.discovery, "session");
    assert.match(
      clientItemDescription(false, "session", "session launch available"),
      /Launch and verify/,
    );
    assert.deepEqual(
      antigravityAdapter.configPaths(input().home, input().platform),
      [],
    );
    assert.deepEqual(antigravityAdapter.plan(input(), {}).changes, []);
    assert.deepEqual(antigravityAdapter.unplan(input(), {}).changes, []);
  });
});
