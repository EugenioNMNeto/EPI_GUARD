import React, { useState, useEffect } from 'react'
import { FiPlus, FiTrash2, FiEdit, FiSearch, FiUser, FiMail, FiShield } from 'react-icons/fi'
import PhoneInput from '../components/PhoneInput'
import api from '../api/api'
import { useAuth } from '../auth/AuthProvider'
import '../styles/usuarios.css'
import Toast from '../components/Toast'

// Tooltip text centralized for easy translation
export const ROLE_TOOLTIP_TEXT = 'Administrador: acesso completo — pode gerenciar usuários, câmeras e configurações do sistema. Usuário: acesso limitado — visualiza câmeras e alertas, sem permissões administrativas.'

export default function Usuarios() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [selectedUser, setSelectedUser] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'user',
    is_active: true
  })
  const [formErrors, setFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [showLastAdminWarning, setShowLastAdminWarning] = useState(false)
  const [lastAdminUser, setLastAdminUser] = useState(null)
  const [updatingUserId, setUpdatingUserId] = useState(null)
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' })

  useEffect(() => {
    loadUsers()
  }, [])

  // Handle ESC key to close modals
  useEffect(() => {
    const handleEscKey = (event) => {
      if (event.key === 'Escape') {
        if (showCreateModal) {
          setShowCreateModal(false)
        } else if (showEditModal) {
          setShowEditModal(false)
          setEditingUser(null)
          setFormData({ name: '', email: '', phone: '', password: '', role: 'user' })
        } else if (showDeleteModal) {
          setShowDeleteModal(false)
        } else if (showLastAdminWarning) {
          setShowLastAdminWarning(false)
          setLastAdminUser(null)
        }
      }
    }

    if (showCreateModal || showEditModal || showDeleteModal || showLastAdminWarning) {
      document.addEventListener('keydown', handleEscKey)
    }

    return () => {
      document.removeEventListener('keydown', handleEscKey)
    }
  }, [showCreateModal, showEditModal, showDeleteModal, showLastAdminWarning])

  const loadUsers = async () => {
    try {
      setLoading(true)
      const response = await api.get('/users/')
      setUsers(response.data)
      setError('')
    } catch (err) {
      console.error('Error loading users:', err)
      setError('Erro ao carregar usuários')
    } finally {
      setLoading(false)
    }
  }

  // Helper function to check if operation would violate minimum admin rule
  const wouldViolateMinimumAdmin = (operation, targetUser, newData = null) => {
    const activeAdmins = users.filter(u => u.role === 'admin' && u.is_active && u.id !== targetUser.id)
    
    if (operation === 'delete' && targetUser.role === 'admin' && targetUser.is_active) {
      return activeAdmins.length === 0
    }
    
    if (operation === 'update' && newData) {
      if (targetUser.role === 'admin' && targetUser.is_active) {
        // Check if changing role to user
        if (newData.role === 'user') {
          return activeAdmins.length === 0
        }
        // Check if deactivating
        if (newData.is_active === false) {
          return activeAdmins.length === 0
        }
      }
    }
    
    return false
  }

  const handleCreateUser = async (e) => {
    e.preventDefault()
    setFormErrors({})
    setSubmitting(true)

    try {
      await api.post('/users/', formData)
      setShowCreateModal(false)
      setFormData({ name: '', email: '', phone: '', password: '', role: 'user' })
      loadUsers()
    } catch (err) {
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          setFormErrors({ general: err.response.data.detail })
        } else {
          setFormErrors(err.response.data.detail)
        }
      } else {
        setFormErrors({ general: 'Erro ao criar usuário' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditUser = async (e) => {
    e.preventDefault()
    setFormErrors({})
    setSubmitting(true)

    // Check if edit would violate minimum admin rule
    if (wouldViolateMinimumAdmin('edit', editingUser, formData)) {
      setFormErrors({ general: 'Não é possível salvar estas alterações. Deve haver pelo menos um admin ativo no sistema.' })
      setSubmitting(false)
      return
    }

    try {
      await api.put(`/users/${editingUser.id}`, formData)
      setShowEditModal(false)
      setEditingUser(null)
      setFormData({ name: '', email: '', phone: '', password: '', role: 'user' })
      loadUsers()
    } catch (err) {
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          setFormErrors({ general: err.response.data.detail })
        } else {
          setFormErrors(err.response.data.detail)
        }
      } else {
        setFormErrors({ general: 'Erro ao editar usuário' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteUser = async () => {
    if (!selectedUser) return

    // Check if trying to delete yourself
    if (currentUser && selectedUser.id === currentUser.user_id) {
      setError('Você não pode deletar sua própria conta.')
      setShowDeleteModal(false)
      setSelectedUser(null)
      return
    }

    // Check if deletion would violate minimum admin rule
    if (wouldViolateMinimumAdmin('delete', selectedUser)) {
      setError('Não é possível excluir este usuário. Deve haver pelo menos um admin ativo no sistema.')
      setShowDeleteModal(false)
      setSelectedUser(null)
      return
    }

    try {
      await api.delete(`/users/${selectedUser.id}`)
      setShowDeleteModal(false)
      setSelectedUser(null)
      loadUsers()
    } catch (err) {
      // Extract error message from backend response
      const errorMessage = err.response?.data?.detail || 'Erro ao excluir usuário'
      setError(errorMessage)
      console.error('Error deleting user:', err)
      setShowDeleteModal(false)
      setSelectedUser(null)
    }
  }

  // Toggle active status from table
  const handleToggleActive = async (user) => {
    // if turning off, check admin rules
    const newValue = !user.is_active
    if (wouldViolateMinimumAdmin('update', user, { is_active: newValue })) {
      setError('Não é possível desativar este usuário. Deve haver pelo menos um Administrador ativo no sistema.')
      return
    }

    // optimistic update
    setUpdatingUserId(user.id)
    const previous = users
    setUsers(users.map(u => u.id === user.id ? { ...u, is_active: newValue } : u))

    try {
      await api.put(`/users/${user.id}`, { is_active: newValue })
      setUpdatingUserId(null)
      setToast({ visible: true, message: `Usuário ${newValue ? 'ativado' : 'desativado'} com sucesso`, type: 'success' })
    } catch (err) {
      // revert
      setUsers(previous)
      setError('Erro ao atualizar status do usuário')
      console.error('Error toggling user active:', err)
      setUpdatingUserId(null)
    }
  }

  const filteredUsers = users.filter(user =>
    (user.name && user.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (user.email && user.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (user.phone && user.phone.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (user.phone_display && user.phone_display.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const getRoleBadge = (role) => {
    const badges = {
  admin: { label: 'Administrador', class: 'role-admin' },
      user: { label: 'Usuário', class: 'role-user' }
    }
    return badges[role] || { label: role, class: 'role-user' }
  }

  if (currentUser?.role !== 'admin') {
    return (
      <div style={{padding:20, minHeight: '100vh', backgroundColor: 'var(--color-bg)'}}>
        <div className="access-denied">
          <FiShield size={48} />
          <h2>Acesso Negado</h2>
          <p>Você não tem permissão para acessar esta página.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="usuarios-container" style={{ minHeight: '100vh', backgroundColor: 'var(--color-bg)' }}>
      <div className="usuarios-header">
        <div>
          <h2>Gerenciamento de Usuários</h2>
          <p>Crie, altere e exclua usuários do sistema</p>
        </div>
        <button
          className="btn-create"
          onClick={() => setShowCreateModal(true)}
        >
          <FiPlus size={16} />
          Novo Usuário
        </button>
      </div>

      <div className="usuarios-content">
        <div className="search-bar">
          <div className="search-input">
            <FiSearch size={16} />
            <input
              type="text"
              placeholder="Buscar por nome, email ou telefone..."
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

        <div className="users-table-container">
          {loading ? (
            <div className="loading">
              <div className="spinner"></div>
              Carregando usuários...
            </div>
          ) : (
            <table className="users-table">
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>Email</th>
                  <th>Telefone</th>
                  <th>Função</th>
                  <th>Ativo</th>
                  <th>Data de Criação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map(user => (
                  <tr key={user.id}>
                    <td>
                      <div className="user-info">
                        <FiUser size={16} />
                        <span>{user.name || 'Nome não informado'}</span>
                      </div>
                    </td>
                    <td>
                      <div className="user-email">
                        <FiMail size={14} />
                        <span>{user.email || 'Não informado'}</span>
                      </div>
                    </td>
                    <td>
                      <span>{user.phone || 'Não informado'}</span>
                    </td>
                    <td>
                      <span className={`role-badge ${getRoleBadge(user.role).class}`}>
                        {getRoleBadge(user.role).label}
                      </span>
                    </td>
                    <td>
                      <div className="status-toggle">
                        <button
                          className={`toggle-btn ${user.is_active ? 'on' : 'off'}`}
                          onClick={() => {
                            if (user.id === currentUser.user_id) {
                              setToast({ visible: true, message: 'Não é possível desativar o próprio usuário.', type: 'error' })
                              return
                            }
                            handleToggleActive(user)
                          }}
                          disabled={updatingUserId === user.id}
                          title={user.is_active ? 'Desativar usuário' : 'Ativar usuário'}
                        >
                          <span className="toggle-knob" />
                        </button>
                      </div>
                    </td>
                    <td>
                      {new Date(user.created_at).toLocaleDateString('pt-BR')}
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="btn-action btn-edit"
                          title="Editar usuário"
                          onClick={() => {
                            setEditingUser(user)
                            setFormData({
                              name: user.name || '',
                              email: user.email || '',
                              phone: user.phone || '',
                              password: '',
                              role: user.role,
                              is_active: user.is_active
                            })
                            setShowEditModal(true)
                          }}
                        >
                          <FiEdit size={14} />
                        </button>
                        <button
                          className="btn-action btn-delete"
                          title="Excluir usuário"
                          onClick={() => {
                            if (user.id === currentUser.user_id) {
                              setToast({ visible: true, message: 'Não é possível excluir o próprio usuário.', type: 'error' })
                              return
                            }
                            // Check if deletion would violate minimum admin rule
                            if (wouldViolateMinimumAdmin('delete', user)) {
                              setLastAdminUser(user)
                              setShowLastAdminWarning(true)
                              return
                            }
                            setSelectedUser(user)
                            setShowDeleteModal(true)
                          }}
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {!loading && filteredUsers.length === 0 && (
            <div className="empty-state">
              <FiUser size={48} />
              <h3>Nenhum usuário encontrado</h3>
              <p>
                {searchTerm
                  ? 'Tente ajustar os filtros de busca'
                  : 'Comece criando o primeiro usuário'
                }
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Criação */}
      {showCreateModal && (
        <div 
          className="modal-overlay" 
          onClick={() => setShowCreateModal(false)}
        >
          <div 
            className="modal" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Criar Novo Usuário</h3>
              <button
                className="modal-close"
                onClick={() => setShowCreateModal(false)}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="modal-body">
                {formErrors.general && (
                  <div className="form-error">{formErrors.general}</div>
                )}

                <div className="form-group">
                  <label htmlFor="name">Nome *</label>
                  <input
                    id="name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                    disabled={submitting}
                  />
                  {formErrors.name && <span className="field-error">{formErrors.name}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="email">Email</label>
                  <input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    disabled={submitting}
                  />
                  {formErrors.email && <span className="field-error">{formErrors.email}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="phone">Telefone</label>
                  <PhoneInput
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                    disabled={submitting}
                  />
                  {formErrors.phone && <span className="field-error">{formErrors.phone}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="password">Senha *</label>
                  <input
                    id="password"
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({...formData, password: e.target.value})}
                    required
                    disabled={submitting}
                  />
                  {formErrors.password && <span className="field-error">{formErrors.password}</span>}
                </div>

                <div className="form-group">
                  <label>Função *
                    <span className="role-tooltip" aria-hidden>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.2" fill="rgba(255,255,255,0.03)" />
                        <path d="M11 10h1v6h1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M12 8h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span className="tooltip-text">{ROLE_TOOLTIP_TEXT}</span>
                    </span>
                  </label>
                  <div className="role-toggle">
                    <button
                      type="button"
                      className={`role-option ${formData.role === 'user' ? 'selected' : ''}`}
                      onClick={() => setFormData({...formData, role: 'user'})}
                      disabled={submitting}
                    >
                      Usuário
                    </button>
                    <button
                      type="button"
                      className={`role-option ${formData.role === 'admin' ? 'selected' : ''}`}
                      onClick={() => setFormData({...formData, role: 'admin'})}
                      disabled={submitting}
                    >
                      Administrador
                    </button>
                  </div>
                  {formErrors.role && <span className="field-error">{formErrors.role}</span>}
                </div>

                {showEditModal && (
                  <div className="form-group">
                    <label htmlFor="is_active">Status *</label>
                    <select
                      id="is_active"
                      value={formData.is_active}
                      onChange={(e) => setFormData({...formData, is_active: e.target.value === 'true'})}
                      disabled={submitting}
                    >
                      <option value={true}>Ativo</option>
                      <option value={false}>Inativo</option>
                    </select>
                  </div>
                )}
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
                  {submitting ? 'Criando...' : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Edição */}
      {showEditModal && editingUser && (
        <div 
          className="modal-overlay" 
            onClick={() => {
                  setShowEditModal(false)
                  setEditingUser(null)
                  setFormData({ name: '', email: '', phone: '', password: '', role: 'user' })
                }}
        >
          <div 
            className="modal" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Editar Usuário</h3>
              <button
                className="modal-close"
                onClick={() => {
                  setShowEditModal(false)
                  setEditingUser(null)
                  setFormData({ name: '', email: '', phone: '', password: '', role: 'user' })
                }}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleEditUser}>
              <div className="modal-body">
                {formErrors.general && (
                  <div className="form-error">{formErrors.general}</div>
                )}

                <div className="form-group">
                  <label htmlFor="edit-name">Nome *</label>
                  <input
                    id="edit-name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                    disabled={submitting}
                  />
                  {formErrors.name && <span className="field-error">{formErrors.name}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="edit-email">Email</label>
                  <input
                    id="edit-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    disabled={submitting}
                  />
                  {formErrors.email && <span className="field-error">{formErrors.email}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="edit-password">Nova Senha (deixe em branco para manter)</label>
                  <input
                    id="edit-password"
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({...formData, password: e.target.value})}
                    disabled={submitting}
                    placeholder="Digite apenas se quiser alterar"
                  />
                  {formErrors.password && <span className="field-error">{formErrors.password}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="edit-phone">Telefone</label>
                  <PhoneInput
                    id="edit-phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                    disabled={submitting}
                  />
                  {formErrors.phone && <span className="field-error">{formErrors.phone}</span>}
                </div>

                <div className="form-group">
                  <label>Função *
                    <span className="role-tooltip" aria-hidden>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.2" fill="rgba(255,255,255,0.03)" />
                        <path d="M11 10h1v6h1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M12 8h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span className="tooltip-text">{ROLE_TOOLTIP_TEXT}</span>
                    </span>
                  </label>
                  <div className="role-toggle">
                    <button
                      type="button"
                      className={`role-option ${formData.role === 'user' ? 'selected' : ''}`}
                      onClick={() => setFormData({...formData, role: 'user'})}
                      disabled={submitting}
                    >
                      Usuário
                    </button>
                    <button
                      type="button"
                      className={`role-option ${formData.role === 'admin' ? 'selected' : ''}`}
                      onClick={() => setFormData({...formData, role: 'admin'})}
                      disabled={submitting}
                    >
                      Administrador
                    </button>
                  </div>
                  {formErrors.role && <span className="field-error">{formErrors.role}</span>}
                </div>

                {/* Status moved to table toggle; no status control in edit modal */}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setShowEditModal(false)
                    setEditingUser(null)
                    setFormData({ name: '', email: '', phone: '', password: '', role: 'user' })
                  }}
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

      {/* Modal de Confirmação de Exclusão */}
      {showDeleteModal && selectedUser && (
        <div 
          className="modal-overlay" 
            onClick={() => setShowDeleteModal(false)}
        >
          <div 
            className="modal modal-small" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Confirmar Exclusão</h3>
              <button
                className="modal-close"
                onClick={() => setShowDeleteModal(false)}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <p>
                Tem certeza que deseja excluir o usuário <strong>{selectedUser.name || 'Usuário sem nome'}</strong>?
              </p>
              <p className="warning-text">
                Esta ação não pode ser desfeita.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowDeleteModal(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleDeleteUser}
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, visible: false })}
      />

      {/* Modal de aviso para último admin */}
      {showLastAdminWarning && lastAdminUser && (
        <div 
          className="modal-overlay" 
          onClick={() => {
            setShowLastAdminWarning(false)
            setLastAdminUser(null)
          }}
        >
          <div 
            className="modal last-admin-warning-modal" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>⚠️ Aviso Importante</h3>
              <button
                className="modal-close"
                onClick={() => {
                  setShowLastAdminWarning(false)
                  setLastAdminUser(null)
                }}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <div className="warning-content">
                <FiShield size={48} className="warning-icon" />
                <h4 className="warning-title">
                  Não é possível excluir este administrador
                </h4>
                <p className="warning-text">
                  <strong>{lastAdminUser.name || 'Este usuário'}</strong> é o último administrador ativo do sistema.
                </p>
                <p className="warning-text">
                  Para manter a segurança do sistema, é necessário ter pelo menos um administrador ativo.
                </p>
                <div className="solutions-box">
                  <strong>Soluções possíveis:</strong>
                  <ul>
                    <li>Crie outro usuário com papel de administrador primeiro</li>
                    <li>Ative outro administrador existente</li>
                    <li>Altere o papel deste usuário para "Usuário" em vez de excluí-lo</li>
                  </ul>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn-understood"
                onClick={() => {
                  setShowLastAdminWarning(false)
                  setLastAdminUser(null)
                }}
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
