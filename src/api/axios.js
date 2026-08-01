import axios from 'axios'
import { API_BASE_URL } from '../config/urls'

const api = axios.create({
  baseURL: API_BASE_URL,
})

// Attach Basic Auth automatically
api.interceptors.request.use((config) => {
  const auth = JSON.parse(localStorage.getItem('auth'))

  if (auth?.email && auth?.password) {
    config.auth = {
      username: auth.email,
      password: auth.password,
    }
  }

  return config
})

export default api
