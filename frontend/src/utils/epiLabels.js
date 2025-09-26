export const LABEL_TRANSLATIONS = {
  person: 'Pessoa',
  ear: 'Orelha',
  'ear-mufs': 'Protetor auricular',
  face: 'Rosto',
  'face-guard': 'Protetor facial',
  'face-mask': 'Máscara facial',
  foot: 'Pé',
  tool: 'Ferramenta',
  glasses: 'Óculos',
  gloves: 'Luvas',
  helmet: 'Capacete',
  hands: 'Mãos',
  head: 'Cabeça',
  'medical-suit': 'Macacão médico',
  shoes: 'Sapatos',
  'safety-suit': 'Macacão de segurança',
  'safety-vest': 'Colete de segurança'
}

export const AVAILABLE_LABELS = [
  'person',
  'helmet',
  'safety-vest',
  'gloves',
  'glasses',
  'face-mask',
  'face-guard',
  'safety-suit',
  'medical-suit',
  'shoes',
  'hands',
  'head',
  'ear',
  'ear-mufs',
  'foot',
  'tool'
]

export const translateLabel = label => LABEL_TRANSLATIONS[label] || label

export const translateLabels = labels => (labels || []).map(translateLabel)
