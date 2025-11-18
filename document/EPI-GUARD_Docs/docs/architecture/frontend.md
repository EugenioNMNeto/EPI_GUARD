# Arquitetura do Frontend

O frontend do EPI-GUARD é uma Single Page Application (SPA) construída com React e Vite.

## Estrutura de Diretórios

```
frontend/
├── public/                     # Assets estáticos
├── src/
│   ├── main.jsx               # Ponto de entrada
│   ├── App.jsx                # Componente raiz
│   │
│   ├── api/
│   │   └── api.js             # Cliente HTTP/API
│   │
│   ├── auth/                  # Autenticação
│   │   ├── AuthProvider.jsx  # Context de autenticação
│   │   ├── RequireAuth.jsx   # HOC para rotas protegidas
│   │   └── RequireRole.jsx   # HOC para controle de acesso
│   │
│   ├── components/            # Componentes reutilizáveis
│   │   ├── CameraCard.jsx
│   │   ├── CameraZoomModal.jsx
│   │   ├── Logo.jsx
│   │   ├── Nav.jsx
│   │   ├── PhoneInput.jsx
│   │   ├── SessionTimeoutModal.jsx
│   │   ├── Sidebar.jsx
│   │   ├── Toast.jsx
│   │   └── ToggleSwitch.jsx
│   │
│   ├── hooks/                 # Custom hooks
│   │   └── usePagination.js
│   │
│   ├── pages/                 # Páginas/Views
│   │   ├── Cameras.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Departamentos.jsx
│   │   ├── Inicio.jsx
│   │   ├── Login.jsx
│   │   └── Usuarios.jsx
│   │
│   ├── styles/                # CSS modules
│   │   ├── cameras.css
│   │   ├── common.css
│   │   ├── dashboard.css
│   │   ├── layout.css
│   │   ├── login.css
│   │   ├── sidebar.css
│   │   └── theme.css
│   │
│   └── utils/                 # Utilitários
│       ├── cameraWs.js        # WebSocket helper
│       ├── epiLabels.js       # Labels de EPIs
│       └── phoneFormatter.js  # Formatação de telefone
│
├── index.html
├── package.json
└── vite.config.js
```

## Componentes Principais

### 1. App.jsx - Componente Raiz

```jsx
import { Outlet } from 'react-router-dom'
import Sidebar from './components/Sidebar'

export default function App() {
  const location = useLocation()
  const hideSidebar = location.pathname === '/' || 
                      location.pathname.startsWith('/login')

  return (
    <div className={`app-shell ${hideSidebar ? 'no-sidebar' : ''}`}>
      {!hideSidebar && <Sidebar />}
      <main className="app-content">
        <Outlet />
      </main>
    </div>
  )
}
```

### 2. AuthProvider - Contexto de Autenticação

```jsx
import { createContext, useContext, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

const AuthContext = createContext({})

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(localStorage.getItem('token'))
  const navigate = useNavigate()

  const login = async (credentials) => {
    const response = await api.post('/api/v1/auth/login', credentials)
    const { access_token, ...userData } = response.data
    
    setToken(access_token)
    setUser(userData)
    localStorage.setItem('token', access_token)
    localStorage.setItem('user', JSON.stringify(userData))
    
    navigate('/dashboard')
  }

  const logout = () => {
    setToken(null)
    setUser(null)
    localStorage.clear()
    navigate('/login')
  }

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
```

### 3. RequireAuth - Proteção de Rotas

```jsx
import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthProvider'

export default function RequireAuth({ children }) {
  const { token } = useAuth()
  
  if (!token) {
    return <Navigate to="/login" replace />
  }
  
  return children
}
```

### 4. RequireRole - Controle de Acesso

```jsx
export default function RequireRole({ children, roles }) {
  const { user } = useAuth()
  
  if (!roles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />
  }
  
  return children
}
```

## Páginas

### Login.jsx

```jsx
export default function Login() {
  const [formData, setFormData] = useState({
    login_identifier: '',
    password: ''
  })
  const { login } = useAuth()

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await login(formData)
    } catch (error) {
      showToast('Credenciais inválidas', 'error')
    }
  }

  return (
    <div className="login-container">
      <form onSubmit={handleSubmit}>
        <input 
          type="text" 
          placeholder="Email ou Telefone"
          value={formData.login_identifier}
          onChange={(e) => setFormData({
            ...formData, 
            login_identifier: e.target.value
          })}
        />
        <input 
          type="password" 
          placeholder="Senha"
          value={formData.password}
          onChange={(e) => setFormData({
            ...formData, 
            password: e.target.value
          })}
        />
        <button type="submit">Entrar</button>
      </form>
    </div>
  )
}
```

### Cameras.jsx - Monitoramento de Câmeras

```jsx
export default function Cameras() {
  const [cameras, setCameras] = useState([])
  const [selectedCamera, setSelectedCamera] = useState(null)
  const [wsData, setWsData] = useState({})

  useEffect(() => {
    loadCameras()
  }, [])

  const loadCameras = async () => {
    const response = await api.get('/api/v1/cameras')
    setCameras(response.data)
  }

  const openCameraModal = (camera) => {
    setSelectedCamera(camera)
    // WebSocket é aberto no modal
  }

  return (
    <div className="cameras-page">
      <h1>Câmeras</h1>
      <div className="camera-grid">
        {cameras.map(camera => (
          <CameraCard 
            key={camera.id}
            camera={camera}
            onView={() => openCameraModal(camera)}
          />
        ))}
      </div>
      
      {selectedCamera && (
        <CameraZoomModal 
          camera={selectedCamera}
          onClose={() => setSelectedCamera(null)}
        />
      )}
    </div>
  )
}
```

## Componentes Reutilizáveis

### CameraZoomModal - Modal de Visualização

```jsx
export default function CameraZoomModal({ camera, onClose }) {
  const [frame, setFrame] = useState(null)
  const [detections, setDetections] = useState([])
  const wsRef = useRef(null)

  useEffect(() => {
    // Conecta WebSocket
    const ws = new WebSocket(
      `ws://localhost:8000/api/v1/cameras/ws/${camera.id}`
    )
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      setFrame(data.frame)
      setDetections(data.detections || [])
    }
    
    wsRef.current = ws
    
    return () => {
      ws.close()
    }
  }, [camera.id])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <h2>{camera.name}</h2>
        
        {frame && (
          <img 
            src={`data:image/jpeg;base64,${frame}`}
            alt="Camera feed"
          />
        )}
        
        <div className="detections">
          <h3>Detecções: {detections.length}</h3>
          {detections.map((det, i) => (
            <div key={i}>
              {det.class} ({(det.confidence * 100).toFixed(1)}%)
            </div>
          ))}
        </div>
        
        <button onClick={onClose}>Fechar</button>
      </div>
    </div>
  )
}
```

### Toast - Notificações

```jsx
let toastTimeout = null

export function showToast(message, type = 'info') {
  const event = new CustomEvent('show-toast', {
    detail: { message, type }
  })
  window.dispatchEvent(event)
}

export default function Toast() {
  const [toast, setToast] = useState(null)

  useEffect(() => {
    const handler = (e) => {
      setToast(e.detail)
      clearTimeout(toastTimeout)
      toastTimeout = setTimeout(() => setToast(null), 3000)
    }
    
    window.addEventListener('show-toast', handler)
    return () => window.removeEventListener('show-toast', handler)
  }, [])

  if (!toast) return null

  return (
    <div className={`toast toast-${toast.type}`}>
      {toast.message}
    </div>
  )
}
```

## API Client

### api.js - Cliente HTTP

```javascript
import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
})

// Interceptor para adicionar token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Interceptor para tratar erros
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.clear()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api
```

## WebSocket Helper

### cameraWs.js

```javascript
export function createCameraWebSocket(cameraId, onMessage, onError) {
  const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8000'
  const ws = new WebSocket(`${WS_URL}/api/v1/cameras/ws/${cameraId}`)
  
  ws.onopen = () => {
    console.log(`[WS] Conectado à câmera ${cameraId}`)
  }
  
  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)
      onMessage(data)
    } catch (error) {
      console.error('[WS] Erro ao parsear mensagem:', error)
    }
  }
  
  ws.onerror = (error) => {
    console.error('[WS] Erro:', error)
    onError?.(error)
  }
  
  ws.onclose = () => {
    console.log(`[WS] Desconectado da câmera ${cameraId}`)
  }
  
  return ws
}
```

## Roteamento

### main.jsx - Configuração de Rotas

```jsx
import { BrowserRouter, Routes, Route } from 'react-router-dom'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route element={<App />}>
            <Route path="/" element={<Navigate to="/dashboard" />} />
            
            <Route path="/dashboard" element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            } />
            
            <Route path="/cameras" element={
              <RequireAuth>
                <Cameras />
              </RequireAuth>
            } />
            
            <Route path="/usuarios" element={
              <RequireAuth>
                <RequireRole roles={['admin']}>
                  <Usuarios />
                </RequireRole>
              </RequireAuth>
            } />
            
            <Route path="/departamentos" element={
              <RequireAuth>
                <RequireRole roles={['admin']}>
                  <Departamentos />
                </RequireRole>
              </RequireAuth>
            } />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)
```

## Estilização

O projeto usa CSS puro com variáveis CSS para temas:

### theme.css

```css
:root {
  --primary-color: #3498db;
  --secondary-color: #2ecc71;
  --danger-color: #e74c3c;
  --warning-color: #f39c12;
  
  --bg-primary: #ffffff;
  --bg-secondary: #f8f9fa;
  --text-primary: #2c3e50;
  --text-secondary: #7f8c8d;
  
  --sidebar-width: 260px;
  --sidebar-collapsed-width: 70px;
}

.dark-theme {
  --bg-primary: #1a1a1a;
  --bg-secondary: #2d2d2d;
  --text-primary: #ffffff;
  --text-secondary: #b0b0b0;
}
```

## Build e Deploy

### Desenvolvimento

```bash
npm run dev
```

### Produção

```bash
npm run build
```

Gera arquivos otimizados em `dist/`:
- HTML minificado
- CSS minificado e com hash
- JavaScript minificado e com code splitting
- Assets otimizados

### Configuração Vite

```javascript
// vite.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'terser'
  }
})
```

## Performance

### Otimizações Implementadas

- **Code Splitting**: Lazy loading de rotas
- **Memoization**: React.memo em componentes pesados
- **Debounce**: Em inputs de busca
- **Virtual Scrolling**: Para listas grandes (se necessário)
- **Image Optimization**: Frames de câmera em JPEG base64
- **WebSocket Reuse**: Reutiliza conexões quando possível

## Próximos Passos

- [Estrutura do Banco de Dados](database.md)
- [Documentação da API](../api/overview.md)
