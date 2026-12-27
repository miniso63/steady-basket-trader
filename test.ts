// Steady Basket plan checks. Run: node test.ts
import assert from "node:assert";
import {
  BASKET,
  DAY_ONE_NOTIONAL_USD,
  DAY_TWO_ADD_USD,
  MAX_EXPOSURE_USD,
  racePlan,
  validatePlan,
} from "./main.ts";

const plan = racePlan();
validatePlan(plan);

assert.equal(plan.length, 15, "5 buys + 5 adds + 5 exits");
assert.equal(
  plan.filter((o) => o.session !== "2026-12-29").length,
  10,
  "10 guaranteed fills even if day-two adds are skipped",
);
const buyTotal = plan
  .filter((o) => o.side === "buy")
  .reduce((sum, o) => sum + (o.notionalUsd ?? 0), 0);
assert.equal(
  buyTotal,
  BASKET.length * (DAY_ONE_NOTIONAL_USD + DAY_TWO_ADD_USD),
);
assert.ok(buyTotal <= MAX_EXPOSURE_USD, "inside the 10% exposure cap");
assert.ok(
  plan.every((o) => (BASKET as readonly string[]).includes(o.symbol)),
  "basket symbols only",
);
assert.ok(
  plan.filter((o) => o.side === "sell").every((o) => o.notionalUsd === null),
  "exits sell the full holding",
);
assert.throws(
  () =>
    validatePlan([
      {
        session: "2026-12-28",
        symbol: "SPY",
        side: "buy",
        notionalUsd: MAX_EXPOSURE_USD + 1,
        note: "over cap",
      },
    ]),
  /exceed cap/,
);

console.log("all plan checks passed");
