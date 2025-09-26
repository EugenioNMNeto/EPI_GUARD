import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { FiCamera, FiMonitor, FiShield, FiUser, FiClock, FiMapPin, FiCheckCircle, FiAlertCircle, FiMaximize2 } from 'react-icons/fi'
import api from '../api/api'
import '../styles/inicio.css'
import { translateLabel } from '../utils/epiLabels'
import { buildCameraWsUrl } from '../utils/cameraWs'
import CameraZoomModal from '../components/CameraZoomModal'

const LOCAL_STREAM_PREFIX = 'local:'

const buildLocalStreamUrl = (index, deviceId) => {
  if (typeof index !== 'number' || Number.isNaN(index)) {
    return `${LOCAL_STREAM_PREFIX}0${deviceId ? `|${deviceId}` : ''}`
  }
  return `${LOCAL_STREAM_PREFIX}${index}${deviceId ? `|${deviceId}` : ''}`
}

const parseLocalStreamUrl = (streamUrl) => {
  if (!streamUrl || typeof streamUrl !== 'string') {
    return null
  }

  if (streamUrl.startsWith(LOCAL_STREAM_PREFIX)) {
    const remainder = streamUrl.slice(LOCAL_STREAM_PREFIX.length)
    const [indexPart, devicePart] = remainder.split('|')
    const index = Number.parseInt(indexPart, 10)
    return {
      type: 'local',
      index: Number.isNaN(index) ? 0 : index,
      deviceId: devicePart || null
    }
  }

  if (streamUrl.startsWith('device:')) {
    return {
      type: 'legacy-device',
      index: 0,
      deviceId: streamUrl.slice('device:'.length) || null
    }
  }

  if (/^-?\d+$/.test(streamUrl)) {
    return {
      type: 'legacy-index',
      index: Number.parseInt(streamUrl, 10),
      deviceId: null
    }
  }

  return null
}

const isLocalStream = (streamUrl) => Boolean(parseLocalStreamUrl(streamUrl))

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
    permissionDenied: false,
    deviceBusy: false,
    timedOut: false
  })

  const videoRef = useRef(null)
  const wsRef = useRef(null)
  const lastFrameUpdateRef = useRef(0)
  const [cameraStream, setCameraStream] = useState(null)
  const [inferenceData, setInferenceData] = useState({
    frame: null,
    detections: [],
    detectionCount: 0,
    connected: false,
    error: null,
    lastDetectionAt: null
  })
  const [isZoomOpen, setZoomOpen] = useState(false)

  const activeCameraCount = useMemo(() => cameras.filter(c => c.is_active).length, [cameras])

  const lastDetectionLabel = useMemo(() => {
    const timestamp = inferenceData.lastDetectionAt
    if (!timestamp) return '—'
    const dateObj = timestamp instanceof Date ? timestamp : new Date(timestamp)
    if (Number.isNaN(dateObj.getTime())) return '—'
    return dateObj.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit'
    })
  }, [inferenceData.lastDetectionAt])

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

  useEffect(() => {
    setZoomOpen(false)
  }, [selectedCamera?.id])

  // Gerenciar stream da câmera selecionada
  useEffect(() => {
    if (!selectedCamera) {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop())
        setCameraStream(null)
      }
      return
    }

    // Stop existing stream before starting new one
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop())
      setCameraStream(null)
    }

    const localInfo = parseLocalStreamUrl(selectedCamera.stream_url)

    if (localInfo && !detectionStatus.deviceBusy) {
      const constraints = localInfo.deviceId
        ? {
            video: {
              deviceId: { exact: localInfo.deviceId },
              width: { ideal: 640 },
              height: { ideal: 480 }
            }
          }
        : {
            video: {
              width: { ideal: 640 },
              height: { ideal: 480 }
            }
          }

      navigator.mediaDevices.getUserMedia(constraints).then(stream => {
        setCameraStream(stream)
      }).catch(err => {
        console.error('Erro ao acessar câmera local:', err)
        setCameraStream(null)
        if (err?.name === 'NotReadableError') {
          setDetectionStatus(prev => ({
            ...prev,
            deviceBusy: true
          }))
          setInferenceData(prev => ({
            ...prev,
            connected: false,
            error: 'Não foi possível acessar a webcam. Verifique se outro aplicativo está usando o dispositivo.'
          }))
        }
      })
    } else {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop())
      }
      setCameraStream(null)
    }
  }, [selectedCamera, detectionStatus.deviceBusy])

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

  useEffect(() => {
    if (!selectedCamera) {
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
      setInferenceData(prev => ({
        ...prev,
        frame: null,
        detections: [],
        detectionCount: 0,
        connected: false,
        error: null,
        lastDetectionAt: null
      }))
      return
    }

    const parsedStream = parseLocalStreamUrl(selectedCamera.stream_url)
    if (parsedStream && detectionStatus.deviceBusy) {
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
      setInferenceData(prev => ({
        ...prev,
        frame: null,
        detections: [],
        detectionCount: 0,
        connected: false,
        error: 'Webcam em uso por outro aplicativo. Feche o outro programa e tente novamente.'
      }))
      return
    }

    const wsUrl = buildCameraWsUrl(selectedCamera.id)
    let ws

    try {
      ws = new WebSocket(wsUrl)
      wsRef.current = ws
    } catch (error) {
      console.error('Erro ao conectar ao WebSocket da câmera:', error)
      setInferenceData(prev => ({
        ...prev,
        connected: false,
        error: 'Não foi possível iniciar o processamento de IA.'
      }))
      return
    }

    lastFrameUpdateRef.current = 0

    setInferenceData(prev => ({
      ...prev,
      frame: null,
      detections: [],
      detectionCount: 0,
      connected: false,
      error: null
    }))

    ws.onopen = () => {
      setInferenceData(prev => ({
        ...prev,
        connected: true,
        error: null
      }))
    }

    ws.onerror = () => {
      setInferenceData(prev => ({
        ...prev,
        connected: false,
        error: 'Falha na conexão com o processamento de IA.'
      }))
    }

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        if (payload?.error) {
          setInferenceData(prev => ({
            ...prev,
            frame: null,
            error: payload.error,
            connected: false,
            detections: [],
            detectionCount: 0
          }))
          return
        }

        const detectionCount = typeof payload.detection_count === 'number'
          ? payload.detection_count
          : Array.isArray(payload.detections) ? payload.detections.length : 0

        const now = Date.now()
        const shouldUpdateFrame = typeof payload.frame === 'string' && payload.frame.length > 0
          && now - lastFrameUpdateRef.current > 120

        setInferenceData(prev => ({
          ...prev,
          frame: shouldUpdateFrame ? payload.frame : prev.frame,
          detections: Array.isArray(payload.detections) ? payload.detections : [],
          detectionCount,
          connected: true,
          error: null,
          lastDetectionAt: detectionCount > 0 ? new Date() : prev.lastDetectionAt
        }))

        if (shouldUpdateFrame) {
          lastFrameUpdateRef.current = now
        }
      } catch (error) {
        console.error('Erro ao processar mensagem do WebSocket:', error)
      }
    }

    ws.onclose = () => {
      setInferenceData(prev => ({
        ...prev,
        connected: false
      }))
      if (wsRef.current === ws) {
        wsRef.current = null
      }
    }

    return () => {
      if (wsRef.current === ws) {
        wsRef.current.close()
        wsRef.current = null
      } else {
        ws.close()
      }
    }
  }, [selectedCamera?.id, detectionStatus.deviceBusy])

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
          console.log('⚠️ Permissão de câmera negada pelo usuário ou dispositivo indisponível', permissionError)
          
          setDetectionStatus(prev => ({ 
            ...prev, 
            permissionRequested: false, 
            permissionDenied: permissionError?.name === 'NotAllowedError',
            deviceBusy: permissionError?.name === 'NotReadableError'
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
      setDetectionStatus(prev => ({
        ...prev,
        deviceBusy: error?.name === 'NotReadableError'
      }))
      return []
    }
  }

  // Registrar câmera no backend
  const registerCamera = async (detectedCamera, index) => {
    try {
      const streamUrl = buildLocalStreamUrl(index, detectedCamera.deviceId)
      const cameraData = {
        name: detectedCamera.label || `Webcam ${index + 1}`,
        location: 'Local',
        stream_url: streamUrl,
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
        permissionDenied: false,
        deviceBusy: false,
        timedOut: false 
      }))
      console.log('🎬 Iniciando detecção e registro de câmeras...')

      // Primeiro, carregar câmeras existentes
      const existingResponse = await api.get('/cameras/')
      let existingCameras = existingResponse.data
      console.log(`📊 ${existingCameras.length} câmeras já registradas`)

      // Detectar câmeras disponíveis
      const availableCameras = await detectAvailableCameras()

      // Mapear índices de dispositivos detectados para normalizar streams legados
      const deviceIndexMap = new Map()
      availableCameras.forEach((device, idx) => {
        if (device.deviceId) {
          deviceIndexMap.set(device.deviceId, idx)
        }
      })

      const legacyUpdates = await Promise.all(
        existingCameras
          .filter(camera => typeof camera.stream_url === 'string' && camera.stream_url.startsWith('device:'))
          .map(async camera => {
            const legacyDeviceId = camera.stream_url.slice('device:'.length)
            if (!deviceIndexMap.has(legacyDeviceId)) {
              return null
            }
            const targetIndex = deviceIndexMap.get(legacyDeviceId)
            const normalizedStream = buildLocalStreamUrl(targetIndex, legacyDeviceId)
            if (normalizedStream === camera.stream_url) {
              return null
            }
            try {
              await api.put(`/cameras/${camera.id}`, { stream_url: normalizedStream })
              console.log(`🔄 Stream da câmera ${camera.id} normalizado para ${normalizedStream}`)
              camera.stream_url = normalizedStream
              return camera.id
            } catch (updateError) {
              console.error(`❌ Falha ao normalizar stream da câmera ${camera.id}`, updateError)
              return null
            }
          })
      )

      if (legacyUpdates.some(Boolean)) {
        console.log('♻️ Atualização de streams legados concluída, recarregando lista de câmeras...')
        const refreshed = await api.get('/cameras/')
        existingCameras = refreshed.data
      }
      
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
        const streamUrl = buildLocalStreamUrl(i, camera.deviceId)
        const legacyStreamUrl = `device:${camera.deviceId}`
        
        // Verificar se já existe uma câmera com este stream_url
        const alreadyExists = existingCameras.some(existing => 
          existing.stream_url === streamUrl || existing.stream_url === legacyStreamUrl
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
  const filteredCameras = finalResponse.data || []
  setCameras(filteredCameras)
      
      setDetectionStatus({
        isDetecting: false,
        newCamerasFound: newCameras.length,
        lastDetection: new Date(),
        permissionRequested: false,
        permissionDenied: false,
        deviceBusy: false,
        timedOut: false
      })

      if (newCameras.length > 0) {
        console.log(`🎉 ${newCameras.length} novas câmeras registradas!`)
        
        // Esconder notificação de sucesso após 5 segundos
        setTimeout(() => {
          setDetectionStatus(prev => ({ ...prev, newCamerasFound: 0 }))
        }, 5000)
      }

      // Garantir que a câmera selecionada pertença à lista disponível
      setSelectedCamera(prev => {
        const stillExists = prev ? filteredCameras.some(cam => cam.id === prev.id) : false
        if (stillExists) {
          return prev
        }

        const fallback = filteredCameras.find(camera => camera.is_active) || filteredCameras[0] || null
        if (fallback) {
          console.log('🎯 Câmera selecionada:', fallback.name)
        }
        return fallback
      })

    } catch (error) {
      console.error('❌ Erro no processo de detecção:', error)
      const timedOut = error?.code === 'ECONNABORTED'
      setDetectionStatus(prev => ({ 
        ...prev, 
        isDetecting: false, 
        lastDetection: new Date(),
        deviceBusy: false,
        timedOut 
      }))
      if (timedOut) {
        setInferenceData(prev => ({
          ...prev,
          connected: false,
          error: 'A solicitação demorou para responder. Verifique o servidor e tente novamente.'
        }))
      }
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

  const hasProcessedFrame = Boolean(inferenceData.frame && inferenceData.connected)
  const currentDetections = Array.isArray(inferenceData.detections) ? inferenceData.detections : []
  const detectionCountLabel = `${inferenceData.detectionCount} ${inferenceData.detectionCount === 1 ? 'detecção' : 'detecções'}`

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
            {detectionStatus.deviceBusy && !detectionStatus.permissionDenied && (
              <span className="detection-status warning">
                <FiAlertCircle size={14} />
                Webcam em uso por outro aplicativo
              </span>
            )}
            {detectionStatus.timedOut && (
              <span className="detection-status warning">
                <FiAlertCircle size={14} />
                Conexão com o servidor expirou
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
            <section className="camera-panel camera-list-panel">
              <div className="panel-header">
                <div>
                  <h3>Lista de Câmeras</h3>
                  <p>Gerencie e selecione uma fonte de vídeo</p>
                </div>
              </div>
              <div className="camera-list-scroll">
                {cameras.map(camera => (
                  <button
                    key={camera.id}
                    type="button"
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
                  </button>
                ))}
              </div>
            </section>

            <section className="camera-panel camera-viewer-panel">
              <div className="panel-header">
                <div>
                  <h3>{selectedCamera ? selectedCamera.name : 'Selecione uma câmera'}</h3>
                  <p>{selectedCamera ? 'Visualização em tempo real' : 'Escolha uma câmera ao lado para iniciar'}</p>
                </div>
                {selectedCamera && (
                  <span className={`status-badge ${selectedCamera.is_active ? 'active' : 'inactive'}`}>
                    {selectedCamera.is_active ? 'Ao vivo' : 'Offline'}
                  </span>
                )}
              </div>

              <div className="viewer-surface">
                {selectedCamera ? (
                  selectedCamera.is_active ? (
                    <div className="viewer-stream">
                      {hasProcessedFrame ? (
                        <img
                          src={`data:image/jpeg;base64,${inferenceData.frame}`}
                          alt={`Stream processado da câmera ${selectedCamera.name}`}
                          className="stream-processed"
                        />
                      ) : cameraStream ? (
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="stream-video"
                        />
                      ) : inferenceData.error ? (
                        <div className="stream-error">
                          <FiAlertCircle size={48} />
                          <p>{inferenceData.error}</p>
                          <small>Revise os filtros configurados ou tente recarregar a página.</small>
                        </div>
                      ) : (
                        <div className="camera-processing">
                          <div className="loading-spinner"></div>
                          <p>Conectando ao processamento de IA...</p>
                          <small>Isso pode levar alguns segundos.</small>
                        </div>
                      )}
                      {hasProcessedFrame && (
                        <div className="viewer-overlay">
                          <span className="viewer-chip">{detectionCountLabel}</span>
                        </div>
                      )}
                      <div className="viewer-actions">
                        <button
                          type="button"
                          className="viewer-action viewer-action--zoom"
                          onClick={() => setZoomOpen(true)}
                          aria-label="Ampliar câmera"
                        >
                          <FiMaximize2 size={16} />
                          <span>Ver em zoom</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="camera-offline">
                      <FiCamera size={48} />
                      <h4>Câmera Offline</h4>
                      <p>Esta câmera está temporariamente indisponível</p>
                    </div>
                  )
                ) : (
                  <div className="viewer-placeholder">
                    <FiMonitor size={64} />
                    <h4>Nenhuma câmera selecionada</h4>
                    <p>Escolha uma câmera na lista para começar a transmissão.</p>
                  </div>
                )}
              </div>
            </section>

            <section className="camera-panel camera-info-panel">
              <div className="panel-header">
                <div>
                  <h3>Informações da Câmera</h3>
                  <p>Dados operacionais e status do dispositivo</p>
                </div>
              </div>

              <div className="info-body">
                <div className="info-chip-row">
                  <span className={`info-chip ${inferenceData.connected ? 'info-chip--success' : 'info-chip--processing'}`}>
                    {inferenceData.connected ? 'IA conectada' : 'Conectando IA'}
                  </span>
                  {inferenceData.connected && (
                    <span className="info-chip info-chip--indigo">
                      {detectionCountLabel}
                    </span>
                  )}
                  {inferenceData.error && (
                    <span className="info-chip info-chip--warning">
                      <FiAlertCircle size={14} /> {inferenceData.error}
                    </span>
                  )}
                  <span className="info-chip info-chip--primary">
                    {activeCameraCount} de {cameras.length} ativas
                  </span>
                  {detectionStatus.permissionRequested && (
                    <span className="info-chip info-chip--indigo">
                      <span className="chip-spinner loading-spinner-small" aria-hidden="true"></span>
                      Aguardando permissão
                    </span>
                  )}
                  {detectionStatus.isDetecting && !detectionStatus.permissionRequested && (
                    <span className="info-chip info-chip--processing">
                      <span className="chip-spinner loading-spinner-small" aria-hidden="true"></span>
                      Detectando câmeras
                    </span>
                  )}
                  {detectionStatus.newCamerasFound > 0 && !detectionStatus.isDetecting && (
                    <span className="info-chip info-chip--success">
                      <FiCheckCircle size={14} /> {detectionStatus.newCamerasFound} nova(s)
                    </span>
                  )}
                  {detectionStatus.permissionDenied && (
                    <span className="info-chip info-chip--warning">
                      <FiAlertCircle size={14} /> Permissão negada
                    </span>
                  )}
                  {detectionStatus.deviceBusy && !detectionStatus.permissionDenied && (
                    <span className="info-chip info-chip--warning">
                      <FiAlertCircle size={14} /> Webcam em uso
                    </span>
                  )}
                  {detectionStatus.timedOut && (
                    <span className="info-chip info-chip--warning">
                      <FiAlertCircle size={14} /> Conexão expirada
                    </span>
                  )}
                </div>

                {selectedCamera ? (
                  <>
                    <div className="info-grid">
                      <div className="info-item">
                        <span className="info-label">Status</span>
                        <span className={`info-value status ${selectedCamera.is_active ? 'active' : 'inactive'}`}>
                          {selectedCamera.is_active ? 'Ativa' : 'Inativa'}
                        </span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Localização</span>
                        <span className="info-value">{selectedCamera.location || '—'}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Departamento</span>
                        <span className="info-value">{selectedCamera.department?.nome || 'Não atribuído'}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Última detecção</span>
                        <span className="info-value">{lastDetectionLabel}</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label">Detecções atuais</span>
                        <span className="info-value">{inferenceData.connected ? detectionCountLabel : '—'}</span>
                      </div>
                    </div>

                    <div className="info-epilist">
                      <span className="info-label">EPIs Monitorados</span>
                      <div className="epi-tags">
                        {selectedCamera.selected_labels?.length ? (
                          selectedCamera.selected_labels.map(label => (
                            <span key={label} className="epi-tag">{translateLabel(label)}</span>
                          ))
                        ) : (
                          <span className="no-epi">Nenhum EPI configurado</span>
                        )}
                      </div>
                    </div>

                    <div className="info-detections">
                      <span className="info-label">Objetos detectados agora</span>
                      {currentDetections.length ? (
                        <div className="detection-tag-list">
                          {currentDetections.map((det, index) => {
                            const label = det.class || det.label || det.name || det
                            const confidence = typeof det.confidence === 'number' ? Math.round(det.confidence * 100) : null
                            return (
                              <span key={`${label}-${index}`} className="detection-tag">
                                {translateLabel(label)}
                                {confidence !== null && (
                                  <span className="detection-confidence">{confidence}%</span>
                                )}
                              </span>
                            )
                          })}
                        </div>
                      ) : (
                        <span className="no-epi">Nenhum item detectado neste instante</span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="info-placeholder">
                    <FiMonitor size={48} />
                    <h4>Selecione uma câmera</h4>
                    <p>Escolha um dispositivo na lista para exibir detalhes operacionais.</p>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
        {selectedCamera && (
          <CameraZoomModal
            isOpen={isZoomOpen}
            onClose={() => setZoomOpen(false)}
            camera={selectedCamera}
            autoConnect={false}
            existingData={{
              frame: inferenceData.frame,
              detections: currentDetections,
              detectionCount: inferenceData.detectionCount,
              lastDetectionAt: inferenceData.lastDetectionAt,
              connected: inferenceData.connected,
              error: inferenceData.error
            }}
            stream={cameraStream}
          />
        )}
      </div>
    </div>
  )
}
