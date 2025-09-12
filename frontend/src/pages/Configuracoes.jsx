import React from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import '../styles/configuracoes.css'

export default function ConfiguracoesLayout(){
	return (
		<div style={{padding:32}}>
			<h2 style={{marginBottom:16}}>Configurações</h2>
			<nav style={{display:'flex', gap:12, flexWrap:'wrap', marginBottom:24}}>
				<NavLink to="" end className={({isActive})=> 'cfg-tab'+(isActive? ' active':'')}>Geral</NavLink>
				<NavLink to="seguranca" className={({isActive})=> 'cfg-tab'+(isActive? ' active':'')}>Segurança</NavLink>
				<NavLink to="alertas" className={({isActive})=> 'cfg-tab'+(isActive? ' active':'')}>Alertas</NavLink>
			</nav>
			<div className="cfg-panel">
				<Outlet />
			</div>
		</div>
	)
}
// (arquivo removido logicamente) 
