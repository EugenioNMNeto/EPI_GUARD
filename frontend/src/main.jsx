// Background for login is applied inside the Login component to ensure it appears only on /login

import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import App from './App'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Inicio from './pages/Inicio'
import Cameras from './pages/Cameras'
import Usuarios from './pages/Usuarios'
import RequireRole from './auth/RequireRole'
import ConfiguracoesLayout from './pages/Configuracoes'
import Geral from './pages/configuracoes/Geral'
import Seguranca from './pages/configuracoes/Seguranca'
import Alertas from './pages/configuracoes/Alertas'
import AuthProvider from './auth/AuthProvider'
import RequireAuth from './auth/RequireAuth'

createRoot(document.getElementById('root')).render(
  
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<App />}> 
            <Route index element={<Navigate to="/login" replace />} />
            <Route path="login" element={<Login />} />
            <Route path="inicio" element={<RequireAuth><Inicio /></RequireAuth>} />
            <Route path="dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
            <Route path="cameras" element={<RequireAuth><Cameras /></RequireAuth>} />
            <Route path="usuarios" element={<RequireAuth><RequireRole role="admin"><Usuarios /></RequireRole></RequireAuth>} />
            <Route path="configuracoes" element={<RequireAuth><RequireRole role="admin"><ConfiguracoesLayout /></RequireRole></RequireAuth>}>
              <Route index element={<Geral />} />
              <Route path="seguranca" element={<Seguranca />} />
              <Route path="alertas" element={<Alertas />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
)
