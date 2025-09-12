import React, { useState, useEffect } from 'react'
import { FiPlus, FiTrash2, FiEdit, FiSearch, FiUser, FiMail, FiShield } from 'react-icons/fi'
import api from '../api/api'
import { useAuth } from '../auth/AuthProvider'
import '../styles/usuarios.css'

export default function Usuarios() {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [selectedUser, setSelectedUser] = useState(null)
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    role: 'user'
  })
  const [formErrors, setFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadUsers()
  }, [])

  const loadUsers = async () => {
    try {
      setLoading(true)
      const response = await api.get('/users/')
      setUsers(response.data)
      setError('')
    } catch (err) {
      setError('Erro ao carregar usuários')
      console.error('Error loading users:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateUser = async (e) => {
    e.preventDefault()
    setFormErrors({})
    setSubmitting(true)

    try {
      await api.post('/users/', formData)
      setShowCreateModal(false)
      setFormData({ username: '', email: '', password: '', role: 'user' })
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

  const handleDeleteUser = async () => {
    if (!selectedUser) return

    try {
      await api.delete(`/users/${selectedUser.id}`)
      setShowDeleteModal(false)
      setSelectedUser(null)
      loadUsers()
    } catch (err) {
      setError('Erro ao excluir usuário')
      console.error('Error deleting user:', err)
    }
  }

  const filteredUsers = users.filter(user =>
    user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (user.email && user.email.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const getRoleBadge = (role) => {
    const badges = {
      admin: { label: 'Admin', class: 'role-admin' },
      user: { label: 'Usuário', class: 'role-user' }
    }
    return badges[role] || { label: role, class: 'role-user' }
  }

  if (user?.role !== 'admin') {
    return (
      <div style={{padding:20}}>
        <div className="access-denied">
          <FiShield size={48} />
          <h2>Acesso Negado</h2>
          <p>Você não tem permissão para acessar esta página.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="usuarios-container">
      <div className="usuarios-header">
        <div>
          <h2>Gerenciamento de Usuários</h2>
          <p>Gerencie usuários do sistema</p>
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
              placeholder="Buscar por nome de usuário ou email..."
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
                  <th>Função</th>
                  <th>Status</th>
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
                        <span>{user.username}</span>
                      </div>
                    </td>
                    <td>
                      <div className="user-email">
                        <FiMail size={14} />
                        <span>{user.email || 'Não informado'}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`role-badge ${getRoleBadge(user.role).class}`}>
                        {getRoleBadge(user.role).label}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${user.is_active ? 'active' : 'inactive'}`}>
                        {user.is_active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      {new Date(user.created_at).toLocaleDateString('pt-BR')}
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="btn-action btn-edit"
                          title="Editar usuário"
                          disabled
                        >
                          <FiEdit size={14} />
                        </button>
                        <button
                          className="btn-action btn-delete"
                          title="Excluir usuário"
                          onClick={() => {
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
        <div className="modal-overlay">
          <div className="modal">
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
                  <label htmlFor="username">Nome de Usuário *</label>
                  <input
                    id="username"
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({...formData, username: e.target.value})}
                    required
                    disabled={submitting}
                  />
                  {formErrors.username && <span className="field-error">{formErrors.username}</span>}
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
                  <label htmlFor="role">Função *</label>
                  <select
                    id="role"
                    value={formData.role}
                    onChange={(e) => setFormData({...formData, role: e.target.value})}
                    disabled={submitting}
                  >
                    <option value="user">Usuário</option>
                    <option value="admin">Administrador</option>
                  </select>
                  {formErrors.role && <span className="field-error">{formErrors.role}</span>}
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
                  {submitting ? 'Criando...' : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão */}
      {showDeleteModal && selectedUser && (
        <div className="modal-overlay">
          <div className="modal modal-small">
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
                Tem certeza que deseja excluir o usuário <strong>{selectedUser.username}</strong>?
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
    </div>
  )
}
