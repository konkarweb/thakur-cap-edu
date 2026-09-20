import api from './axios'

export const getDropdownOptions = (group = '') => api.get('/user/dropdown_options', { params: group ? { group } : {} })
export const saveDropdownOptions = (group, options) => api.post('/user/dropdown_options', { group, options })
