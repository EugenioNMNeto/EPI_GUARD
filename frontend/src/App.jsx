import React, { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import './styles/layout.css'
import './styles/sidebar.css'

export default function App(){
  const location = useLocation()
  const hideSidebar = location.pathname === '/' || location.pathname.startsWith('/login')
  const mainRef = useRef(null)

  useEffect(()=>{
    const shell = document.querySelector('.app-shell')
    function applyInitial(){
      try{ const raw = localStorage.getItem('epi_guard_sidebar_collapsed'); if(raw === '1') shell && shell.classList.add('collapsed') }catch(e){}
    }
    applyInitial()
    function onToggle(e){
      const c = e.detail?.collapsed
      if(shell){
        if(c) shell.classList.add('collapsed'); else shell.classList.remove('collapsed')
      }
      if(!mainRef.current) return
      mainRef.current.classList.add('content-animating')
      setTimeout(()=>{ mainRef.current && mainRef.current.classList.remove('content-animating') }, 260)
    }
    window.addEventListener('sidebar-toggle', onToggle)
    return ()=> window.removeEventListener('sidebar-toggle', onToggle)
  },[])

  return (
  <div className={`app-shell ${hideSidebar? 'no-sidebar':''}`}>
      {!hideSidebar && <Sidebar />}
      <main className="app-content" ref={mainRef}>
        <Outlet />
      </main>
    </div>
  )
}
