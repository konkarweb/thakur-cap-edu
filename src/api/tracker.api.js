import api from './axios'

export const getTradingLedger = (params = {}) => api.get('/user/trading_ledger', { params })
export const saveTrade = (payload) => api.post('/user/trading_ledger', payload)
export const deleteTrade = (trade_id) => api.delete('/user/trading_ledger', { params: { trade_id } })

export const getTaskScheduler = (params = {}) => api.get('/user/task_scheduler', { params })
export const getTaskSchedulerAnalytics = (params = {}) => api.get('/user/task_scheduler_analytics', { params })
export const saveSchedulerTask = (payload) => api.post('/user/task_scheduler', { action: 'save_task', ...payload })
export const markSchedulerTask = (payload) => api.post('/user/task_scheduler', { action: 'mark', ...payload })
export const deleteSchedulerTask = (task_id, student_id) => api.post('/user/task_scheduler', { action: 'delete_task', task_id, student_id })
export const reorderSchedulerTasks = (task_ids) => api.post('/user/task_scheduler', { action: 'reorder_tasks', task_ids })
