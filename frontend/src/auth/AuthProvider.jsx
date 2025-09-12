import React, {createContext, useContext, useState, useEffect, useRef} from 'react'
import SessionTimeoutModal from '../components/SessionTimeoutModal'
import { getAuth, clearAuth } from '../api/api'

const AuthContext = createContext(null)

const LAST_ACTIVITY_KEY = 'epi_guard_last_activity'
const INACTIVITY_MS = 5 * 60 * 1000 // 5 minutes
const WARNING_BEFORE_MS = 30 * 1000 // warn 30s before logout

export function AuthProvider({children}){
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const activityRef = useRef(Date.now())
  const logoutRef = useRef(null)
  const [showWarning, setShowWarning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(0)

  // initialize auth + inactivity window
  useEffect(()=>{
    console.log('AuthProvider initializing...')
    try{
      const a = getAuth()
      console.log('Auth data from storage:', a)
      const last = parseInt(localStorage.getItem(LAST_ACTIVITY_KEY)||'0',10)
      const now = Date.now()
      if(a){
        // if last activity older than timeout, clear session
        if(last && (now - last) > INACTIVITY_MS){
          console.log('Session expired, clearing auth')
          clearAuth()
        }else{
          console.log('Setting user:', { username: a.username, role: a.role })
          setUser({ username: a.username, role: a.role })
          activityRef.current = last || now
          localStorage.setItem(LAST_ACTIVITY_KEY, String(activityRef.current))
        }
      } else {
        console.log('No auth data found')
      }
    }finally{
      console.log('Setting authLoading to false')
      setAuthLoading(false)
    }
  }, [])

  // activity listeners
  useEffect(()=>{
    function touch(){
      const now = Date.now()
      activityRef.current = now
      try{ localStorage.setItem(LAST_ACTIVITY_KEY, String(now)) }catch(e){}
    }
    const evts = ['mousemove','mousedown','keydown','scroll','visibilitychange','click']
    evts.forEach(e=>window.addEventListener(e, touch, { passive:true }))
    return ()=>{ evts.forEach(e=>window.removeEventListener(e, touch)) }
  },[])

  // multi-tab sync (login/logout/activity)
  useEffect(()=>{
    function onStorage(e){
      if(e.key === 'epi_guard_auth'){
        if(e.newValue){
          try{ const a = JSON.parse(e.newValue); setUser(a? { username:a.username, role:a.role }: null) }catch(err){ setUser(null) }
        }else{
          setUser(null)
        }
      }
      if(e.key === LAST_ACTIVITY_KEY && e.newValue){
        const v = parseInt(e.newValue,10)
        if(!Number.isNaN(v)) activityRef.current = v
      }
    }
    window.addEventListener('storage', onStorage)
    return ()=> window.removeEventListener('storage', onStorage)
  },[])

  // inactivity checker + warning modal
  useEffect(()=>{
    function check(){
      if(!user) return
      const now = Date.now()
      const last = activityRef.current
      const elapsed = now - last
      const remaining = INACTIVITY_MS - elapsed
      if(remaining <= 0){
        logout()
        setShowWarning(false)
        return
      }
      if(remaining <= WARNING_BEFORE_MS){
        setShowWarning(true)
        setSecondsLeft(Math.ceil(remaining/1000))
      }else if(showWarning){
        setShowWarning(false)
      }
    }
    logoutRef.current = setInterval(check, 1000) // 1s resolution para countdown
    return ()=>{ if(logoutRef.current) clearInterval(logoutRef.current) }
  },[user, showWarning])

  function extendSession(){
    const now = Date.now()
    activityRef.current = now
    try{ localStorage.setItem(LAST_ACTIVITY_KEY, String(now)) }catch(e){}
    setShowWarning(false)
  }

  function logout(){
    clearAuth()
    try{ localStorage.removeItem(LAST_ACTIVITY_KEY) }catch(e){}
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{user, setUser, logout, authLoading}}>
      {children}
      {showWarning && user && !authLoading && (
        <SessionTimeoutModal secondsLeft={secondsLeft} onExtend={extendSession} onLogout={logout} />
      )}
    </AuthContext.Provider>
  )
}

export function useAuth(){
  return useContext(AuthContext)
}

export default AuthProvider
