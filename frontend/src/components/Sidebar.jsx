import React, { useState, useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { FiUser, FiUsers, FiCamera } from 'react-icons/fi'
import { PiHouseSimpleBold } from 'react-icons/pi'
import { RiDashboardLine } from 'react-icons/ri'
import '../styles/sidebar.css'
import { useAuth } from '../auth/AuthProvider'
import { clearAuth } from '../api/api'
// App version from env (define VITE_APP_VERSION in build; fallback hardcoded)
const APP_VERSION = import.meta.env.VITE_APP_VERSION || '0.1.0'

const STORAGE_KEY = 'epi_guard_sidebar_collapsed'

export default function Sidebar(){
  const { pathname } = useLocation()
  const { user, logout: ctxLogout, authLoading } = useAuth()

  const hideOnLogin = pathname === '/' || pathname.startsWith('/login')

  if(hideOnLogin) return null
  if(!user && !authLoading) return null
  // tooltips removidos para modo hover-expand sem redundância

  const [collapsed, setCollapsed] = useState(()=>{
    // sempre inicia colapsado para comportamento hover-expand desejado
    return true
  })
  const asideRef = useRef(null)

  useEffect(()=>{
    window.dispatchEvent(new CustomEvent('sidebar-toggle', { detail:{ collapsed } }))
  },[collapsed])

  function logout(){
    clearAuth();
    ctxLogout();
  }

  function onEnter(){
    if(!collapsed) return
    const shell = document.querySelector('.app-shell')
    shell && shell.classList.add('sidebar-hovering')
  }
  function onLeave(){
    const shell = document.querySelector('.app-shell')
    shell && shell.classList.remove('sidebar-hovering')
  }

  return (
  <aside ref={asideRef} className={`inicio-menu ${collapsed? 'collapsed':''}`} onMouseEnter={onEnter} onMouseLeave={onLeave}>
      <div className="menu-inner">
        <header style={{display:'flex', alignItems:'center', gap:10, padding:'4px 6px 0 6px', minHeight:52}}>
          <img src="/logo3_branco_sem_fundo.png" alt="Logo" style={{width:32, height:'auto', borderRadius:8}} />
          {!collapsed && <strong style={{fontSize:15, letterSpacing:.5}}>EPIGuard</strong>}
        </header>
        <nav style={{flex:1}}>
          {authLoading && (
            <div className="sb-shimmer-group">
              {Array.from({length:5}).map((_,i)=>(
                <div key={i} className="sb-shimmer-item" />
              ))}
            </div>
          )}
          {!authLoading && <>
          <NavLink to="/inicio" className={({isActive})=> isActive? 'active':''} data-label="Início" title="Início">
            <PiHouseSimpleBold className="icon" />
            <span className="label">Início</span>
          </NavLink>
          <NavLink to="/dashboard" className={({isActive})=> isActive? 'active':''} data-label="Dashboard" title="Dashboard">
            <RiDashboardLine className="icon" />
            <span className="label">Dashboard</span>
          </NavLink>
          {user.role !== 'user' && (
            <NavLink to="/cameras" className={({isActive})=> isActive? 'active':''} data-label="Câmeras" title="Câmeras">
              <FiCamera className="icon" />
              <span className="label">Câmeras</span>
            </NavLink>
          )}
          {user.role !== 'user' && (
            <NavLink to="/usuarios" className={({isActive})=> isActive? 'active':''} data-label="Usuários" title="Usuários">
              <FiUser className="icon" />
              <span className="label">Usuários</span>
            </NavLink>
          )}
          {user.role !== 'user' && (
            <NavLink to="/departamentos" className={({isActive})=> isActive? 'active':''} data-label="Departamentos" title="Departamentos">
              <FiUsers className="icon" />
              <span className="label">Departamentos</span>
            </NavLink>
          )}
          </>}
        </nav>
        <footer style={{marginTop:'auto', paddingTop:16, display:'flex', flexDirection:'column', gap:10}}>
          <button onClick={logout} style={{
            background:'linear-gradient(90deg,#1e293b,#0f172a)',
            border:'1px solid rgba(148,163,184,0.18)',
            color:'#e2e8f0',
            padding:'10px 12px',
            borderRadius:8,
            cursor:'pointer',
            fontSize:13,
            display:'flex',
            justifyContent:'center'
          }}>Sair</button>
          <div style={{textAlign: collapsed? 'center':'left', fontSize:11, color:'#64748b'}}>
            v{APP_VERSION}
          </div>
        </footer>
      </div>
      {/* tooltips desativados */}
    </aside>
  )
}
