import React, { useState, useEffect, useMemo } from 'react'
import api from '../api/api'
import '../styles/cameras.css'
import '../styles/common.css'
import { FiEdit, FiTrash2, FiX, FiCheckCircle, FiAlertCircle } from 'react-icons/fi'
import Toast from '../components/Toast'
import CameraCard from '../components/CameraCard'
import { usePagination } from '../hooks/usePagination'
import { AVAILABLE_LABELS, translateLabel } from '../utils/epiLabels'
import CameraZoomModal from '../components/CameraZoomModal'

export default function Cameras() {
  const [cameras, setCameras] = useState([])
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingCamera, setEditingCamera] = useState(null)
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' })
  const [zoomCamera, setZoomCamera] = useState(null)
  // Filtros / paginação
  const [searchName, setSearchName] = useState('')
  const [searchLocation, setSearchLocation] = useState('')
  // paginação via hook
  const [updatingCameraId, setUpdatingCameraId] = useState(null)
  const [deletingCameraId, setDeletingCameraId] = useState(null)

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    stream_url: '',
    department_id: '',
    selected_labels: []
  })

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

    if (!editingCamera) {
      setToast({ visible: true, message: 'Erro: Nenhuma câmera selecionada para editar', type: 'error' })
      return
    }

    try {
      const dataToSend = {
        ...formData,
        department_id: formData.department_id ? parseInt(formData.department_id) : null
      }

      await api.put(`/cameras/${editingCamera.id}`, dataToSend)
      setToast({ visible: true, message: 'Câmera atualizada com sucesso!', type: 'success' })

      closeModal()
      loadCameras()
    } catch (err) {
      console.error('Error updating camera:', err)
      const errorMessage = err.response?.data?.detail || 'Erro ao atualizar câmera'
      setToast({ visible: true, message: errorMessage, type: 'error' })
    }
  }

  const handleDelete = async (camera) => {
    const confirmMessage = `Tem certeza que deseja excluir a câmera "${camera.name}"?
    
Esta ação não pode ser desfeita e a câmera será removida permanentemente do sistema.`
    
    if (!window.confirm(confirmMessage)) {
      return
    }

    try {
      setDeletingCameraId(camera.id)
      await api.delete(`/cameras/${camera.id}`)
      setToast({ visible: true, message: `Câmera "${camera.name}" excluída com sucesso!`, type: 'success' })
      loadCameras()
    } catch (err) {
      console.error('Error deleting camera:', err)
      const errorMessage = err.response?.data?.detail || 'Erro ao excluir câmera'
      setToast({ visible: true, message: errorMessage, type: 'error' })
    } finally {
      setDeletingCameraId(null)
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

  const toggleCameraActive = async (camera) => {
    const newValue = !camera.is_active
    setUpdatingCameraId(camera.id)
    // Otimista
    setCameras(prev => prev.map(c => c.id === camera.id ? { ...c, is_active: newValue } : c))
    try {
      // Tentativa PATCH parcial; se backend exigir PUT completo, fallback
      try {
        await api.put(`/cameras/${camera.id}`, { is_active: newValue })
      } catch (e) {
        // Fallback com payload completo
        await api.put(`/cameras/${camera.id}`, {
          name: camera.name,
            location: camera.location,
            stream_url: camera.stream_url,
            department_id: camera.department_id,
            selected_labels: camera.selected_labels,
            is_active: newValue
        })
      }
      setToast({ visible: true, message: `Câmera ${newValue ? 'ativada' : 'desativada'} com sucesso!`, type: 'success' })
    } catch (err) {
      console.error('Erro ao atualizar status da câmera', err)
      // Reverte
      setCameras(prev => prev.map(c => c.id === camera.id ? { ...c, is_active: !newValue } : c))
      setToast({ visible: true, message: 'Erro ao atualizar status', type: 'error' })
    } finally {
      setUpdatingCameraId(null)
    }
  }

  // Filtros e paginação (memoizados)
  const filteredCameras = useMemo(() => cameras.filter(c =>
    c.name.toLowerCase().includes(searchName.toLowerCase()) &&
    c.location.toLowerCase().includes(searchLocation.toLowerCase())
  ), [cameras, searchName, searchLocation])

  const { page, setPage, pageSize, setPageSize, totalPages, paginated } = usePagination(filteredCameras, 10)

  const handleZoomRequest = (camera) => {
    setZoomCamera(camera)
  }

  const handleCloseZoom = () => {
    setZoomCamera(null)
  }

  useEffect(() => {
    if (zoomCamera && !cameras.some(c => c.id === zoomCamera.id)) {
      setZoomCamera(null)
    }
  }, [cameras, zoomCamera])

  if (loading) {
    return (
      <div className="cameras-container">
        <div className="cameras-header">
          <h2>Gerenciamento de Câmeras</h2>
          <div className="skeleton-btn" style={{width:160}}></div>
        </div>
        <div className="cameras-grid">
          {Array.from({length:6}).map((_,i)=>(
            <div className="camera-card skeleton-card" key={i}>
              <div className="skeleton skeleton-title" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line short" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="cameras-container">
      <div className="cameras-header">
        <div>
          <h2>Gerenciamento de Câmeras</h2>
          <p>Visualize e configure suas câmeras conectadas</p>
        </div>
      </div>

      <div className="filters-bar">
        <input
          type="text"
          placeholder="Buscar por nome..."
          value={searchName}
          onChange={(e)=>setSearchName(e.target.value)}
        />
        <input
          type="text"
          placeholder="Buscar por localização..."
          value={searchLocation}
          onChange={(e)=>setSearchLocation(e.target.value)}
        />
        {(searchName || searchLocation) && (
          <button className="btn-secondary" onClick={()=>{setSearchName(''); setSearchLocation('')}}>Limpar</button>
        )}
        <div className="page-size-select">
          <label>Tamanho:
            <select value={pageSize} onChange={(e)=>setPageSize(parseInt(e.target.value))}>
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </label>
        </div>
      </div>

      <div className="cameras-grid">
        {paginated.map(camera => (
          <CameraCard
            key={camera.id}
            camera={camera}
            onEdit={openEditModal}
            onDelete={handleDelete}
            onToggle={toggleCameraActive}
            onZoom={handleZoomRequest}
            isUpdating={updatingCameraId === camera.id}
            isDeleting={deletingCameraId === camera.id}
          />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <div className="page-info">
            Página {page} de {totalPages}
          </div>
          <div className="page-controls">
            <button
              className="btn-secondary"
              disabled={page === 1}
              onClick={()=>setPage(page-1)}
            >Anterior</button>
            {Array.from({length: totalPages}).slice(0,10).map((_,i)=>{
              const pnum = i+1
              return (
                <button
                  key={pnum}
                  className={`page-number ${pnum === page ? 'active' : ''}`}
                  onClick={()=>setPage(pnum)}
                >{pnum}</button>
              )
            })}
            {totalPages > 10 && <span className="page-ellipsis">...</span>}
            <button
              className="btn-secondary"
              disabled={page === totalPages}
              onClick={()=>setPage(page+1)}
            >Próxima</button>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Editar Câmera</h3>
              <button className="modal-close" onClick={closeModal} aria-label="Fechar">
                <FiX />
              </button>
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
                <label>EPIs Monitorados</label>
                <div className="labels-grid">
                  {AVAILABLE_LABELS.map(label => {
                    const isActive = formData.selected_labels.includes(label)
                    return (
                      <button
                        key={label}
                        type="button"
                        className={`label-toggle ${isActive ? 'active' : ''}`}
                        onClick={() => toggleLabel(label)}
                        aria-pressed={isActive}
                      >
                        <span className="toggle-indicator" aria-hidden="true" />
                        <span>{translateLabel(label)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={closeModal}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  Atualizar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast(prev => ({ ...prev, visible: false }))}
        duration={3500}
      />

      {zoomCamera && (
        <CameraZoomModal
          isOpen={Boolean(zoomCamera)}
          onClose={handleCloseZoom}
          camera={zoomCamera}
        />
      )}
    </div>
  )
}
