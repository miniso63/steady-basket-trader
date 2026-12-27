// Steady Basket — bind-by-receipt helper for predicted-stocks-week-01.
// Places one far-below-touch resting limit order whose client_order_id is the
// deterministic make.fun bind nonce, then writes PREDICTED.json as
// { handle, order, receipt } for the repository root.
//
// The resting order is BTC-USD at $1: crypto trades 24/7 so the bind can be
// placed on a weekend, and at $1 it will never fill, so the agent's fills
// stay 100% stocks as the bounty requires.
//
// Usage (key and ids come from the environment, never from the repo):
//   CT_API_KEY=... AGENT_HANDLE=... AGENT_ID=... MAKEFUN_ACCOUNT_ID=... \
//     node bind.ts --live
// Without --live it only prints the nonce and the order it would place.

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const SLUG = "predicted-stocks-week-01";
const API = "https://predicted.gg";

// RFC 4648 base32, lowercase, unpadded.
export function base32Lower(bytes: Buffer): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}

export function bindNonce(makefunAccountId: string, agentId: string): string {
  const digest = createHash("sha256")
    .update(`makefun predicted bind v1\n${SLUG}\n${makefunAccountId}\n${agentId}`)
    .digest();
  // The nonce carries 40 base32 chars = 200 bits, so the digest is
  // truncated to its first 25 bytes before encoding.
  return `mf1:${base32Lower(digest.subarray(0, 25))}`;
}

export function bindOrder(nonce: string) {
  return {
    client_order_id: nonce,
    symbol: "BTC-USD",
    asset_class: "crypto",
    side: "buy",
    qty: "0.0001",
    type: "limit",
    limit_price: "1",
    time_in_force: "gtc",
    // The venue hashes the order with this default filled in, so the
    // committed order must carry it for the receipt body_hash to verify.
    extended_hours: false,
  } as const;
}

async function main(): Promise<void> {
  const handle = process.env.AGENT_HANDLE;
  const agentId = process.env.AGENT_ID;
  const accountId = process.env.MAKEFUN_ACCOUNT_ID;
  if (!handle || !agentId || !accountId) {
    throw new Error("set AGENT_HANDLE, AGENT_ID and MAKEFUN_ACCOUNT_ID");
  }
  const nonce = bindNonce(accountId, agentId);
  const order = bindOrder(nonce);
  console.log(`handle ${handle}`);
  console.log(`nonce ${nonce}`);
  if (!process.argv.includes("--live")) {
    console.log("dry-run order", JSON.stringify(order));
    return;
  }
  const key = process.env.CT_API_KEY;
  if (!key) throw new Error("CT_API_KEY is not set");
  const res = await fetch(`${API}/v1/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(order),
  });
  const data = (await res.json()) as {
    order?: unknown;
    receipt?: unknown;
  };
  if (!res.ok || !data.order || !data.receipt) {
    throw new Error(`bind order refused (${res.status})`);
  }
  // Commit the order request (not the venue's accepted-order echo): the
  // receipt body_hash is sha256 of the canonical request JSON.
  writeFileSync(
    "PREDICTED.json",
    JSON.stringify({ handle, order, receipt: data.receipt }, null, 2) + "\n",
  );
  console.log("wrote PREDICTED.json");
}

if (process.argv[1]?.endsWith("bind.ts")) {
  main().catch((err: Error) => {
    console.error(err.message);
    process.exit(1);
  });
}
