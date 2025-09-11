;(function(){
  try{
    const imgs = ['/tela_login1.png','/tela_login2.png']
    const pick = imgs[Math.floor(Math.random()*imgs.length)]
    document.documentElement && document.documentElement.style && (document.documentElement.style.backgroundImage = getComputedStyle(document.documentElement).backgroundImage);
    const gradient = `linear-gradient(100deg, rgba(10,10,11,0.98) 0%, rgba(10,10,11,0.92) 30%, rgba(10,10,11,0.78) 60%, rgba(10,10,11,0.45) 85%, rgba(10,10,11,0.18) 100%)`;
    document.body.style.backgroundImage = `${gradient}, url('${pick}')`;
    document.body.style.backgroundSize = '100% 100%, cover';
    document.body.style.backgroundPosition = '0 0, center';
    document.body.style.backgroundRepeat = 'no-repeat, no-repeat';
  }catch(e){
  }
})()

import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from './App'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import AuthProvider from './auth/AuthProvider'
import RequireAuth from './auth/RequireAuth'

createRoot(document.getElementById('root')).render(
  
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<App />}> 
            <Route index element={<Login />} />
            <Route path="dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
)
