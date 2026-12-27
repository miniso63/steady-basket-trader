// Steady Basket — entrypoint for make.fun predicted-stocks-week-01.
// The grader sandbox runs offline with no secrets: this file only copies the
// bind receipt (PREDICTED.json) to /output and prints the fixed race plan.
// Live paper orders are placed separately by live.ts during NYSE sessions.

import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const TITLE = "Steady Basket";

// Five broad, liquid US-listed ETFs, equal weight. Total exposure is capped
// at 10% of the $100,000 paper equity: MPPM(gamma=10) punishes variance far
// more than it rewards raw return, so the basket stays small and diversified
// instead of chasing a lottery move in one name.
export const BASKET = ["SPY", "QQQ", "DIA", "IWM", "SCHD"] as const;
export const DAY_ONE_NOTIONAL_USD = 1600; // per symbol, 2026-12-28
export const DAY_TWO_ADD_USD = 400; // per symbol, 2026-12-29, if not down >2%
export const MAX_EXPOSURE_USD = 10000; // 10% of paper equity, hard cap

export interface PlannedOrder {
  session: string;
  symbol: string;
  side: "buy" | "sell";
  notionalUsd: number | null; // null on the exit: sell the full holding
  note: string;
}

export function racePlan(): PlannedOrder[] {
  const plan: PlannedOrder[] = [];
  for (const symbol of BASKET) {
    plan.push({
      session: "2026-12-28",
      symbol,
      side: "buy",
      notionalUsd: DAY_ONE_NOTIONAL_USD,
      note: "open equal-weight basket after the opening auction settles",
    });
  }
  for (const symbol of BASKET) {
    plan.push({
      session: "2026-12-29",
      symbol,
      side: "buy",
      notionalUsd: DAY_TWO_ADD_USD,
      note: "small add only if the basket is not down more than 2%",
    });
  }
  for (const symbol of BASKET) {
    plan.push({
      session: "2026-12-30",
      symbol,
      side: "sell",
      notionalUsd: null,
      note: "exit the full holding before the close; finish flat",
    });
  }
  return plan;
}

// Guardrails checked before anything trades: the plan must stay inside the
// exposure cap, touch only basket symbols, and plan enough fills (>=10 even
// if the day-two adds are skipped: 5 buys + 5 exits).
export function validatePlan(plan: PlannedOrder[] = racePlan()): void {
  const buyTotal = plan
    .filter((o) => o.side === "buy")
    .reduce((sum, o) => sum + (o.notionalUsd ?? 0), 0);
  if (buyTotal > MAX_EXPOSURE_USD) {
    throw new Error(`planned buys $${buyTotal} exceed cap $${MAX_EXPOSURE_USD}`);
  }
  for (const order of plan) {
    if (!(BASKET as readonly string[]).includes(order.symbol)) {
      throw new Error(`symbol ${order.symbol} is outside the basket`);
    }
  }
  const guaranteedFills = plan.filter(
    (o) => o.session !== "2026-12-29",
  ).length;
  if (guaranteedFills < 10) {
    throw new Error(`only ${guaranteedFills} guaranteed fills, need >= 10`);
  }
}

function main(): void {
  validatePlan();
  const here = dirname(fileURLToPath(import.meta.url));
  const bindPath = join(here, "PREDICTED.json");
  const bind = JSON.parse(readFileSync(bindPath, "utf8")) as {
    handle?: string;
  };
  if (!bind.handle) {
    throw new Error("PREDICTED.json is missing its agent handle");
  }
  mkdirSync("/output", { recursive: true });
  copyFileSync(bindPath, "/output/PREDICTED.json");
  console.log(`${TITLE}: bound agent ${bind.handle}`);
  for (const order of racePlan()) {
    const size =
      order.notionalUsd === null ? "full holding" : `$${order.notionalUsd}`;
    console.log(
      `${order.session} ${order.side} ${order.symbol} ${size} — ${order.note}`,
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
