import React from 'react'
import { FiEdit, FiTrash2, FiCheckCircle, FiAlertCircle, FiMaximize2 } from 'react-icons/fi'
import ToggleSwitch from './ToggleSwitch'
import { translateLabel } from '../utils/epiLabels'

export default function CameraCard({ camera, onEdit, onDelete, onToggle, onZoom, isUpdating, isDeleting }) {
  return (
    <div className="camera-card">
      <div className="camera-header">
        <h3>{camera.name}</h3>
        <div className="camera-actions">
          <button
            className="btn-secondary"
            onClick={() => onZoom?.(camera)}
            title="Ver em zoom"
            disabled={isUpdating || isDeleting}
          >
            <FiMaximize2 size={14} />
          </button>
          <button
            className="btn-secondary"
            onClick={() => onEdit(camera)}
            title="Editar"
            disabled={isUpdating || isDeleting}
          >
            <FiEdit size={14} />
          </button>
          <button
            className="btn-danger"
            onClick={() => onDelete(camera)}
            title="Excluir"
            disabled={isUpdating || isDeleting}
          >
            {isDeleting ? (
              <div className="loading-spinner-small"></div>
            ) : (
              <FiTrash2 size={14} />
            )}
          </button>
        </div>
      </div>
      <div className="camera-info">
        <p><strong>Localização:</strong> {camera.location}</p>
        <p className="status-row">
          <strong>Status:</strong>
          <span className={`status-badge inline ${camera.is_active ? 'active' : 'inactive'}`}>
            {camera.is_active ? (<><FiCheckCircle size={14} /> Ativa</>) : (<><FiAlertCircle size={14} /> Inativa</>)}
          </span>
          <ToggleSwitch
            checked={camera.is_active}
            onChange={() => onToggle(camera)}
            ariaLabel={camera.is_active ? 'Desativar câmera' : 'Ativar câmera'}
            size="sm"
          />
        </p>
        <p><strong>Departamento:</strong> {camera.department?.nome || 'Não atribuído'}</p>
        <div className="labels-row"><strong>EPIs Monitorados:</strong> {camera.selected_labels?.length ? (
          <div className="chips-list">
            {camera.selected_labels.slice(0,5).map(lb => (
              <span className="chip" key={lb}>{translateLabel(lb)}</span>
            ))}
            {camera.selected_labels.length > 5 && (
              <span className="chip chip-more">+{camera.selected_labels.length - 5}</span>
            )}
          </div>
        ) : 'Nenhuma'}</div>
      </div>
    </div>
  )
}
