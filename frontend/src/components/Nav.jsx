import React from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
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
    <nav style={{padding:10, borderBottom:'1px solid rgba(30,58,138,0.12)', display:'flex', alignItems:'center', gap:12, background:'#050507'}}>
      <div style={{flex:1, display:'flex', alignItems:'center', gap:12}}>
        <strong style={{marginRight:10, color:'#dbeafe'}}>Olá, {user.username}</strong>
        <Link to="/inicio" style={{color:'#7fb1ff', textDecoration:'none'}}>Início</Link>
        <Link to="/dashboard" style={{color:'#7fb1ff', textDecoration:'none'}}>Dashboard</Link>
      </div>
      <div>
        <button onClick={logout} style={{marginLeft:10}}>Sair</button>
      </div>
    </nav>
  )
}
