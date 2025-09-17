import React from 'react'
import { FiAlertTriangle } from 'react-icons/fi'

export default function SessionTimeoutModal({ secondsLeft, onExtend, onLogout }){
  return (
    <div style={{position:'fixed',inset:0, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:4000}}>
      <div style={{background:'var(--color-surface,#0f172a)', border:'1px solid rgba(255,255,255,0.08)', padding:'28px 32px', borderRadius:18, width:'min(420px,90%)', boxShadow:'0 10px 40px -8px rgba(0,0,0,0.7)'}}>
        <FiAlertTriangle size={32} color="red" style={{marginBottom: 8}} />
        <h3 style={{marginTop:0, marginBottom:8, color:'var(--color-text-strong,#e2ecf9)'}}>Sessão inativa</h3>
        <p style={{margin:'0 0 18px', lineHeight:1.5, color:'red'}}>Você será desconectado em <strong style={{color:'red'}}>{secondsLeft}s</strong> por inatividade.</p>
      </div>
    </div>
  )
}