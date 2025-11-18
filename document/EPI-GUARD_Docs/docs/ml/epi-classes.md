# Classes de EPIs Detectadas

Detalhamento completo de todas as classes que o modelo YOLO detecta.

## Lista Completa

O modelo EPI-GUARD detecta 17 classes diferentes:

| ID | Nome | Categoria | Descrição |
|----|------|-----------|-----------|
| 0 | person | Pessoa | Presença humana |
| 1 | ear | Anatomia | Orelha visível |
| 2 | ear-muffs | Proteção Auditiva | Protetor auricular tipo concha |
| 3 | face | Anatomia | Rosto visível |
| 4 | face-guard | Proteção Facial | Protetor facial/viseira |
| 5 | face-mask | Proteção Respiratória | Máscara facial |
| 6 | foot | Anatomia | Pé visível |
| 7 | tool | Ferramenta | Ferramentas manuais |
| 8 | glasses | Proteção Ocular | Óculos de segurança |
| 9 | gloves | Proteção das Mãos | Luvas de segurança |
| 10 | helmet | Proteção da Cabeça | Capacete de segurança |
| 11 | hands | Anatomia | Mãos visíveis |
| 12 | head | Anatomia | Cabeça visível |
| 13 | medical-suit | Proteção Corporal | Traje médico/hospitalar |
| 14 | shoes | Proteção dos Pés | Calçado de segurança |
| 15 | safety-suit | Proteção Corporal | Macacão de segurança |
| 16 | safety-vest | Proteção Corporal | Colete de segurança/refletivo |

## Classes por Categoria

### 👤 Pessoa
- **person**: Detecção de presença humana
  - Essencial para lógica de alertas
  - Sempre deve ser detectado quando há violação

### 👷 Proteção da Cabeça
- **helmet**: Capacete de segurança
  - Cores: branco, amarelo, azul, vermelho
  - Tipos: Classe A (impacto) e Classe B (elétrico)

- **head**: Cabeça descoberta
  - Usado para confirmar ausência de capacete

### 👓 Proteção Ocular e Facial
- **glasses**: Óculos de proteção
  - Tipos: incolor, escuro, antiembaçante
  - Proteção contra impactos e respingos

- **face-guard**: Protetor facial/viseira
  - Proteção total do rosto
  - Comum em soldagem e químicos

- **face-mask**: Máscara facial
  - Tipos: cirúrgica, N95, PFF2
  - Proteção respiratória

- **face**: Rosto descoberto
  - Indica ausência de proteção facial

### 👂 Proteção Auditiva
- **ear-muffs**: Protetor auricular tipo concha
  - Atenuação de ruídos
  - Ambientes com >85dB

- **ear**: Orelha descoberta
  - Indica ausência de proteção auditiva

### 👔 Proteção Corporal
- **safety-vest**: Colete de segurança
  - Cores: laranja, amarelo (alta visibilidade)
  - Faixas refletivas
  - Essencial em vias e áreas de risco

- **safety-suit**: Macacão de segurança
  - Proteção integral do corpo
  - Ambientes industriais

- **medical-suit**: Traje médico
  - EPIs hospitalares
  - Proteção biológica

### 🧤 Proteção das Mãos
- **gloves**: Luvas de proteção
  - Tipos: látex, nitrila, raspa, PVC
  - Proteção contra: cortes, químicos, temperaturas

- **hands**: Mãos descobertas
  - Indica ausência de luvas

### 👞 Proteção dos Pés
- **shoes**: Calçado de segurança
  - Biqueira de aço/composite
  - Antiderrapante
  - Tipos: botina, sapato, bota

- **foot**: Pé descoberto ou calçado inadequado
  - Indica ausência de proteção

### 🔧 Outros
- **tool**: Ferramentas
  - Usado para contexto de trabalho
  - Não é EPI, mas indica atividade

## Configuração por Ambiente

### Construção Civil

```json
{
  "selected_labels": [
    "helmet",
    "safety-vest",
    "shoes"
  ]
}
```

### Indústria Química

```json
{
  "selected_labels": [
    "helmet",
    "face-guard",
    "gloves",
    "safety-suit",
    "shoes"
  ]
}
```

### Soldagem

```json
{
  "selected_labels": [
    "helmet",
    "face-guard",
    "gloves",
    "safety-suit"
  ]
}
```

### Hospital

```json
{
  "selected_labels": [
    "face-mask",
    "gloves",
    "medical-suit"
  ]
}
```

### Manutenção Elétrica

```json
{
  "selected_labels": [
    "helmet",
    "glasses",
    "gloves",
    "shoes"
  ]
}
```

## Confiabilidade por Classe

| Classe | Precisão* | Recall* | F1-Score* |
|--------|-----------|---------|-----------|
| person | 0.95 | 0.93 | 0.94 |
| helmet | 0.89 | 0.86 | 0.87 |
| safety-vest | 0.92 | 0.88 | 0.90 |
| gloves | 0.83 | 0.79 | 0.81 |
| glasses | 0.87 | 0.84 | 0.85 |
| face-mask | 0.91 | 0.89 | 0.90 |
| shoes | 0.78 | 0.75 | 0.76 |
| safety-suit | 0.84 | 0.81 | 0.82 |

\* Valores aproximados do modelo atual

## Detalhes Técnicos

### Bounding Box

Cada detecção retorna:
```python
{
  "class": "helmet",
  "confidence": 0.87,  # 87% de confiança
  "bbox": [x1, y1, x2, y2]  # Coordenadas
}
```

### Threshold de Confiança

```python
# Padrão: 50%
model(frame, conf=0.5)

# Alta precisão: 70%
model(frame, conf=0.7)

# Mais detecções: 30%
model(frame, conf=0.3)
```

## Melhorando Detecções

### Iluminação
- ✅ Boa iluminação uniforme
- ❌ Contra-luz
- ❌ Sombras fortes

### Distância
- ✅ 2-10 metros da câmera
- ❌ Muito perto (< 1m)
- ❌ Muito longe (> 15m)

### Ângulo
- ✅ Frontal ou lateral
- ❌ De cima (zenithal)
- ❌ De baixo

### Cores
- ✅ EPIs com cores contrastantes
- ✅ Fundo uniforme
- ❌ Cores similares ao fundo

## Próximos Passos

- [Modelo YOLO](yolo-model.md)
- [Configuração de Câmeras](camera-setup.md)
- [Sistema de Alertas](alert-system.md)
