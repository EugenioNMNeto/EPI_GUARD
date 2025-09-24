import React from 'react'

/**
 * ToggleSwitch
 * Props:
 *  - checked: boolean
 *  - onChange: () => void | Promise
 *  - loading?: boolean
 *  - disabled?: boolean
 *  - ariaLabel?: string
 *  - size?: 'md' | 'sm'
 */
export default function ToggleSwitch({
  checked,
  onChange,
  loading = false,
  disabled = false,
  ariaLabel = 'alternar',
  size = 'md'
}) {
  const sizeClass = size === 'sm' ? 'toggle-sm' : 'toggle-md'
  return (
    <button
      type="button"
      className={`toggle-switch ${sizeClass} ${checked ? 'on' : 'off'} ${loading ? 'loading' : ''}`}
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled || loading}
      onClick={() => { if (!loading && !disabled) onChange?.() }}
    >
      <span className="toggle-track" />
      <span className="toggle-knob">
        {loading && <span className="toggle-spinner" />}
      </span>
    </button>
  )
}
