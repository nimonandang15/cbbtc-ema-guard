# cbbtc-ema-guard

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/nimonandang15/cbbtc-ema-guard/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/nimonandang15/cbbtc-ema-guard/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

A BTC trading bot for make.fun's 24-hour cbBTC race: buy the open, ride the 72-bar EMA trend, cut fast on a break, climb back in when the trend returns. It buys $999 of CBBTC on the first tradable minute, holds while the close stays within 0.30% of its 72-bar EMA, sells everything the first minute the close prints 0.30% or more below that EMA, and buys again the first minute the close prints back above the EMA. No leverage, no shorts — simulation only, no real money.

## Strategy

See [STRATEGY.md](STRATEGY.md). Backtested on the kit's dev window with an exact-integer replay of the harness fill model: net PnL **+$13.58**, 6 trades, max drawdown 1.39% (buy-and-hold nets -$2.77 there). Same rules on the previous race's dev window: +$10.96, 11 trades, 3.29% max drawdown.

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1 on stdin/stdout (Node 22, standard library only). Grade it locally with the kit:

```sh
node cli/makefun.mjs grade-local --kit <kit-dir> --bot . --driver process
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=0h2zmzc4&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>
