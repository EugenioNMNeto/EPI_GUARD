import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'

// Garante que não redireciona prematuramente enquanto o estado de auth ainda está carregando
export default function RequireAuth({children}){
  const { user, authLoading } = useAuth()
  const location = useLocation()

  if(authLoading){
    return <div style={{padding:32, color:'#aaa', fontSize:14}}>Verificando sessão...</div>
  }

  if(!user){
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return children
}
