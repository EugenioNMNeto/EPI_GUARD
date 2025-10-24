import React, { useEffect, useRef, useState } from 'react'
import { FiX, FiAlertCircle } from 'react-icons/fi'
import { translateLabel } from '../utils/epiLabels'
import { buildCameraWsUrl } from '../utils/cameraWs'
import '../styles/cameraZoom.css'

const FRAME_THROTTLE_MS = 200

const formatConfidence = (value) => {
  if (typeof value !== 'number' || Number.isNaN(value)) return null
  const percentage = value > 1 ? value : value * 100
  return `${Math.round(percentage)}%`
}

const emptyData = {
  frame: null,
  detections: [],
  detectionCount: 0,
  lastDetectionAt: null,
  connected: false,
  error: null
}

export default function CameraZoomModal({
  isOpen,
  onClose,
  camera,
  autoConnect = true,
  existingData = null,
  stream = null
}) {
  const videoRef = useRef(null)
  const wsRef = useRef(null)
  const lastFrameAtRef = useRef(0)
  const [localData, setLocalData] = useState(emptyData)

  const shouldUseExisting = existingData && !autoConnect
  const data = shouldUseExisting ? { ...emptyData, ...existingData } : localData

  useEffect(() => {
    if (!isOpen) return undefined

    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = originalOverflow
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return undefined
    if (!autoConnect || !camera?.id || shouldUseExisting) return undefined

    try {
      const wsUrl = buildCameraWsUrl(camera.id)
      const socket = new WebSocket(wsUrl)
      wsRef.current = socket

      socket.onopen = () => {
        setLocalData(prev => ({ ...prev, connected: true, error: null }))
      }

      socket.onclose = () => {
        setLocalData(prev => ({ ...prev, connected: false }))
      }

      socket.onerror = () => {
        setLocalData(prev => ({ ...prev, error: 'Erro na conexão com a IA', connected: false }))
      }

      socket.onmessage = (event) => {
        const now = Date.now()
        if (now - lastFrameAtRef.current < FRAME_THROTTLE_MS) return
        lastFrameAtRef.current = now

        try {
          const payload = JSON.parse(event.data)
          setLocalData(prev => ({
            ...prev,
            frame: payload.frame || prev.frame,
            detections: Array.isArray(payload.detections) ? payload.detections : [],
            detectionCount: typeof payload.detection_count === 'number' ? payload.detection_count : (payload.detections?.length || 0),
            // Prefer explicit last_inference_at sent by backend when available
            lastDetectionAt: payload.last_inference_at || payload.timestamp || payload.last_detection_at || new Date().toISOString(),
            error: null
          }))
        } catch (err) {
          console.error('Erro ao interpretar dados do WebSocket da câmera:', err)
        }
      }

      return () => {
        socket.close(1000, 'Closing zoom modal')
        wsRef.current = null
      }
    } catch (err) {
      console.error('Erro ao abrir WebSocket da câmera:', err)
      setLocalData(prev => ({ ...prev, error: 'Não foi possível abrir o stream da câmera' }))
    }

    return undefined
  }, [autoConnect, camera?.id, isOpen, shouldUseExisting])

  useEffect(() => {
    if (!videoRef.current || !stream || !isOpen) return

    videoRef.current.srcObject = stream
    const element = videoRef.current

    return () => {
      if (element) {
        element.srcObject = null
      }
    }
  }, [stream, isOpen])

  if (!isOpen || !camera) return null

  const { frame, detections, detectionCount, error, connected, lastDetectionAt } = data
  const detectionList = Array.isArray(detections) ? detections : []

  return (
    <div className="zoom-modal-overlay" role="dialog" aria-modal="true">
      <div className="zoom-modal" aria-live="polite">
        <header className="zoom-modal__header">
          <div>
            <h3>{camera.name}</h3>
            <p>{camera.location || 'Sem localização definida'}</p>
          </div>
          <button className="zoom-modal__close" onClick={onClose} aria-label="Fechar visualização expandida">
            <FiX size={20} />
          </button>
        </header>

        <div className="zoom-modal__body">
          <div className="zoom-modal__viewer">
            {frame ? (
              <img
                src={`data:image/jpeg;base64,${frame}`}
                alt={`Visualização ampliada da câmera ${camera.name}`}
                className="zoom-modal__frame"
              />
            ) : stream ? (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="zoom-modal__video"
              />
            ) : error ? (
              <div className="zoom-modal__error">
                <FiAlertCircle size={42} />
                <p>{error}</p>
                <span>Verifique a conexão e tente novamente.</span>
              </div>
            ) : (
              <div className="zoom-modal__loading">
                <div className="zoom-modal__spinner"></div>
                <p>Carregando stream...</p>
                <span>Isso pode levar alguns segundos.</span>
              </div>
            )}

            <div className="zoom-modal__status">
              <span className={`zoom-chip ${connected ? 'zoom-chip--success' : 'zoom-chip--warning'}`}>
                {connected ? 'IA conectada' : 'Conectando IA'}
              </span>
              <span className="zoom-chip">
                {detectionCount} {detectionCount === 1 ? 'detecção' : 'detecções'}
              </span>
              {lastDetectionAt && (
                <span className="zoom-chip zoom-chip--muted">
                  Última: {new Date(lastDetectionAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              )}
            </div>
          </div>

          <aside className="zoom-modal__sidebar">
            <h4>Detecções atuais</h4>
            {detectionList.length ? (
              <ul className="zoom-modal__detections">
                {detectionList.map((det, index) => {
                  const label = det.class || det.label || det.name || det
                  const confidenceLabel = formatConfidence(det.confidence)

                  return (
                    <li key={`${label}-${index}`}>
                      <span className="zoom-modal__det-label">{translateLabel(label)}</span>
                      {confidenceLabel && (
                        <span className="zoom-modal__det-confidence">{confidenceLabel}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="zoom-modal__empty">
                <p>Nenhum item detectado no momento.</p>
                <span>Os resultados aparecerão aqui assim que houver detecções.</span>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
