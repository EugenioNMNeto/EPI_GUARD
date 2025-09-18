import React, { useState, useEffect } from 'react'
import api from '../api/api'
import '../styles/cameras.css'

export default function Cameras() {
  const [cameras, setCameras] = useState([])
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingCamera, setEditingCamera] = useState(null)
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' })

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    stream_url: '',
    department_id: '',
    selected_labels: []
  })

  const availableLabels = [
    "person", "ear", "ear-mufs", "face", "face-guard", "face-mask",
    "foot", "tool", "glasses", "gloves", "helmet", "hands", "head",
    "medical-suit", "shoes", "safety-suit", "safety-vest"
  ]

  useEffect(() => {
    loadCameras()
    loadDepartments()
  }, [])

  const loadCameras = async () => {
    try {
      const response = await api.get('/cameras/')
      setCameras(response.data)
    } catch (err) {
      console.error('Error loading cameras:', err)
      setToast({ visible: true, message: 'Erro ao carregar câmeras', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const loadDepartments = async () => {
    try {
      const response = await api.get('/departments/')
      setDepartments(response.data)
    } catch (err) {
      console.error('Error loading departments:', err)
    }
  }

  const resetForm = () => {
    setFormData({
      name: '',
      location: '',
      stream_url: '',
      department_id: '',
      selected_labels: []
    })
  }

  const openCreateModal = () => {
    setEditingCamera(null)
    resetForm()
    setShowModal(true)
  }

  const openEditModal = (camera) => {
    setEditingCamera(camera)
    setFormData({
      name: camera.name,
      location: camera.location,
      stream_url: camera.stream_url,
      department_id: camera.department_id || '',
      selected_labels: camera.selected_labels || []
    })
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingCamera(null)
    resetForm()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
      const dataToSend = {
        ...formData,
        department_id: formData.department_id ? parseInt(formData.department_id) : null
      }

      if (editingCamera) {
        await api.put(`/cameras/${editingCamera.id}`, dataToSend)
        setToast({ visible: true, message: 'Câmera atualizada com sucesso!', type: 'success' })
      } else {
        await api.post('/cameras/', dataToSend)
        setToast({ visible: true, message: 'Câmera criada com sucesso!', type: 'success' })
      }

      closeModal()
      loadCameras()
    } catch (err) {
      console.error('Error saving camera:', err)
      const errorMessage = err.response?.data?.detail || 'Erro ao salvar câmera'
      setToast({ visible: true, message: errorMessage, type: 'error' })
    }
  }

  const handleDelete = async (camera) => {
    if (!window.confirm(`Tem certeza que deseja excluir a câmera "${camera.name}"?`)) {
      return
    }

    try {
      await api.delete(`/cameras/${camera.id}`)
      setToast({ visible: true, message: 'Câmera excluída com sucesso!', type: 'success' })
      loadCameras()
    } catch (err) {
      console.error('Error deleting camera:', err)
      setToast({ visible: true, message: 'Erro ao excluir câmera', type: 'error' })
    }
  }

  const toggleLabel = (label) => {
    setFormData(prev => ({
      ...prev,
      selected_labels: prev.selected_labels.includes(label)
        ? prev.selected_labels.filter(l => l !== label)
        : [...prev.selected_labels, label]
    }))
  }

  if (loading) {
    return <div style={{ padding: 20 }}>Carregando câmeras...</div>
  }

  return (
    <div className="cameras-container">
      <div className="cameras-header">
        <h2>Gerenciamento de Câmeras</h2>
        <button className="btn-primary" onClick={openCreateModal}>
          + Nova Câmera
        </button>
      </div>

      <div className="cameras-grid">
        {cameras.map(camera => (
          <div key={camera.id} className="camera-card">
            <div className="camera-header">
              <h3>{camera.name}</h3>
              <div className="camera-actions">
                <button
                  className="btn-secondary"
                  onClick={() => openEditModal(camera)}
                  title="Editar"
                >
                  ✏️
                </button>
                <button
                  className="btn-danger"
                  onClick={() => handleDelete(camera)}
                  title="Excluir"
                >
                  🗑️
                </button>
              </div>
            </div>

            <div className="camera-info">
              <p><strong>Localização:</strong> {camera.location}</p>
              <p><strong>Status:</strong>
                <span className={`status ${camera.is_active ? 'active' : 'inactive'}`}>
                  {camera.is_active ? 'Ativa' : 'Inativa'}
                </span>
              </p>
              <p><strong>Departamento:</strong> {camera.department?.nome || 'Não atribuído'}</p>
              <p><strong>Labels:</strong> {camera.selected_labels?.join(', ') || 'Nenhuma'}</p>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingCamera ? 'Editar Câmera' : 'Nova Câmera'}</h3>
              <button className="modal-close" onClick={closeModal}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Nome da Câmera *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  required
                />
              </div>

              <div className="form-group">
                <label>Localização *</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={e => setFormData({...formData, location: e.target.value})}
                  required
                />
              </div>

              <div className="form-group">
                <label>URL do Stream *</label>
                <input
                  type="url"
                  value={formData.stream_url}
                  onChange={e => setFormData({...formData, stream_url: e.target.value})}
                  required
                  placeholder="rtsp:// ou http://"
                />
              </div>

              <div className="form-group">
                <label>Departamento</label>
                <select
                  value={formData.department_id}
                  onChange={e => setFormData({...formData, department_id: e.target.value})}
                >
                  <option value="">Selecione um departamento (opcional)</option>
                  {departments.map(dept => (
                    <option key={dept.id} value={dept.id}>
                      {dept.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Labels de Detecção</label>
                <div className="labels-grid">
                  {availableLabels.map(label => (
                    <label key={label} className="label-checkbox">
                      <input
                        type="checkbox"
                        checked={formData.selected_labels.includes(label)}
                        onChange={() => toggleLabel(label)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={closeModal}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  {editingCamera ? 'Atualizar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast.visible && (
        <div className={`toast toast-${toast.type}`}>
          {toast.message}
          <button onClick={() => setToast({...toast, visible: false})}>×</button>
        </div>
      )}
    </div>
  )
}
