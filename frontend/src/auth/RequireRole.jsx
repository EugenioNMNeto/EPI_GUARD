import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'

export default function RequireRole({ children, role }){
  const { user, authLoading } = useAuth()
  const location = useLocation()

  console.log('RequireRole check:', { user, authLoading, role, currentPath: location.pathname })

  if(authLoading){
    console.log('Auth loading, showing loading message')
    return <div style={{padding:32, color:'#aaa', fontSize:14}}>Verificando sessão...</div>
  }

  if(!user){
    console.log('No user, redirecting to login')
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  if(role && user.role !== role){
    console.log('User role does not match required role, redirecting to inicio')
    return <Navigate to="/inicio" replace />
  }
  
  console.log('Role check passed, rendering children')
  return children
}
