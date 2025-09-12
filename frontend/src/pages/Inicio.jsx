import React from 'react'
import { useAuth } from '../auth/AuthProvider'
import '../styles/inicio.css'

export default function Inicio(){
  const { user } = useAuth()
  const role = user?.role || 'user'

  return (
    <div className="inicio-root">
      <section className="inicio-content">
        <div className="content-inner">
          <h2>Bem-vindo {user?.name}</h2>
        </div>
      </section>
    </div>
  )
}
