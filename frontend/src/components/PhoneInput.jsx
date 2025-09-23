import React, { forwardRef } from 'react'

const PhoneInput = forwardRef(({ value, onChange, disabled, id, ...props }, ref) => {
  const formatPhone = (input) => {
    // Remove tudo que não é número
    const numbers = input.replace(/\D/g, '')
    
    // Aplica a máscara (99) 99999-9999
    if (numbers.length <= 2) {
      return numbers
    } else if (numbers.length <= 7) {
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`
    } else if (numbers.length <= 11) {
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7)}`
    } else {
      // Limita a 11 dígitos
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7, 11)}`
    }
  }

  const handleChange = (e) => {
    const formatted = formatPhone(e.target.value)
    if (onChange) {
      // Cria um evento sintético com o valor formatado
      const syntheticEvent = {
        ...e,
        target: {
          ...e.target,
          value: formatted
        }
      }
      onChange(syntheticEvent)
    }
  }

  return (
    <input
      ref={ref}
      id={id}
      type="tel"
      value={value || ''}
      onChange={handleChange}
      disabled={disabled}
      placeholder="(99) 99999-9999"
      maxLength={15}
      {...props}
    />
  )
})

PhoneInput.displayName = 'PhoneInput'

export default PhoneInput