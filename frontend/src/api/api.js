import axios from 'axios'

const STORAGE_KEY = 'epi_guard_auth'

const api = axios.create({
  baseURL: 'http://127.0.0.1:8000/api/v1',
  timeout: 15000,
})

export function saveAuth(data){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function clearAuth(){
  localStorage.removeItem(STORAGE_KEY)
}

export function getAuth(){
  try{
    const v = localStorage.getItem(STORAGE_KEY)
    return v ? JSON.parse(v) : null
  }catch(e){
    return null
  }
}

// Attach token to requests
api.interceptors.request.use(cfg => {
  try{
    const auth = getAuth()
    if(auth && auth.access_token){
      cfg.headers = cfg.headers || {}
      cfg.headers.Authorization = `Bearer ${auth.access_token}`
    }
  }catch(e){}
  return cfg
})

// Handle 401 responses by clearing auth (components will handle redirect)
api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      clearAuth()
      // Don't redirect here - let RequireAuth handle it when user becomes null
    }
    return Promise.reject(error)
  }
)

export default api
