export const tradeFormFields = [
  'trade_date', 'trade_time', 'script_name', 'setup_name', 'trade_direction', 'quantity',
  'actual_entry', 'actual_exit', 'stop_loss', 'target_price', 'target_hit', 'stop_loss_hit',
  'rules_followed', 'feeling', 'emotion', 'calm_score', 'greedy_score', 'fearful_score',
  'overconfident_score', 'trade_logic', 'notes',
]

export function getTradeRiskReward(trade) {
  const [entry, stop, target] = [trade.actual_entry, trade.stop_loss, trade.target_price].map(Number)
  if (![entry, stop, target].every(value => Number.isFinite(value) && value > 0) ||
    !['BUY', 'SELL'].includes(trade.trade_direction)) return null
  const side = trade.trade_direction === 'SELL' ? -1 : 1
  const risk = (entry - stop) * side
  const reward = (target - entry) * side
  return risk > 0 && reward > 0 ? `1:${(reward / risk).toFixed(2)}` : null
}
