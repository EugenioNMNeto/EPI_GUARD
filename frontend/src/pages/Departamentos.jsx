import React, { useState, useEffect } from 'react'
import ToggleSwitch from '../components/ToggleSwitch'
import { FiTrash2, FiEdit, FiSearch, FiUsers } from 'react-icons/fi'
import api from '../api/api'
import { useAuth } from '../auth/AuthProvider'
import '../styles/departamentos.css' // Dedicated CSS for departments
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
  const [showManageUsersModal, setShowManageUsersModal] = useState(false)
  const [editingDepartment, setEditingDepartment] = useState(null)
  const [selectedDepartment, setSelectedDepartment] = useState(null)
  const [selectedDepartmentForUsers, setSelectedDepartmentForUsers] = useState(null)
  const [allUsers, setAllUsers] = useState([])
  const [departmentUsers, setDepartmentUsers] = useState([])
  const [selectedUserIds, setSelectedUserIds] = useState(new Set())
  const [createSelectedUserIds, setCreateSelectedUserIds] = useState(new Set())
  const [formData, setFormData] = useState({
    nome: ''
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
        } else if (showManageUsersModal) {
          setShowManageUsersModal(false)
          setSelectedDepartmentForUsers(null)
          setSelectedUserIds(new Set())
        }
      }
    }
    document.addEventListener('keydown', handleEscKey)
    return () => document.removeEventListener('keydown', handleEscKey)
  }, [showCreateModal, showEditModal, showDeleteModal, showManageUsersModal])

  const loadDepartments = async () => {
    try {
      setLoading(true)
      // Assuming there's an API endpoint for departments
      const response = await api.get('/departments')
      setDepartments(response.data)
    } catch (err) {
      if (err.response?.status === 401) {
        setToast({ visible: true, message: 'Sessão expirada. Faça login novamente.', type: 'error' })
        return
      }
      setError('Erro ao carregar departamentos')
      console.error('Error loading departments:', err)
    } finally {
      setLoading(false)
    }
  }

  const loadUsersForManagement = async (department) => {
    try {
      // Load all users
      const usersResponse = await api.get('/users/')
      setAllUsers(usersResponse.data)

      // Load department details with users
      const deptResponse = await api.get(`/departments/${department.id}`)
      setDepartmentUsers(deptResponse.data.usuarios || [])

      // Set selected user IDs
      const userIds = new Set(deptResponse.data.usuarios.map(u => u.id))
      setSelectedUserIds(userIds)
    } catch (err) {
      console.error('Error loading users for management:', err)
      setToast({ visible: true, message: 'Erro ao carregar usuários', type: 'error' })
    }
  }

  const loadUsersForCreate = async () => {
    try {
      const usersResponse = await api.get('/users/')
      setAllUsers(usersResponse.data)
    } catch (err) {
      console.error('Error loading users for create:', err)
      setToast({ visible: true, message: 'Erro ao carregar usuários', type: 'error' })
    }
  }

  const handleCreate = async () => {
    if (!validateForm()) return
    try {
      setSubmitting(true)
      
      // Create department
      const response = await api.post('/departments', formData)
      const newDepartment = response.data
      
      // Add selected users to department
      for (const userId of createSelectedUserIds) {
        try {
          await api.post(`/departments/${newDepartment.id}/users/${userId}`)
        } catch (userErr) {
          console.error(`Error adding user ${userId} to department:`, userErr)
        }
      }
      
      setToast({ visible: true, message: 'Departamento criado com sucesso!', type: 'success' })
      setShowCreateModal(false)
      resetForm()
      setCreateSelectedUserIds(new Set())
      loadDepartments()
    } catch (err) {
      if (err.response?.status === 401) {
        setToast({ visible: true, message: 'Sessão expirada. Faça login novamente.', type: 'error' })
        return
      }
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
      
      // Update department name
      await api.put(`/departments/${editingDepartment.id}`, formData)
      
      // Handle user management
      // Get current user IDs in department
      const currentUserIds = new Set(departmentUsers.map(u => u.id))

      // Users to add
      const toAdd = Array.from(selectedUserIds).filter(id => !currentUserIds.has(id))

      // Users to remove
      const toRemove = departmentUsers.filter(u => !selectedUserIds.has(u.id)).map(u => u.id)

      // Perform adds
      for (const userId of toAdd) {
        await api.post(`/departments/${editingDepartment.id}/users/${userId}`)
      }

      // Perform removes
      for (const userId of toRemove) {
        await api.delete(`/departments/${editingDepartment.id}/users/${userId}`)
      }

      setToast({ visible: true, message: 'Departamento e usuários atualizados com sucesso!', type: 'success' })
      setShowEditModal(false)
      setEditingDepartment(null)
      setSelectedUserIds(new Set())
      resetForm()
      loadDepartments()
    } catch (err) {
      if (err.response?.status === 401) {
        setToast({ visible: true, message: 'Sessão expirada. Faça login novamente.', type: 'error' })
        return
      }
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
      if (err.response?.status === 401) {
        setToast({ visible: true, message: 'Sessão expirada. Faça login novamente.', type: 'error' })
        return
      }
      setToast({ visible: true, message: 'Erro ao excluir departamento', type: 'error' })
      console.error('Error deleting department:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const [updatingDeptId, setUpdatingDeptId] = useState(null)
  const handleToggleStatus = async (department) => {
    const newStatus = !department.ativo
    setUpdatingDeptId(department.id)
    // Otimista
    setDepartments(prev => prev.map(d => d.id === department.id ? { ...d, ativo: newStatus, _transition: true } : d))
    try {
      await api.put(`/departments/${department.id}`, { ativo: newStatus })
      setToast({
        visible: true,
        message: `Departamento ${newStatus ? 'ativado' : 'desativado'} com sucesso!`,
        type: 'success'
      })
      // Limpa flag de transição suavemente após animação
      setTimeout(() => {
        setDepartments(prev => prev.map(d => d.id === department.id ? { ...d, _transition: false } : d))
      }, 400)
    } catch (err) {
      // Reverte
      setDepartments(prev => prev.map(d => d.id === department.id ? { ...d, ativo: !newStatus, _transition: false } : d))
      
      // Tratamento específico para erro 401 (Unauthorized)
      if (err.response?.status === 401) {
        setToast({ visible: true, message: 'Sessão expirada. Faça login novamente.', type: 'error' })
        // O interceptor já limpou o token, RequireAuth vai redirecionar
        return
      }
      
      setToast({ visible: true, message: 'Erro ao alterar status do departamento', type: 'error' })
      console.error('Error toggling department status:', err)
    } finally {
      setUpdatingDeptId(null)
    }
  }

  const validateForm = () => {
    const errors = {}
    if (!formData.nome.trim()) {
      errors.nome = 'Nome é obrigatório'
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const resetForm = () => {
    setFormData({
      nome: ''
    })
    setFormErrors({})
  }

  const openEditModal = async (department) => {
    setEditingDepartment(department)
    setFormData({
      nome: department.nome,
      ativo: department.ativo
    })
    
    // Load users for management
    await loadUsersForManagement(department)
    
    setShowEditModal(true)
  }

  const openManageUsersModal = async (department) => {
    setSelectedDepartmentForUsers(department)
    await loadUsersForManagement(department)
    setShowManageUsersModal(true)
  }

  const openDeleteModal = (department) => {
    setSelectedDepartment(department)
    setShowDeleteModal(true)
  }

  const handleManageUsers = async () => {
    if (!selectedDepartmentForUsers) return

    try {
      setSubmitting(true)

      // Get current user IDs in department
      const currentUserIds = new Set(departmentUsers.map(u => u.id))

      // Users to add
      const toAdd = Array.from(selectedUserIds).filter(id => !currentUserIds.has(id))

      // Users to remove
      const toRemove = departmentUsers.filter(u => !selectedUserIds.has(u.id)).map(u => u.id)

      // Perform adds
      for (const userId of toAdd) {
        await api.post(`/departments/${selectedDepartmentForUsers.id}/users/${userId}`)
      }

      // Perform removes
      for (const userId of toRemove) {
        await api.delete(`/departments/${selectedDepartmentForUsers.id}/users/${userId}`)
      }

      setToast({ visible: true, message: 'Usuários atualizados com sucesso!', type: 'success' })
      setShowManageUsersModal(false)
      setSelectedDepartmentForUsers(null)
      setSelectedUserIds(new Set())
      loadDepartments() // Refresh to update counts
    } catch (err) {
      setToast({ visible: true, message: 'Erro ao atualizar usuários', type: 'error' })
      console.error('Error managing users:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const filteredDepartments = departments.filter(dept =>
    dept.nome.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (loading) {
    return (
      <div className="departamentos-container">
        <div className="loading">
          <div className="spinner"></div>
          <p>Carregando...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="departamentos-container">
      <div className="departamentos-header">
        <div>
          <h2>Gerenciamento de Departamentos</h2>
          <p>Organize e gerencie os departamentos e suas equipes</p>
        </div>
        <button className="btn-create" onClick={() => { 
          setShowCreateModal(true)
          loadUsersForCreate()
          setCreateSelectedUserIds(new Set())
        }}>
          <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="16" width="16" xmlns="http://www.w3.org/2000/svg"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          Novo Departamento
        </button>
      </div>

      <div className="departamentos-content">
        <div className="search-bar">
          <div className="search-input">
            <FiSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              type="text"
              placeholder="Buscar departamentos..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

      <div className="departments-table-container">
        <table className="departments-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Ativo</th>
              <th style={{ textAlign: 'center' }}>Usuários</th>
              <th style={{ textAlign: 'center' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {filteredDepartments.map((dept) => (
              <tr key={dept.id}>
                <td>{dept.nome}</td>
                <td>
                  <ToggleSwitch
                    checked={dept.ativo}
                    loading={updatingDeptId === dept.id}
                    ariaLabel={dept.ativo ? 'Desativar departamento' : 'Ativar departamento'}
                    onChange={() => handleToggleStatus(dept)}
                  />
                </td>
                <td style={{ textAlign: 'center' }}>{dept.quantidade_usuarios || 0}</td>
                <td style={{ textAlign: 'center' }}>
                  <div className="action-buttons">
                    <button
                      onClick={() => openEditModal(dept)}
                      className="btn-action btn-edit"
                      title="Editar departamento e usuários"
                    >
                      <FiEdit size={14} />
                    </button>
                    <button
                      onClick={() => openDeleteModal(dept)}
                      className="btn-action btn-delete"
                    >
                      <FiTrash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredDepartments.length === 0 && (
          <div className="empty-state">
            <h3>Nenhum departamento encontrado</h3>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Criar Novo Departamento</h3>
              <button
                className="modal-close"
                onClick={() => setShowCreateModal(false)}
              >
                ×
              </button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); handleCreate() }}>
              <div className="modal-body">
                {formErrors.general && (
                  <div className="form-error">{formErrors.general}</div>
                )}

                <div className="form-group">
                  <label htmlFor="nome">Nome do Departamento *</label>
                  <input
                    id="nome"
                    type="text"
                    value={formData.nome}
                    onChange={(e) => setFormData({...formData, nome: e.target.value})}
                    required
                    disabled={submitting}
                    placeholder="Digite o nome do departamento"
                  />
                  {formErrors.nome && <span className="field-error">{formErrors.nome}</span>}
                </div>

                <div className="form-group">
                  <label>Usuários da Equipe</label>
                  <p style={{ fontSize: '14px', color: '#666', margin: '4px 0 12px 0' }}>
                    Selecione os usuários que farão parte desta equipe:
                  </p>
                  <div className="user-selection-list" style={{ 
                    maxHeight: '250px', 
                    overflowY: 'auto', 
                    border: '2px solid var(--color-border)', 
                    borderRadius: '12px',
                    padding: '16px',
                    background: 'var(--color-bg)',
                    marginTop: '8px'
                  }}>
                    {allUsers.length > 0 ? (
                      allUsers.map((user) => (
                        <div key={user.id} className={`user-toggle-item ${createSelectedUserIds.has(user.id) ? 'selected' : ''}`} style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '14px 18px',
                          margin: '4px 0',
                          borderRadius: '10px',
                          background: createSelectedUserIds.has(user.id) ? 'linear-gradient(135deg, rgba(37, 99, 235, 0.05), rgba(29, 78, 216, 0.05))' : 'var(--color-surface)',
                          border: createSelectedUserIds.has(user.id) ? '2px solid var(--color-accent)' : '2px solid transparent',
                          cursor: 'pointer',
                          transition: 'all 0.3s ease',
                          boxShadow: createSelectedUserIds.has(user.id) ? '0 0 0 1px rgba(37, 99, 235, 0.2)' : '0 1px 3px rgba(0, 0, 0, 0.1)'
                        }} onClick={() => {
                          const newSelected = new Set(createSelectedUserIds)
                          if (newSelected.has(user.id)) {
                            newSelected.delete(user.id)
                          } else {
                            newSelected.add(user.id)
                          }
                          setCreateSelectedUserIds(newSelected)
                        }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '2px' }}>{user.username}</div>
                            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                              {user.email || 'Sem email'} • {user.role === 'admin' ? 'Administrador' : 'Usuário'}
                            </div>
                          </div>
                          <ToggleSwitch
                            size="sm"
                            checked={createSelectedUserIds.has(user.id)}
                            ariaLabel={createSelectedUserIds.has(user.id) ? 'Remover usuário da seleção' : 'Adicionar usuário à seleção'}
                            onChange={() => {
                              const newSelected = new Set(createSelectedUserIds)
                              if (newSelected.has(user.id)) newSelected.delete(user.id); else newSelected.add(user.id)
                              setCreateSelectedUserIds(newSelected)
                            }}
                          />
                        </div>
                      ))
                    ) : (
                      <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '40px 20px', fontSize: '14px' }}>
                        <div style={{ fontSize: '24px', marginBottom: '8px' }}>👥</div>
                        Carregando usuários...
                      </div>
                    )}
                  </div>
                  {createSelectedUserIds.size > 0 && (
                    <div className="user-selection-counter" style={{
                      marginTop: '12px',
                      padding: '8px 12px',
                      background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(5, 150, 105, 0.1))',
                      border: '1px solid rgba(16, 185, 129, 0.2)',
                      borderRadius: '8px',
                      color: '#059669',
                      fontSize: '13px',
                      fontWeight: 500,
                      textAlign: 'center'
                    }}>
                      ✓ {createSelectedUserIds.size} usuário{createSelectedUserIds.size !== 1 ? 's' : ''} selecionado{createSelectedUserIds.size !== 1 ? 's' : ''}
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  disabled={submitting}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Criando...' : 'Criar Departamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Editar Departamento</h3>
              <button
                className="modal-close"
                onClick={() => setShowEditModal(false)}
              >
                ×
              </button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); handleEdit() }}>
              <div className="modal-body">
                {formErrors.general && (
                  <div className="form-error">{formErrors.general}</div>
                )}

                <div className="form-group">
                  <label htmlFor="edit-nome">Nome do Departamento *</label>
                  <input
                    id="edit-nome"
                    type="text"
                    value={formData.nome}
                    onChange={(e) => setFormData({...formData, nome: e.target.value})}
                    required
                    disabled={submitting}
                    placeholder="Digite o nome do departamento"
                  />
                  {formErrors.nome && <span className="field-error">{formErrors.nome}</span>}
                </div>

                <div className="form-group">
                  <label>Usuários da Equipe</label>
                  <p style={{ fontSize: '14px', color: '#666', margin: '4px 0 12px 0' }}>
                    Selecione os usuários que farão parte desta equipe:
                  </p>
                  <div className="user-selection-list" style={{
                    maxHeight: '250px',
                    overflowY: 'auto',
                    border: '2px solid var(--color-border)',
                    borderRadius: '12px',
                    padding: '16px',
                    background: 'var(--color-bg)',
                    marginTop: '8px'
                  }}>
                    {allUsers.length > 0 ? (
                      allUsers.map((user) => (
                        <div key={user.id} className={`user-toggle-item ${selectedUserIds.has(user.id) ? 'selected' : ''}`} style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '14px 18px',
                          margin: '4px 0',
                          borderRadius: '10px',
                          background: selectedUserIds.has(user.id) ? 'linear-gradient(135deg, rgba(37, 99, 235, 0.05), rgba(29, 78, 216, 0.05))' : 'var(--color-surface)',
                          border: selectedUserIds.has(user.id) ? '2px solid var(--color-accent)' : '2px solid transparent',
                          cursor: 'pointer',
                          transition: 'all 0.3s ease',
                          boxShadow: selectedUserIds.has(user.id) ? '0 0 0 1px rgba(37, 99, 235, 0.2)' : '0 1px 3px rgba(0, 0, 0, 0.1)'
                        }} onClick={() => {
                          const newSelected = new Set(selectedUserIds)
                          if (newSelected.has(user.id)) {
                            newSelected.delete(user.id)
                          } else {
                            newSelected.add(user.id)
                          }
                          setSelectedUserIds(newSelected)
                        }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '2px' }}>{user.username}</div>
                            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                              {user.email || 'Sem email'} • {user.role === 'admin' ? 'Administrador' : 'Usuário'}
                            </div>
                          </div>
                          <ToggleSwitch
                            size="sm"
                            checked={selectedUserIds.has(user.id)}
                            ariaLabel={selectedUserIds.has(user.id) ? 'Remover usuário da seleção' : 'Adicionar usuário à seleção'}
                            onChange={() => {
                              const newSelected = new Set(selectedUserIds)
                              if (newSelected.has(user.id)) newSelected.delete(user.id); else newSelected.add(user.id)
                              setSelectedUserIds(newSelected)
                            }}
                          />
                        </div>
                      ))
                    ) : (
                      <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '40px 20px', fontSize: '14px' }}>
                        <div style={{ fontSize: '24px', marginBottom: '8px' }}>👥</div>
                        Carregando usuários...
                      </div>
                    )}
                  </div>
                  {selectedUserIds.size > 0 && (
                    <div className="user-selection-counter" style={{
                      marginTop: '12px',
                      padding: '8px 12px',
                      background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(5, 150, 105, 0.1))',
                      border: '1px solid rgba(16, 185, 129, 0.2)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#065f46',
                      fontWeight: 500
                    }}>
                      ✓ {selectedUserIds.size} usuário{selectedUserIds.size !== 1 ? 's' : ''} selecionado{selectedUserIds.size !== 1 ? 's' : ''}
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => { setShowEditModal(false); setEditingDepartment(null); setSelectedUserIds(new Set()); resetForm() }}
                  disabled={submitting}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="modal modal-small" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Excluir Departamento</h3>
            </div>
            <div className="modal-body">
              <p>Tem certeza que deseja excluir o departamento "{selectedDepartment?.nome}"?</p>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowDeleteModal(false)}>
                Cancelar
              </button>
              <button className="btn-danger" onClick={handleDelete} disabled={submitting}>
                {submitting ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Users Modal */}
      {showManageUsersModal && selectedDepartmentForUsers && (
        <div className="modal-overlay" onClick={() => setShowManageUsersModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px', maxHeight: '80vh', overflow: 'auto' }}>
            <div className="modal-header">
              <h3>Gerenciar Usuários - {selectedDepartmentForUsers.nome}</h3>
            </div>
            <div className="modal-body">
              <p>Selecione os usuários que devem pertencer a este departamento:</p>
              <div className="user-list">
                {allUsers.map((usr) => (
                  <label key={usr.id} className="user-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedUserIds.has(usr.id)}
                      onChange={(e) => {
                        const newSelected = new Set(selectedUserIds)
                        if (e.target.checked) {
                          newSelected.add(usr.id)
                        } else {
                          newSelected.delete(usr.id)
                        }
                        setSelectedUserIds(newSelected)
                      }}
                      style={{ marginRight: 8 }}
                    />
                    {usr.username} ({usr.email || 'Sem email'})
                  </label>
                ))}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowManageUsersModal(false)}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={handleManageUsers} disabled={submitting}>
                {submitting ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

      </div>

      <Toast
        message={toast.message}
        type={toast.type}
        visible={toast.visible}
        onClose={() => setToast({ ...toast, visible: false })}
      />
    </div>
  )
}