import api from '../api/api'

export const buildCameraWsUrl = (cameraId) => {
  if (!cameraId) {
    throw new Error('cameraId is required to build WebSocket URL')
  }

  const baseUrl = api?.defaults?.baseURL || `${window.location.origin}/api/v1`
  const normalizedBase = baseUrl.replace(/\/$/, '')
  const root = normalizedBase.replace(/\/api\/v1$/, '')
  const protocol = root.startsWith('https://') ? 'wss://' : 'ws://'
  const host = root.replace(/^https?:\/\//, '')
  return `${protocol}${host}/api/v1/cameras/ws/${cameraId}`
}
