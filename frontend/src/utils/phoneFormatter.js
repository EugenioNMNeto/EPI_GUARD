export const formatPhone = (value) => {
  // Remove todos os caracteres não numéricos
  const numbers = value.replace(/\D/g, '')
  
  // Aplica formatação baseada no comprimento - começando mais cedo
  if (numbers.length <= 2) {
    return numbers
  } else if (numbers.length <= 4) {
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`
  } else if (numbers.length <= 5) {
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`
  } else if (numbers.length <= 9) {
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7)}`
  } else if (numbers.length <= 11) {
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7)}`
  } else {
    // Limita a 11 dígitos
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7, 11)}`
  }
}

export const isPhone = (value) => {
  // Remove formatação para verificar se é um telefone
  const numbers = value.replace(/\D/g, '')
  return numbers.length >= 10 && numbers.length <= 11
}

export const normalizePhone = (value) => {
  // Remove todos os caracteres não numéricos
  return value.replace(/\D/g, '')
}