import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, names } from "./types.ts";
test("25 distinct types", () => {
  assert.equal(new Set(names.flat()).size, 25);
  for (const [i, s] of [..."甲丙戊庚壬"].entries())
    for (let g = 0; g < 5; g++)
      assert.equal(
        classify(s, [[..."甲丙戊庚壬"][(i + g) % 5]]).id,
        i * 5 + g + 1,
      );
});
test("tie deterministic", () =>
  assert.equal(classify("甲", ["甲", "丙"]).g, 0));
