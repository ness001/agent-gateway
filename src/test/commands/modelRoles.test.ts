import * as assert from "node:assert/strict";

import type { GatewayModel } from "../../clients/types";
import { roleItems } from "../../commands/clients";

const model = (id: string, supportsToolCalling = true): GatewayModel => ({
  id,
  displayName: id,
  contextWindow: null,
  inputModalities: ["text"],
  supportsToolCalling,
  reasoning: false,
});

suite("commands/model roles", () => {
  test("model roles offer keep, remove and agent models", () => {
    const models = [
      model("b"),
      model("a"),
      model("no-tools", false),
      model("copilot-utility-x"),
    ];
    assert.deepEqual(
      roleItems(
        { id: "smol", label: "s", kind: "model" },
        models,
        "agent-gateway/b",
      ).map((i) => [i.label, i.value, i.description]),
      [
        ["Keep current", undefined, "agent-gateway/b"],
        ["Remove assignment", null, undefined],
        ["a", "a", undefined],
        ["b", "b", "current"],
      ],
    );
  });

  test("level roles list their levels and hide remove when unset", () => {
    assert.deepEqual(
      roleItems(
        { id: "thinking", label: "t", kind: "level", levels: ["low", "high"] },
        [],
        undefined,
      ).map((i) => i.label),
      ["Keep current", "low", "high"],
    );
  });
});
