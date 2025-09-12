import React from 'react'

export default function SessionTimeoutModal({ secondsLeft, onExtend, onLogout }){
  return (
    <div style={{position:'fixed',inset:0, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:4000}}>
      <div style={{background:'var(--color-surface,#0f172a)', border:'1px solid rgba(255,255,255,0.08)', padding:'28px 32px', borderRadius:18, width:'min(420px,90%)', boxShadow:'0 10px 40px -8px rgba(0,0,0,0.7)'}}>
        <h3 style={{marginTop:0, marginBottom:8, color:'var(--color-text-strong,#e2ecf9)'}}>Sessão inativa</h3>
        <p style={{margin:'0 0 18px', lineHeight:1.5, color:'var(--color-text-soft,#b8cde8)'}}>Você será desconectado em <strong style={{color:'#fff'}}>{secondsLeft}s</strong> por inatividade.</p>
        <div style={{display:'flex', gap:12, justifyContent:'flex-end'}}>
          <button onClick={onLogout} style={{background:'linear-gradient(90deg,#1e293b,#0f172a)', border:'1px solid rgba(148,163,184,0.25)', color:'#e2e8f0', padding:'10px 16px', borderRadius:10, cursor:'pointer', fontSize:14}}>Sair agora</button>
          <button onClick={onExtend} style={{background:'linear-gradient(120deg,#2563eb,#1d4ed8)', border:'0', color:'#fff', padding:'10px 18px', borderRadius:10, cursor:'pointer', fontSize:14, fontWeight:500}}>Continuar sessão</button>
        </div>
      </div>
    </div>
  )
}