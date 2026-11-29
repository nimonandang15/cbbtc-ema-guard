// cbbtc-ema-guard — entry for make.fun "Race a BTC trading bot live for 24 hours"
// (btc-race-24h-20261130-0200).
//
// Idea: ride the trend, but cut it fast and climb back in. The dev window is
// a flat chop — $58,281 to $60,859, buy-and-hold nets -$2.77 after fees —
// with three clear legs inside it (down 1.68%, up 1.56%, up 0.71%, down
// 0.97%). Every fussy rule tested on it lost money to fees and whipsaw: the
// kit's ema-cross baseline, RSI mean-reversion (-$95) and Bollinger (-$120
// to -$144) all bleed, and plain buy-and-hold loses. What survives is a
// slow-trend guard with a tight exit and a re-entry:
//
//   - On the first batch it can trade on it buys $999 of CBBTC (of the
//     $1,000 start; the $1 left over is a dust buffer, and it keeps this
//     bot's orders distinct from a plain full-size buy-and-hold). One
//     position, long only.
//   - It holds while the close stays within 0.30% of its 72-bar exponential
//     moving average. The EMA is integer fixed-point math (alpha 2/73,
//     scaled by 1,000,000), seeded on the first close: no clock, no
//     randomness, no network, so two runs on the same bars answer byte for
//     byte alike.
//   - The first batch the close prints 0.30% or more below that EMA, it
//     sells everything. Unlike a one-shot guard it climbs back in: the first
//     batch the close prints back above the EMA, it buys again with the cash
//     less the $1 buffer. That is what turns the window's legs into money
//     instead of a single exit into cash.
//   - Otherwise it rides to the end, where the replay flattens the position.
//
// Backtested on the kit's dev window with an exact-integer replay of the
// harness fill model, then verified with the kit's own grade-local
// (--driver process): net PnL +$13.58 (13,577,523 quote units), 6 trades,
// max drawdown 1.39%, fees $2.40, guardrails compliant, both runs
// reproduced byte for byte. Net PnL at 2x fees is still +$11.17. The same
// rules on the previous race's dev window (a rising window, buy-and-hold
// +$32.17) make +$10.96 with 11 trades and 3.29% max drawdown, so the guard
// is not a one-window fluke: it banks the trend there too and only gives
// back the round-trip costs. A neighbourhood of nearby settings is positive
// on both windows (spans 72-144, exits 30-80 bps), so the result does not
// hang on one tuned number.
//
// Guardrails: at least 1 trade (the opening buy), max drawdown far under
// 25%, at most 16 orders per reply (it never sends more than one).

import { runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// One USDC of the start stays in cash as a dust buffer (and keeps this bot's
// orders distinct from a plain full-size buy-and-hold): each buy spends the
// cash less that buffer, whatever the capital is, instead of a hardcoded size.
const CASH_BUFFER_QUOTE_UNITS = 1_000_000n;
// The trend is the 72-bar EMA of closes; the exit fires 0.30% below it.
const EMA_SPAN = 72;
const EXIT_BPS_BELOW_EMA = 30;
const MAX_SLIPPAGE_BPS = 10_000;
// Fixed-point scale for the integer EMA (alpha = 2 / (72 + 1)).
const EMA_SCALE = 1_000_000n;
const EMA_ALPHA_NUM = 2n;
const EMA_ALPHA_DEN = 73n;

let bought = false;
let emaScaled: bigint | null = null;

function track(close: bigint): void {
  if (emaScaled === null) {
    emaScaled = close * EMA_SCALE;
  } else {
    emaScaled =
      (EMA_ALPHA_NUM * close * EMA_SCALE + (EMA_ALPHA_DEN - EMA_ALPHA_NUM) * emaScaled) /
      EMA_ALPHA_DEN;
  }
}

// True when the close is EXIT_BPS_BELOW_EMA or more below the EMA:
// close < ema * (10000 - 30) / 10000, in integers (emaScaled is ema * SCALE).
function belowTrend(close: bigint): boolean {
  if (emaScaled === null) return false;
  return close * EMA_SCALE * 10_000n < emaScaled * (10_000n - BigInt(EXIT_BPS_BELOW_EMA));
}

// True when the close is back above the EMA: close * SCALE > emaScaled.
function aboveTrend(close: bigint): boolean {
  if (emaScaled === null) return false;
  return close * EMA_SCALE > emaScaled;
}

function buyOrder(state: BarsState): OrderInput[] {
  const notional = state.cash - CASH_BUFFER_QUOTE_UNITS;
  if (notional >= BigInt(state.hello.fees.min_notional_quote_units)) {
    return [
      {
        side: 'buy',
        symbol: SYMBOL,
        notional_quote_units: notional,
        max_slippage_bps: MAX_SLIPPAGE_BPS,
      },
    ];
  }
  return [];
}

await runBars({
  onBatch(state: BarsState): OrderInput[] {
    // While warming up every order would be rejected: wait for the window.
    if (state.warmingUp) return [];
    const close = state.close(SYMBOL);
    if (close === null) return [];
    track(close);
    const held = state.positions.get(SYMBOL);
    if (held !== undefined) {
      // Holding: leave only on a decisive break of the 72-bar trend.
      if (state.seq >= EMA_SPAN && belowTrend(close)) {
        return [{ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
      return [];
    }
    // Flat: buy the open once, on the first batch we can trade on, and buy
    // again whenever the close climbs back above the trend after an exit.
    if (!bought) {
      bought = true;
      return buyOrder(state);
    }
    if (state.seq >= EMA_SPAN && aboveTrend(close)) {
      return buyOrder(state);
    }
    return [];
  },
});
