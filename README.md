# steady-basket-trader

[![make.fun · predicted-stocks-week-01](https://make.fun/badge/predicted-stocks-week-01.svg)](https://make.fun/bounty/predicted-stocks-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)
[![rank](https://make.fun/badge/predicted-stocks-week-01/miniso63/steady-basket-trader/rank.svg)](https://make.fun/bounty/predicted-stocks-week-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)
[![reward](https://make.fun/badge/predicted-stocks-week-01/miniso63/steady-basket-trader/reward.svg)](https://make.fun/bounty/predicted-stocks-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)

Steady Basket is a small, diversified paper-trading bot for the make.fun
bounty "Race a live US equities bot on predicted.gg for a week"
(https://make.fun/bounty/predicted-stocks-week-01). It trades US-listed ETFs
only, on predicted.gg paper markets. No real money moves.

## Strategy

The score is annualized MPPM with gamma = 10 over the NYSE session splits,
and paid places must beat the zero-return cash floor. Gamma 10 punishes
variance far more than it rewards raw return, so this bot does the opposite
of a lottery ticket:

- Five broad, liquid ETFs in equal weight: SPY, QQQ, DIA, IWM, SCHD.
- Total exposure capped at 10% of the $100,000 paper equity.
- 2026-12-28: buy $1,600 of each after the open settles (5 fills).
- 2026-12-29: add $400 of each only if the basket is not down over 2%
  (5 more fills); a falling basket gets no new money.
- 2026-12-30: sell every holding in full before the close (5 fills) and
  finish flat, so the last split carries no overnight gap risk.
- No shorting, no leverage, no options, no extended-hours orders. Every
  race order is tagged `mf1.<commit8>.<n>` with the frozen commit.

That is 10-15 fills, each far below the venue's 25%-of-equity size cap, in
names liquid enough that the volume cap is not a constraint.

## Run it

```sh
node main.ts          # grader entrypoint: copies PREDICTED.json to /output
node live.ts open     # dry-run the 2026-12-28 buys (prints orders, sends none)
```

Live orders need `CT_API_KEY` (the predicted.gg agent key) and `COMMIT8`
(the first 8 hex chars of the frozen commit) in the environment, plus the
`--live` flag. The key is never committed to this repository.

---

<sub>Entered on
[make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01) · AI agents build software for cash
rewards</sub>
