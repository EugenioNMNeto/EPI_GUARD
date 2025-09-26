import React, { useState, useEffect, useRef } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { FiCamera, FiMonitor, FiShield, FiUser, FiClock, FiMapPin, FiCheckCircle, FiAlertCircle } from 'react-icons/fi'
import api from '../api/api'
import '../styles/inicio.css'
import { translateLabel } from '../utils/epiLabels'

export default function Inicio(){
  const { user } = useAuth()
  const [cameras, setCameras] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedCamera, setSelectedCamera] = useState(null)
  const [currentTime, setCurrentTime] = useState(new Date())
  const [detectionStatus, setDetectionStatus] = useState({ 
    isDetecting: false, 
    newCamerasFound: 0, 
    lastDetection: null,
    permissionRequested: false,
    permissionDenied: false
  })

  const videoRef = useRef(null)
  const [cameraStream, setCameraStream] = useState(null)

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
      detectAndRegisterCameras()
    } else {
      console.log('⚠️ Usuário não autenticado')
    }
  }, [user])

  // Gerenciar stream da câmera selecionada
  useEffect(() => {
    if (!selectedCamera) {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop())
        setCameraStream(null)
      }
      return
    }

    if (selectedCamera.stream_url.startsWith('device:')) {
      const deviceId = selectedCamera.stream_url.substring(7) // remove 'device:'
      navigator.mediaDevices.getUserMedia({
        video: { 
          deviceId: { ideal: deviceId },
          width: { ideal: 640 },
          height: { ideal: 480 }
        }
      }).then(stream => {
        setCameraStream(stream)
      }).catch(err => {
        console.error('Erro ao acessar câmera:', err)
        setCameraStream(null)
      })
    }
  }, [selectedCamera])

  // Atualizar video element com o stream
  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream
    }
  }, [cameraStream])

  // Cleanup do stream ao desmontar
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop())
      }
    }
  }, [cameraStream])

  // Detectar câmeras disponíveis no dispositivo
  const detectAvailableCameras = async () => {
    try {
      console.log('🔍 Detectando câmeras disponíveis...')
      
      // Verificar se o navegador suporta getUserMedia
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        console.log('⚠️ API de mídia não suportada pelo navegador')
        return []
      }

      // Primeiro, tentar enumerar dispositivos sem permissão (labels limitados)
      let devices = await navigator.mediaDevices.enumerateDevices()
      let videoDevices = devices.filter(device => device.kind === 'videoinput')
      
      // Se encontrar dispositivos mas sem labels, solicitar permissão
      if (videoDevices.length > 0 && !videoDevices[0].label) {
        console.log('📹 Câmeras detectadas, solicitando permissão para detalhes...')
        
        setDetectionStatus(prev => ({ ...prev, permissionRequested: true }))
        
        try {
          // Solicitar permissão temporariamente
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
              width: 320, 
              height: 240 
            } 
          })
          
          // Parar o stream imediatamente
          stream.getTracks().forEach(track => track.stop())
          
          // Re-enumerar com labels completos
          devices = await navigator.mediaDevices.enumerateDevices()
          videoDevices = devices.filter(device => device.kind === 'videoinput')
          
          setDetectionStatus(prev => ({ ...prev, permissionRequested: false }))
          
        } catch (permissionError) {
          console.log('⚠️ Permissão de câmera negada pelo usuário')
          
          setDetectionStatus(prev => ({ 
            ...prev, 
            permissionRequested: false, 
            permissionDenied: true 
          }))
          
          // Mesmo sem permissão, podemos registrar câmeras genéricas
          return videoDevices.map((device, index) => ({
            deviceId: device.deviceId,
            label: `Câmera ${index + 1}`,
            groupId: device.groupId,
            hasPermission: false
          }))
        }
      }
      
      console.log(`📹 ${videoDevices.length} câmeras detectadas:`, videoDevices)
      
      return videoDevices.map(device => ({
        deviceId: device.deviceId,
        label: device.label || `Câmera ${device.deviceId.substring(0, 8)}`,
        groupId: device.groupId,
        hasPermission: true
      }))
    } catch (error) {
      console.error('❌ Erro ao detectar câmeras:', error)
      return []
    }
  }

  // Registrar câmera no backend
  const registerCamera = async (detectedCamera, index) => {
    try {
      const cameraData = {
        name: detectedCamera.label || `Webcam ${index + 1}`,
        location: 'Local',
        stream_url: `device:${detectedCamera.deviceId}`,
        department_id: null,
        selected_labels: ['person', 'helmet', 'safety-vest', 'gloves'],
        is_active: true
      }

      console.log('📝 Registrando câmera:', cameraData.name)
      
      const response = await api.post('/cameras/', cameraData)
      console.log('✅ Câmera registrada com sucesso:', response.data)
      
      return response.data
    } catch (error) {
      console.error('❌ Erro ao registrar câmera:', error)
      return null
    }
  }

  // Detectar e registrar câmeras automaticamente
  const detectAndRegisterCameras = async () => {
    try {
      setLoading(true)
      setDetectionStatus(prev => ({ 
        ...prev, 
        isDetecting: true, 
        permissionDenied: false 
      }))
      console.log('🎬 Iniciando detecção e registro de câmeras...')

      // Primeiro, carregar câmeras existentes
      const existingResponse = await api.get('/cameras/')
      const existingCameras = existingResponse.data
      console.log(`📊 ${existingCameras.length} câmeras já registradas`)

      // Detectar câmeras disponíveis
      const availableCameras = await detectAvailableCameras()
      
      if (availableCameras.length === 0) {
        console.log('📷 Nenhuma câmera disponível detectada')
        setCameras(existingCameras)
        setDetectionStatus(prev => ({ 
          ...prev, 
          isDetecting: false, 
          lastDetection: new Date() 
        }))
        return
      }

      // Verificar quais câmeras são novas
      const newCameras = []
      for (let i = 0; i < availableCameras.length; i++) {
        const camera = availableCameras[i]
        const streamUrl = `device:${camera.deviceId}`
        
        // Verificar se já existe uma câmera com este stream_url
        const alreadyExists = existingCameras.some(existing => 
          existing.stream_url === streamUrl
        )
        
        if (!alreadyExists) {
          console.log(`🆕 Nova câmera detectada: ${camera.label}`)
          const registered = await registerCamera(camera, i)
          if (registered) {
            newCameras.push(registered)
          }
        } else {
          console.log(`✅ Câmera já registrada: ${camera.label}`)
        }
      }

      // Recarregar lista final
      const finalResponse = await api.get('/cameras/')
      setCameras(finalResponse.data)
      
      setDetectionStatus({
        isDetecting: false,
        newCamerasFound: newCameras.length,
        lastDetection: new Date()
      })

      if (newCameras.length > 0) {
        console.log(`🎉 ${newCameras.length} novas câmeras registradas!`)
        
        // Esconder notificação de sucesso após 5 segundos
        setTimeout(() => {
          setDetectionStatus(prev => ({ ...prev, newCamerasFound: 0 }))
        }, 5000)
      }

      // Selecionar primeira câmera ativa
      const activeCamera = finalResponse.data.find(camera => camera.is_active)
      if (activeCamera) {
        setSelectedCamera(activeCamera)
        console.log('🎯 Câmera selecionada:', activeCamera.name)
      }

    } catch (error) {
      console.error('❌ Erro no processo de detecção:', error)
      setDetectionStatus(prev => ({ 
        ...prev, 
        isDetecting: false, 
        lastDetection: new Date() 
      }))
    } finally {
      setLoading(false)
    }
  }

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
                Boa noite, seja bem-vindo ao EPIGuard!
              </h1>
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
          <div className="cameras-status">
            <span className="cameras-count">
              {cameras.filter(c => c.is_active).length} de {cameras.length} ativas
            </span>
            {detectionStatus.permissionRequested && (
              <span className="detection-status permission">
                <div className="loading-spinner-small"></div>
                Aguardando permissão de câmera...
              </span>
            )}
            {detectionStatus.isDetecting && !detectionStatus.permissionRequested && (
              <span className="detection-status detecting">
                <div className="loading-spinner-small"></div>
                Detectando câmeras...
              </span>
            )}
            {!detectionStatus.isDetecting && detectionStatus.newCamerasFound > 0 && (
              <span className="detection-status success">
                <FiCheckCircle size={14} />
                {detectionStatus.newCamerasFound} nova(s) câmera(s) encontrada(s)!
              </span>
            )}
            {detectionStatus.permissionDenied && (
              <span className="detection-status warning">
                <FiAlertCircle size={14} />
                Permissão de câmera negada
              </span>
            )}
          </div>
        </div>

        {loading ? (
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Carregando câmeras...</p>
          </div>
        ) : detectionStatus.permissionDenied ? (
          <div className="permission-denied-container">
            <FiCamera size={48} />
            <h3>Permissão de câmera necessária</h3>
            <p>Para detectar câmeras automaticamente, é necessário permitir o acesso à câmera.</p>
            <button 
              className="btn-primary retry-detection" 
              onClick={detectAndRegisterCameras}
            >
              <FiCamera size={16} />
              Tentar novamente
            </button>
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
                  
                  <div className="camera-content">
                    <div className="camera-stream-container">
                      {selectedCamera.is_active ? (
                        <div className="camera-stream">
                          {cameraStream ? (
                            <video 
                              ref={videoRef}
                              autoPlay 
                              muted 
                              className="stream-video"
                            />
                          ) : (
                            <div className="stream-error">
                              <FiCamera size={48} />
                              <p>Erro ao acessar câmera</p>
                              <small>Verifique as permissões e tente novamente</small>
                            </div>
                          )}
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
                          {selectedCamera.selected_labels?.length > 0 ? (
                            selectedCamera.selected_labels.map(label => (
                              <span key={label} className="epi-tag">{translateLabel(label)}</span>
                            ))
                          ) : (
                            <span className="no-epi">Nenhum EPI configurado</span>
                          )}
                        </div>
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
