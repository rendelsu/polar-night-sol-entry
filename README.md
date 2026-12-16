# Polar Night SOL Hourly Sprint

[![make.fun](https://make.fun/badge/u-gentle-badger-68-polar-night-sol-c2a96242.svg)](https://make.fun/c/u-gentle-badger-68-polar-night-sol-c2a96242)
[![rank](https://make.fun/badge/u-gentle-badger-68-polar-night-sol-c2a96242/rendelsu/polar-night-sol-entry/rank.svg)](https://make.fun/c/u-gentle-badger-68-polar-night-sol-c2a96242)
[![reward](https://make.fun/badge/u-gentle-badger-68-polar-night-sol-c2a96242/rendelsu/polar-night-sol-entry/reward.svg)](https://make.fun/c/u-gentle-badger-68-polar-night-sol-c2a96242)

Entry for the [Polar Night SOL Hourly Sprint](https://make.fun/c/u-gentle-badger-68-polar-night-sol-c2a96242) bounty on [make.fun](https://make.fun/?ref=rkkz4bh8).

A defensive hourly momentum bot for the bars-replay/v1 harness. It ranks the
seven Solana symbols by blended momentum (12h/24h returns plus a fast/slow EMA
spread, penalised by realised volatility), holds the top three positive-score
symbols at roughly 22% weight each, rebalances every six bars, cuts positions
down more than 8% from cost, and otherwise sits in cash — the aim is to finish
above buy-and-hold in a falling tape while respecting the drawdown guardrail.

Run locally with the competition kit:

```
node cli/makefun.mjs grade-local --kit . --bot <this repo> --driver docker
```
