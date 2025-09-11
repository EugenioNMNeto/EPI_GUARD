import React from 'react'   
import { Outlet } from 'react-router-dom'
import Nav from './components/Nav'

export default function App(){
  return (
    <div>
      <Nav />
  <main style={{padding:0}}>
        <Outlet />
      </main>
    </div>
  )
}
