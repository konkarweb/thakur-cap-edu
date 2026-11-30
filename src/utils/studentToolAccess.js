export const TRADING_LEDGER = 1
export const TASK_SCHEDULER = 2

export const canUseStudentTool = (user, tool) =>
  user?.role !== 'STUDENT' || Boolean(Number(user.student_tool_access ?? 3) & tool)

export const studentToolOptions = [
  { value: 1, label: 'Trading Ledger only' },
  { value: 2, label: 'Task Scheduler only' },
  { value: 3, label: 'Trading Ledger and Task Scheduler' },
]
