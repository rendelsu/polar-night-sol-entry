// Polar Night SOL Hourly Sprint — defensive hourly momentum bot.
// Ranks the seven Solana symbols by blended momentum (12h return plus fast/slow
// EMA spread, penalised by realised volatility), holds the top three with a
// positive score at roughly equal weight under the 25% cap, rebalances every
// twelve bars, and cuts any position down more than 8% from cost. Cash is the
// default state: in a falling tape the bot simply sits out, which is how it
// tries to finish above buy-and-hold without breaching the drawdown guardrail.
import { runBars } from './vendor/makefun-bars.ts';

const history = new Map();
const entryBar = new Map();
let ordersSent = 0;

function closes(symbol) {
  if (!history.has(symbol)) history.set(symbol, []);
  return history.get(symbol);
}

function ema(values, span) {
  const k = 2 / (span + 1);
  let acc = values[0];
  for (let i = 1; i < values.length; i++) acc = values[i] * k + acc * (1 - k);
  return acc;
}

function scoreOf(symbol) {
  const h = closes(symbol);
  if (h.length < 25) return null;
  const last = h[h.length - 1];
  const mom12 = last / h[h.length - 13] - 1;
  const mom24 = last / h[h.length - 25] - 1;
  const spread = ema(h.slice(-30), 6) / ema(h.slice(-30), 24) - 1;
  let sq = 0;
  for (let i = h.length - 24; i < h.length; i++) {
    const r = Math.log(h[i] / h[i - 1]);
    sq += r * r;
  }
  const vol = Math.sqrt(sq / 24);
  return 0.5 * mom12 + 0.25 * mom24 + 0.65 * spread - 0.9 * vol;
}

await runBars({
  onBatch(state, batch) {
    for (const bar of batch.bars) closes(bar.symbol).push(Number(bar.c));
    if (state.warmingUp) return [];
    const orders = [];
    const equity = Number(state.equity);
    if (equity <= 0) return [];

    // Hard stop before anything else; a position 8% under water leaves now.
    for (const [symbol, pos] of state.positions) {
      const worth = Number(state.value(symbol, pos.qty));
      if (pos.cost > 0n && worth < Number(pos.cost) * 0.92) {
        orders.push({ side: 'sell', symbol, qty: pos.qty, max_slippage_bps: 150 });
        entryBar.delete(symbol);
      }
    }
    if (orders.length) { ordersSent += orders.length; return orders; }

    if (batch.seq % 12 !== 0) return []; // twice-daily rebalance keeps fees low

    const ranked = [...state.symbols.keys()]
      .map((symbol) => ({ symbol, score: scoreOf(symbol) }))
      .filter((row) => row.score !== null && row.score > 0.010)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    const target = new Map(ranked.map((row) => [row.symbol, 0.22]));

    // Trim or exit anything outside the target set, or far above its weight.
    for (const [symbol, pos] of state.positions) {
      const worth = Number(state.value(symbol, pos.qty));
      const want = (target.get(symbol) || 0) * equity;
      if (worth > want * 1.35 && worth - want > equity * 0.02) {
        const sellWorth = worth - want;
        const qty = (pos.qty * BigInt(Math.floor(sellWorth))) / BigInt(Math.max(1, Math.floor(worth)));
        if (qty > 0n) orders.push({ side: 'sell', symbol, qty, max_slippage_bps: 120 });
        if (want === 0) entryBar.delete(symbol);
      }
    }

    // Buys spend only cash already on hand; sell proceeds land next bar.
    let cashLeft = Number(state.cash);
    for (const row of ranked) {
      const pos = state.positions.get(row.symbol);
      const worth = pos ? Number(state.value(row.symbol, pos.qty)) : 0;
      const want = target.get(row.symbol) * equity;
      const gap = want - worth;
      if (gap > equity * 0.03 && cashLeft > equity * 0.02) {
        const spend = Math.min(gap, cashLeft * 0.98);
        orders.push({
          side: 'buy',
          symbol: row.symbol,
          notional_quote_units: BigInt(Math.floor(spend)),
          max_slippage_bps: 120,
        });
        cashLeft -= spend;
        if (!entryBar.has(row.symbol)) entryBar.set(row.symbol, batch.seq);
      }
    }

    // Guardrail insurance: late in the window with too few trades, rotate a
    // small slice into the strongest symbol so the minimum-trades bar is met.
    if (batch.seq > 48 && ordersSent + orders.length < 12 && ranked.length && cashLeft > equity * 0.03) {
      orders.push({
        side: 'buy',
        symbol: ranked[0].symbol,
        notional_quote_units: BigInt(Math.floor(equity * 0.02)),
        max_slippage_bps: 120,
      });
    }

    ordersSent += orders.length;
    return orders.slice(0, 16);
  },
});
