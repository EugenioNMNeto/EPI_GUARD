import React, {createContext, useContext, useState, useEffect} from 'react'
import { getAuth, clearAuth } from '../api/api'

const AuthContext = createContext(null)

export function AuthProvider({children}){
  const [user, setUser] = useState(null)

  useEffect(()=>{
    const a = getAuth()
    if(a){
      setUser({ username: a.username, role: a.role })
    }
  }, [])

  function logout(){
    clearAuth()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{user, setUser, logout}}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(){
  return useContext(AuthContext)
}

export default AuthProvider
