import * as assert from "node:assert/strict";

import { cursorAdapter } from "../../clients/cursor";

suite("cursor adapter", () => {
  test("leaves Cursor configuration to the user", () => {
    const plan = cursorAdapter.plan({} as never, {});
    assert.deepEqual(plan.changes, []);
    assert.match(plan.summary[0], /manual setup/i);
    assert.match(plan.manualSteps?.[0] ?? "", /README/i);
    assert.deepEqual(cursorAdapter.unplan({} as never, {}).changes, []);
  });
});
