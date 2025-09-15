import React, { useEffect } from 'react'

export default function Toast({ message, type = 'info', visible, onClose, duration = 3000 }) {
  useEffect(() => {
    if (!visible) return
    const id = setTimeout(() => onClose(), duration)
    return () => clearTimeout(id)
  }, [visible, duration, onClose])

  if (!visible) return null

  return (
    <div className={`app-toast app-toast-${type}`} role="status" aria-live="polite">
      {message}
    </div>
  )
}
