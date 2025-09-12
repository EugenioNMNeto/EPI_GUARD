import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'

export default function RequireRole({ children, role }){
  const { user, authLoading } = useAuth()
  const location = useLocation()

  if(authLoading){
    return <div style={{padding:32, color:'#aaa', fontSize:14}}>Verificando sessão...</div>
  }

  if(!user){
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  if(role && user.role !== role){
    return <Navigate to="/inicio" replace />
  }
  return children
}
