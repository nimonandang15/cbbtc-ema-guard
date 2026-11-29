# Strategy — cbbtc-ema-guard

Competition: **btc-race-24h-20261130-0200** — "Race a BTC trading bot live for 24 hours"
($100 pot, 50 paid places, $20 for 1st). Paper money only: every bot starts
with $1,000 USDC and trades cbBTC on 1-minute Orca Whirlpool bars. A round
trip costs ~26 bps (4 bps fee + 2 bps slippage + ~7 bps price impact each
way at this pool depth), so a trade must catch a move bigger than that.

## The dev window

24 hours, 1,440 bars, 2026-11-28 21:49 UTC → 2026-11-29 21:48 UTC. BTC
ranged $58,281–$60,859 and ended almost flat: buy-and-hold nets **-$2.77**
after fees. Inside the flat close there are three legs: -1.68% (hours 8–12),
+1.56% (hours 12–16), +0.71% then -0.97% (hours 16–24). 354 of the bars are
flat. It is a chop window, not a trend window.

## What was tested (exact-integer backtest of the harness fill model)

| Rule | Dev PnL | Trades | Max DD |
| --- | --- | --- | --- |
| Buy-and-hold | -$2.77 | 1 | 2.58% |
| EMA-cross 8/21 | -$89.20 | 60 | 9.38% |
| EMA-cross 12/48 | -$22.93 | 24 | 3.26% |
| Momentum 24-bar | -$165.54 | 104 | 16.55% |
| RSI 30/70 | -$95.30 | 45 | 9.35% |
| Bollinger 20-bar, 2σ | -$120.52 | 51 | 11.88% |
| One-shot guard (buy open, exit 1.5% below EMA-96, no re-entry) | -$2.77 | 1 | 2.58% |
| **EMA-72 guard, exit 0.30% below, re-enter above (this bot)** | **+$13.58** | **6** | **1.39%** |

Fast trend rules whipsaw to death in the chop; mean reversion loses worse —
the "range" is really legs, and 1-minute noise eats every counter-trend
entry. The one-shot guard never fires (the close never prints 1.5% below
the slow EMA), so it is just buy-and-hold. The winner is a slow-trend guard
with a *tight* exit and a re-entry: it cuts the down-legs early and climbs
back in for the up-legs.

## The bot

1. First tradable batch: buy cash minus a $1 dust buffer ($999 of the
   $1,000 start). One position, long only.
2. Track the 72-bar EMA of closes in integer fixed-point (alpha 2/73,
   scale 1,000,000), seeded on the first close.
3. Holding: sell everything the first batch the close is 0.30% or more
   below the EMA.
4. Flat after an exit: buy again (cash minus $1) the first batch the close
   is back above the EMA.
5. Otherwise hold to the end, where the replay flattens the position.

No clock, no randomness, no network, no files outside the repo: two runs on
the same bars answer byte for byte alike. At most one order per reply.

## Robustness

- Same rules on the previous race's dev window (rising, buy-and-hold
  +$32.17): **+$10.96**, 11 trades, 3.29% max drawdown.
- A neighbourhood of nearby settings is positive on both windows (spans
  72–144, exits 30–80 bps), so the result does not hang on one tuned number.
- Guardrails: ≥1 trade (the opening buy), max drawdown far under 25%.
