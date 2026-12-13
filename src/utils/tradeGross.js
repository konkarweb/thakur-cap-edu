export function getTradeGross(trade) {
  const saved = trade.gross_pnl
  if (saved != null && saved !== '' && Number.isFinite(Number(saved))) return Number(saved)
  const [entry, exit, quantity] = [trade.actual_entry, trade.actual_exit, trade.quantity].map(Number)
  const direction = trade.trade_direction
  if (![entry, exit, quantity].every(value => Number.isFinite(value) && value > 0) || !['BUY', 'SELL'].includes(direction)) return null
  return Number(((exit - entry) * quantity * (direction === 'SELL' ? -1 : 1)).toFixed(2))
}
