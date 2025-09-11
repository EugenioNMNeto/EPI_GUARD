import axios from 'axios'

const STORAGE_KEY = 'epi_guard_auth'

const api = axios.create({
  baseURL: 'http://localhost:8000/api/v1',
  timeout: 5000,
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

export default api
