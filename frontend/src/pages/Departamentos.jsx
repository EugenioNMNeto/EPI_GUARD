import React, { useState, useEffect } from 'react'
import { FiPlus, FiTrash2, FiEdit, FiSearch } from 'react-icons/fi'
import api from '../api/api'
import { useAuth } from '../auth/AuthProvider'
import '../styles/usuarios.css' // Reuse the same CSS for now
import Toast from '../components/Toast'

export default function Departamentos() {
  const { user } = useAuth()
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingDepartment, setEditingDepartment] = useState(null)
  const [selectedDepartment, setSelectedDepartment] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    description: ''
  })
  const [formErrors, setFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' })

  useEffect(() => {
    loadDepartments()
  }, [])

  // Handle ESC key to close modals
  useEffect(() => {
    const handleEscKey = (event) => {
      if (event.key === 'Escape') {
        if (showCreateModal) {
          setShowCreateModal(false)
        } else if (showEditModal) {
          setShowEditModal(false)
          setEditingDepartment(null)
        } else if (showDeleteModal) {
          setShowDeleteModal(false)
          setSelectedDepartment(null)
        }
      }
    }
    document.addEventListener('keydown', handleEscKey)
    return () => document.removeEventListener('keydown', handleEscKey)
  }, [showCreateModal, showEditModal, showDeleteModal])

  const loadDepartments = async () => {
    try {
      setLoading(true)
      // Assuming there's an API endpoint for departments
      const response = await api.get('/departments')
      setDepartments(response.data)
    } catch (err) {
      setError('Erro ao carregar departamentos')
      console.error('Error loading departments:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async () => {
    if (!validateForm()) return
    try {
      setSubmitting(true)
      await api.post('/departments', formData)
      setToast({ visible: true, message: 'Departamento criado com sucesso!', type: 'success' })
      setShowCreateModal(false)
      resetForm()
      loadDepartments()
    } catch (err) {
      setToast({ visible: true, message: 'Erro ao criar departamento', type: 'error' })
      console.error('Error creating department:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = async () => {
    if (!validateForm()) return
    try {
      setSubmitting(true)
      await api.put(`/departments/${editingDepartment.id}`, formData)
      setToast({ visible: true, message: 'Departamento atualizado com sucesso!', type: 'success' })
      setShowEditModal(false)
      setEditingDepartment(null)
      resetForm()
      loadDepartments()
    } catch (err) {
      setToast({ visible: true, message: 'Erro ao atualizar departamento', type: 'error' })
      console.error('Error updating department:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    try {
      setSubmitting(true)
      await api.delete(`/departments/${selectedDepartment.id}`)
      setToast({ visible: true, message: 'Departamento excluído com sucesso!', type: 'success' })
      setShowDeleteModal(false)
      setSelectedDepartment(null)
      loadDepartments()
    } catch (err) {
      setToast({ visible: true, message: 'Erro ao excluir departamento', type: 'error' })
      console.error('Error deleting department:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const validateForm = () => {
    const errors = {}
    if (!formData.name.trim()) {
      errors.name = 'Nome é obrigatório'
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const resetForm = () => {
    setFormData({
      name: '',
      description: ''
    })
    setFormErrors({})
  }

  const openEditModal = (department) => {
    setEditingDepartment(department)
    setFormData({
      name: department.name,
      description: department.description || ''
    })
    setShowEditModal(true)
  }

  const openDeleteModal = (department) => {
    setSelectedDepartment(department)
    setShowDeleteModal(true)
  }

  const filteredDepartments = departments.filter(dept =>
    dept.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (loading) {
    return (
      <div style={{ padding: 32 }}>
        <div className="loading-spinner">Carregando...</div>
      </div>
    )
  }

  return (
    <div style={{ padding: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h2>Departamentos</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          style={{
            background: 'linear-gradient(90deg,#1e293b,#0f172a)',
            border: '1px solid rgba(148,163,184,0.18)',
            color: '#e2e8f0',
            padding: '10px 16px',
            borderRadius: 8,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <FiPlus size={16} />
          Novo Departamento
        </button>
      </div>

      <div style={{ marginBottom: 16 }}>
        <div style={{ position: 'relative' }}>
          <FiSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input
            type="text"
            placeholder="Buscar departamentos..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 12px 12px 40px',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              fontSize: 14
            }}
          />
        </div>
      </div>

      {error && (
        <div style={{ background: '#fee2e2', color: '#dc2626', padding: 12, borderRadius: 8, marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div style={{ background: 'white', borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              <th style={{ padding: 16, textAlign: 'left', fontWeight: 600 }}>Nome</th>
              <th style={{ padding: 16, textAlign: 'left', fontWeight: 600 }}>Descrição</th>
              <th style={{ padding: 16, textAlign: 'center', fontWeight: 600 }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {filteredDepartments.map((dept) => (
              <tr key={dept.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: 16 }}>{dept.name}</td>
                <td style={{ padding: 16 }}>{dept.description || '-'}</td>
                <td style={{ padding: 16, textAlign: 'center' }}>
                  <button
                    onClick={() => openEditModal(dept)}
                    style={{
                      background: '#3b82f6',
                      color: 'white',
                      border: 'none',
                      padding: '6px 12px',
                      borderRadius: 4,
                      cursor: 'pointer',
                      marginRight: 8
                    }}
                  >
                    <FiEdit size={14} />
                  </button>
                  <button
                    onClick={() => openDeleteModal(dept)}
                    style={{
                      background: '#dc2626',
                      color: 'white',
                      border: 'none',
                      padding: '6px 12px',
                      borderRadius: 4,
                      cursor: 'pointer'
                    }}
                  >
                    <FiTrash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredDepartments.length === 0 && (
          <div style={{ padding: 32, textAlign: 'center', color: '#64748b' }}>
            Nenhum departamento encontrado
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Criar Departamento</h3>
            <form onSubmit={(e) => { e.preventDefault(); handleCreate() }}>
              <div style={{ marginBottom: 16 }}>
                <label>Nome *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  style={{ width: '100%', padding: 8, border: '1px solid #d1d5db', borderRadius: 4 }}
                />
                {formErrors.name && <span style={{ color: '#dc2626', fontSize: 12 }}>{formErrors.name}</span>}
              </div>
              <div style={{ marginBottom: 16 }}>
                <label>Descrição</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  style={{ width: '100%', padding: 8, border: '1px solid #d1d5db', borderRadius: 4, minHeight: 80 }}
                />
              </div>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} style={{ padding: '8px 16px', border: '1px solid #d1d5db', borderRadius: 4, background: 'white' }}>
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} style={{ padding: '8px 16px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: 4 }}>
                  {submitting ? 'Criando...' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Editar Departamento</h3>
            <form onSubmit={(e) => { e.preventDefault(); handleEdit() }}>
              <div style={{ marginBottom: 16 }}>
                <label>Nome *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  style={{ width: '100%', padding: 8, border: '1px solid #d1d5db', borderRadius: 4 }}
                />
                {formErrors.name && <span style={{ color: '#dc2626', fontSize: 12 }}>{formErrors.name}</span>}
              </div>
              <div style={{ marginBottom: 16 }}>
                <label>Descrição</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  style={{ width: '100%', padding: 8, border: '1px solid #d1d5db', borderRadius: 4, minHeight: 80 }}
                />
              </div>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => { setShowEditModal(false); setEditingDepartment(null); resetForm() }} style={{ padding: '8px 16px', border: '1px solid #d1d5db', borderRadius: 4, background: 'white' }}>
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} style={{ padding: '8px 16px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: 4 }}>
                  {submitting ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Excluir Departamento</h3>
            <p>Tem certeza que deseja excluir o departamento "{selectedDepartment?.name}"?</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button onClick={() => setShowDeleteModal(false)} style={{ padding: '8px 16px', border: '1px solid #d1d5db', borderRadius: 4, background: 'white' }}>
                Cancelar
              </button>
              <button onClick={handleDelete} disabled={submitting} style={{ padding: '8px 16px', background: '#dc2626', color: 'white', border: 'none', borderRadius: 4 }}>
                {submitting ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast
        message={toast.message}
        type={toast.type}
        visible={toast.visible}
        onClose={() => setToast({ ...toast, visible: false })}
      />
    </div>
  )
}