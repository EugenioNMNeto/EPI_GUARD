import React, { useState, useEffect } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { FiCamera, FiMonitor, FiShield, FiUser, FiClock, FiMapPin } from 'react-icons/fi'
import api from '../api/api'
import '../styles/inicio.css'

export default function Inicio(){
  const { user } = useAuth()
  const [cameras, setCameras] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedCamera, setSelectedCamera] = useState(null)
  const [currentTime, setCurrentTime] = useState(new Date())

  // Debug do usuário
  console.log('👤 Dados do usuário:', user)

  // Atualizar horário a cada segundo
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Carregar câmeras
  useEffect(() => {
    if (user) {
      console.log('🚀 Usuário autenticado, carregando câmeras...')
      loadCameras()
    } else {
      console.log('⚠️ Usuário não autenticado')
    }
  }, [user])

  const loadCameras = async () => {
    try {
      setLoading(true)
      console.log('🎥 Carregando câmeras...')
      
      const response = await api.get('/cameras/')
      console.log('📡 Resposta da API:', response.status, response.data)
      
      setCameras(response.data)
      console.log(`📊 ${response.data.length} câmeras carregadas`)
      
      // Selecionar primeira câmera ativa automaticamente
      const activeCamera = response.data.find(camera => camera.is_active)
      if (activeCamera) {
        setSelectedCamera(activeCamera)
        console.log('🎯 Câmera selecionada:', activeCamera.name)
      }
    } catch (error) {
      console.error('❌ Erro ao carregar câmeras:', error)
      if (error.response) {
        console.error('Response status:', error.response.status)
        console.error('Response data:', error.response.data)
      }
    } finally {
      setLoading(false)
    }
  }

  const formatTime = (date) => {
    return date.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  const formatDate = (date) => {
    return date.toLocaleDateString('pt-BR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Bom dia'
    if (hour < 18) return 'Boa tarde'
    return 'Boa noite'
  }

  return (
    <div className="inicio-root">
      <div className="welcome-section">
        <div className="welcome-content">
          <div className="greeting-container">
            <div className="greeting-text">
              <h1 className="greeting-title">
                {getGreeting()}, <span className="user-name">{user?.name || 'Usuário'}</span>!
              </h1>
              <p className="greeting-subtitle">
                Bem-vindo ao sistema de monitoramento EPI Guard
              </p>
            </div>
            <div className="datetime-container">
              <div className="current-time">
                <FiClock className="time-icon" />
                <span className="time-text">{formatTime(currentTime)}</span>
              </div>
              <div className="current-date">
                {formatDate(currentTime)}
              </div>
            </div>
          </div>

          <div className="user-info-card">
            <div className="user-avatar">
              <FiUser size={24} />
            </div>
            <div className="user-details">
              <h3>{user?.name}</h3>
              <p className="user-role">
                <FiShield size={16} />
                {user?.role === 'admin' ? 'Administrador' : 'Usuário'}
              </p>
              <p className="user-email">{user?.email}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="cameras-section">
        <div className="section-header">
          <h2>
            <FiCamera className="section-icon" />
            Câmeras Disponíveis
          </h2>
          <span className="cameras-count">
            {cameras.filter(c => c.is_active).length} de {cameras.length} ativas
          </span>
        </div>

        {loading ? (
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Carregando câmeras...</p>
          </div>
        ) : cameras.length === 0 ? (
          <div className="no-cameras">
            <FiCamera size={48} />
            <h3>Nenhuma câmera encontrada</h3>
            <p>Configure câmeras para começar o monitoramento</p>
          </div>
        ) : (
          <div className="cameras-grid">
            <div className="cameras-list">
              <h3>Lista de Câmeras</h3>
              <div className="cameras-list-container">
                {cameras.map(camera => (
                  <div 
                    key={camera.id} 
                    className={`camera-item ${selectedCamera?.id === camera.id ? 'selected' : ''} ${camera.is_active ? 'active' : 'inactive'}`}
                    onClick={() => setSelectedCamera(camera)}
                  >
                    <div className="camera-info">
                      <div className="camera-name">
                        <FiMonitor size={16} />
                        {camera.name}
                      </div>
                      <div className="camera-location">
                        <FiMapPin size={14} />
                        {camera.location}
                      </div>
                      <div className="camera-status">
                        <span className={`status-indicator ${camera.is_active ? 'active' : 'inactive'}`}></span>
                        {camera.is_active ? 'Ativa' : 'Inativa'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="camera-viewer">
              {selectedCamera ? (
                <div className="camera-display">
                  <div className="camera-header">
                    <h3>{selectedCamera.name}</h3>
                    <span className={`status-badge ${selectedCamera.is_active ? 'active' : 'inactive'}`}>
                      {selectedCamera.is_active ? 'Ao Vivo' : 'Offline'}
                    </span>
                  </div>
                  
                  <div className="camera-stream-container">
                    {selectedCamera.is_active ? (
                      <div className="camera-stream">
                        <img 
                          src={selectedCamera.stream_url} 
                          alt={`Câmera ${selectedCamera.name}`}
                          className="stream-image"
                          onError={(e) => {
                            e.target.style.display = 'none'
                            e.target.nextSibling.style.display = 'flex'
                          }}
                        />
                        <div className="stream-error" style={{display: 'none'}}>
                          <FiCamera size={48} />
                          <p>Erro ao carregar stream</p>
                          <small>Verifique a URL: {selectedCamera.stream_url}</small>
                        </div>
                      </div>
                    ) : (
                      <div className="camera-offline">
                        <FiCamera size={48} />
                        <h4>Câmera Offline</h4>
                        <p>Esta câmera está temporariamente indisponível</p>
                      </div>
                    )}
                  </div>

                  <div className="camera-details">
                    <div className="detail-item">
                      <strong>Localização:</strong> {selectedCamera.location}
                    </div>
                    <div className="detail-item">
                      <strong>Departamento:</strong> {selectedCamera.department?.nome || 'Não atribuído'}
                    </div>
                    <div className="detail-item">
                      <strong>EPIs Monitorados:</strong> 
                      <div className="epi-tags">
                        {selectedCamera.selected_labels?.length > 0 ? 
                          selectedCamera.selected_labels.map(label => (
                            <span key={label} className="epi-tag">{label}</span>
                          )) : 
                          <span className="no-epi">Nenhum EPI configurado</span>
                        }
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="no-camera-selected">
                  <FiMonitor size={64} />
                  <h3>Selecione uma câmera</h3>
                  <p>Clique em uma câmera da lista para visualizá-la</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
