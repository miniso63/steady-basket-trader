// Steady Basket — live paper-trading runner for predicted.gg.
// Dry-run by default: pass --live to place orders. The API key comes from the
// CT_API_KEY environment variable and is never printed or committed.
// Every race order is tagged mf1.<commit8>.<n> as the bounty requires.

import { BASKET, DAY_ONE_NOTIONAL_USD, DAY_TWO_ADD_USD } from "./main.ts";

const API = "https://predicted.gg";

interface OrderBody {
  client_order_id: string;
  symbol: string;
  asset_class: "stock";
  side: "buy" | "sell";
  qty?: string;
  notional?: string;
  type: "market";
  time_in_force: "day";
}

function tag(commit8: string, n: number): string {
  if (!/^[0-9a-f]{8}$/.test(commit8)) {
    throw new Error("COMMIT8 must be the first 8 hex chars of the frozen commit");
  }
  return `mf1.${commit8}.${n}`;
}

async function placeOrder(body: OrderBody, live: boolean): Promise<unknown> {
  if (!live) {
    console.log("dry-run", JSON.stringify(body));
    return { dryRun: true };
  }
  const key = process.env.CT_API_KEY;
  if (!key) throw new Error("CT_API_KEY is not set");
  const res = await fetch(`${API}/v1/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data: unknown = await res.json();
  if (!res.ok) {
    throw new Error(`order refused (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

async function positions(live: boolean): Promise<Map<string, string>> {
  const held = new Map<string, string>();
  if (!live) return held;
  const key = process.env.CT_API_KEY;
  if (!key) throw new Error("CT_API_KEY is not set");
  const res = await fetch(`${API}/v1/positions`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`positions failed (${res.status})`);
  const data = (await res.json()) as {
    positions?: Array<{ symbol: string; qty: string }>;
  };
  for (const p of data.positions ?? []) held.set(p.symbol, p.qty);
  return held;
}

// session: "open" (2026-12-28 buys), "add" (2026-12-29 small adds),
// "exit" (2026-12-30 sell every holding in full).
// startN keeps client_order_id numbering unique across sessions.
export async function runSession(
  session: "open" | "add" | "exit",
  commit8: string,
  startN: number,
  live: boolean,
): Promise<number> {
  let n = startN;
  if (session === "exit") {
    const held = await positions(live);
    for (const symbol of BASKET) {
      const qty = held.get(symbol);
      if (!qty && live) {
        console.log(`skip ${symbol}: no holding`);
        continue;
      }
      await placeOrder(
        {
          client_order_id: tag(commit8, n++),
          symbol,
          asset_class: "stock",
          side: "sell",
          qty: qty ?? "0",
          type: "market",
          time_in_force: "day",
        },
        live,
      );
    }
    return n;
  }
  const notional =
    session === "open" ? DAY_ONE_NOTIONAL_USD : DAY_TWO_ADD_USD;
  for (const symbol of BASKET) {
    await placeOrder(
      {
        client_order_id: tag(commit8, n++),
        symbol,
        asset_class: "stock",
        side: "buy",
        notional: String(notional),
        type: "market",
        time_in_force: "day",
      },
      live,
    );
  }
  return n;
}

if (process.argv[1]?.endsWith("live.ts")) {
  const session = process.argv[2] as "open" | "add" | "exit";
  const commit8 = process.env.COMMIT8 ?? "00000000";
  const startN = Number(process.env.START_N ?? "1");
  const live = process.argv.includes("--live");
  runSession(session, commit8, startN, live)
    .then((next) => console.log(`next n: ${next}`))
    .catch((err: Error) => {
      console.error(err.message);
      process.exit(1);
    });
}
