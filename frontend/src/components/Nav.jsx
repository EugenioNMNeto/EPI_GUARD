import React from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { clearAuth } from '../api/api'
import { useAuth } from '../auth/AuthProvider'

export default function Nav(){
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, logout: ctxLogout } = useAuth()

  function logout(){
    clearAuth()
    ctxLogout()
    navigate('/')
  }

  const hideOnLogin = pathname === '/' || pathname.startsWith('/login')
  if(hideOnLogin) return null
  if(!user) return null

  return (
    <nav style={{padding:10, borderBottom:'1px solid #2b2f36'}}>
      <span>Olá, {user.username}</span>
      <button onClick={logout} style={{marginLeft:10}}>Sair</button>
    </nav>
  )
}
