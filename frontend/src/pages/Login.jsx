import React, {useState, useEffect} from 'react'
import { useNavigate } from 'react-router-dom'
import api, { saveAuth } from '../api/api'
import { useAuth } from '../auth/AuthProvider'
import { formatPhone, isPhone, normalizePhone } from '../utils/phoneFormatter'
import '../styles/login.css'

const BrandLogo = () => (
  <img
    className="brand-img"
    src="/logo3_branco_sem_fundo.png"
    onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/logo3_branco_sem_fundo.png' }}
    alt="EPIGuard"
  />
)

export default function Login(){
  useEffect(()=>{
    // apply decorative background while this component is mounted
    try{
      const imgs = ['/tela_login1.png','/tela_login2.png']
      const pick = imgs[Math.floor(Math.random()*imgs.length)]
      
      // Set the background image dynamically
      document.body.style.setProperty('--login-bg-image', `url('${pick}')`);
      
      // Force a reflow to ensure background is applied
      document.body.offsetHeight;
    }catch(e){
      console.error('Error setting login background:', e);
    }
    return ()=>{
      // cleanup: remove the custom property
      try{ 
        document.body.style.removeProperty('--login-bg-image');
      }catch(e){}
    }
  },[])

  const [loginIdentifier, setLoginIdentifier] = useState('')  // Mudança: email/telefone em um só campo
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { setUser } = useAuth()

  // Função para lidar com mudanças no campo de login
  const handleLoginIdentifierChange = (e) => {
    const value = e.target.value;
    
    // Se contém apenas números ou formatação de telefone, aplica formatação
    const numbersOnly = value.replace(/\D/g, '');
    if (numbersOnly.length > 0 && !value.includes('@')) {
      // Aplica formatação de telefone
      const formatted = formatPhone(value);
      setLoginIdentifier(formatted);
    } else {
      // Para email ou username, sem formatação
      setLoginIdentifier(value);
    }
  };

  const submit = async e => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try{
      // Se for telefone, enviar apenas os números
      let loginValue = loginIdentifier;
      if (isPhone(loginIdentifier)) {
        loginValue = normalizePhone(loginIdentifier);
      }
      
      // Mudança: enviar como JSON com novo schema
      const res = await api.post('/auth/login', {
        login_identifier: loginValue,
        password: password
      })

      saveAuth(res.data)
      setUser({ 
        name: res.data.name,
        username: res.data.username, 
        role: res.data.role 
      })
      navigate('/inicio')
    }catch(err){
      // Melhor tratamento de erros
      let errorMessage = 'Falha ao logar';
      if (err?.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          errorMessage = err.response.data.detail;
        } else if (Array.isArray(err.response.data.detail)) {
          // Se for um array de erros de validação
          errorMessage = err.response.data.detail.map(e => e.msg).join(', ');
        }
      }
      setError(errorMessage)
    }
    finally{ setLoading(false) }
  }

  const disabled = !loginIdentifier || !password || loading

  return (
    <div className="login-grid">
      <section className="login-left">
        <div className="login-left-inner">
          <div className="brand" aria-label="EPIGuard">
            <div className="brand-center">
              <BrandLogo />
            </div>
          </div>
          <div className="headline">
            <h1>Olá, seja bem-vindo!</h1>
            <p>Tecnologia que cuida de quem constrói o futuro.</p>
          </div>
          <form onSubmit={submit} noValidate aria-busy={loading} aria-describedby={error? 'login-error': undefined}>
            <div className="field">
              <label htmlFor="loginIdentifier">E-mail ou Telefone</label>
              <div className="input-wrap">
                <input 
                  id="loginIdentifier" 
                  className={`input ${error && !loginIdentifier ? 'error' : ''}`} 
                  placeholder="Digite seu e-mail ou telefone" 
                  value={loginIdentifier} 
                  onChange={handleLoginIdentifierChange}
                  autoComplete="username" 
                  disabled={loading} 
                />
              </div>
              {error && !loginIdentifier && <span className="error-text">Requerido</span>}
            </div>

            <div className="field">
              <label htmlFor="password">Senha</label>
              <div className="input-wrap">
                <input id="password" className={`input ${error && !password ? 'error' : ''}`} placeholder="Senha" type={show? 'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" disabled={loading} />
                <button type="button" className="suffix-btn" onClick={()=>setShow(s=>!s)} aria-label={show? 'Ocultar senha':'Mostrar senha'} disabled={loading}>
                  {show ? (
                    <svg className="suffix-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" stroke="#E5E7EB" strokeWidth="2"/>
                      <circle cx="12" cy="12" r="3" fill="#E5E7EB"/>
                    </svg>
                  ) : (
                    <svg className="suffix-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
                      <path d="M3 3l18 18" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round"/>
                      <path d="M10.58 10.58A3 3 0 0 0 12 15a3 3 0 0 0 2.83-3.76" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round"/>
                      <path d="M2 12s3.5-7 10-7 10 7 10 7a16.6 16.6 0 0 1-3.22 3.67" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round"/>
                      <path d="M6.62 17.38A16.5 16.5 0 0 1 2 12" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                  )}
                </button>
              </div>
            </div>
            {error && <div id="login-error" className="error-text" role="alert">{error}</div>}

            <button className="btn btn-primary" type="submit" disabled={disabled} aria-live="polite">
              {loading ? <span className="btn-spinner" aria-hidden /> : null}
              <span style={{marginLeft: loading? 8:0}}>Entrar</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}
