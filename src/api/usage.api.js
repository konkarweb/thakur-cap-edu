import api from './axios'

export const recordLmsUsage = signal => api.post('/user/lms_usage', null, { signal, timeout: 10000 })
export const getLmsUsage = (params, signal) => api.get('/user/lms_usage', { params, signal, timeout: 15000 })
