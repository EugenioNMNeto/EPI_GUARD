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
import Departamentos from './pages/Departamentos'
import RequireRole from './auth/RequireRole'
import AuthProvider from './auth/AuthProvider'
import RequireAuth from './auth/RequireAuth'

createRoot(document.getElementById('root')).render(
  
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/" element={<App />}> 
            <Route index element={<Navigate to="/login" replace />} />
            <Route path="login" element={<Login />} />
            <Route path="inicio" element={<RequireAuth><Inicio /></RequireAuth>} />
            <Route path="dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
            <Route path="cameras" element={<RequireAuth><RequireRole role="admin"><Cameras /></RequireRole></RequireAuth>} />
            <Route path="usuarios" element={<RequireAuth><RequireRole role="admin"><Usuarios /></RequireRole></RequireAuth>} />
            <Route path="departamentos" element={<RequireAuth><RequireRole role="admin"><Departamentos /></RequireRole></RequireAuth>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
)
