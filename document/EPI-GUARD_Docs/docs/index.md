# EPI-GUARD - Sistema de Detecção de EPIs em Tempo Real

![EPI-GUARD Logo](https://img.shields.io/badge/EPI--GUARD-v1.0.0-blue)
![Python](https://img.shields.io/badge/Python-3.10+-green)
![FastAPI](https://img.shields.io/badge/FastAPI-0.104+-orange)
![React](https://img.shields.io/badge/React-18.2+-blue)

Bem-vindo à documentação oficial do **EPI-GUARD**, um sistema inteligente de detecção de Equipamentos de Proteção Individual (EPIs) em tempo real usando **YOLO (Ultralytics)** e **OpenCV**.

## 🎯 Visão Geral

O EPI-GUARD é uma solução completa para monitoramento de segurança do trabalho que utiliza inteligência artificial para detectar automaticamente se trabalhadores estão usando os EPIs obrigatórios. O sistema oferece:

- **Detecção em Tempo Real**: Processamento de vídeo ao vivo de múltiplas câmeras
- **Alertas Automáticos**: Notificações via Telegram quando violações são detectadas
- **Dashboard Intuitivo**: Interface web para monitoramento centralizado
- **Gestão de Usuários**: Sistema completo com autenticação e controle de acesso por departamentos
- **API RESTful**: Integração fácil com outros sistemas

## ✨ Principais Funcionalidades

### 🎥 Monitoramento de Câmeras
- Suporte para webcams locais e streams RTSP/HTTP
- Processamento paralelo de múltiplas câmeras
- Configuração de EPIs específicos por câmera
- WebSocket para streaming em tempo real

### 🤖 Detecção Inteligente com IA
- Modelo YOLO treinado para detectar 17 classes de EPIs
- Configuração flexível de confiança e filtros
- Otimização automática de performance
- Suporte para GPU (CUDA) quando disponível

### 🚨 Sistema de Alertas
- Detecção de violações (pessoa sem EPI obrigatório)
- Alertas via Telegram com foto da ocorrência
- Cooldown configurável entre alertas
- Histórico de alertas no banco de dados

### 👥 Gestão Completa
- Sistema de autenticação JWT
- Controle de acesso baseado em roles (Admin/User)
- Departamentos e permissões granulares
- Login por email ou telefone

## 🏗️ Arquitetura do Sistema

O EPI-GUARD é composto por três camadas principais:

```
┌─────────────────────────────────────────────────────┐
│                   FRONTEND (React)                   │
│  Dashboard • Câmeras • Usuários • Departamentos     │
└─────────────────┬───────────────────────────────────┘
                  │ HTTP/WebSocket
┌─────────────────▼───────────────────────────────────┐
│              BACKEND (FastAPI)                       │
│  API REST • WebSocket • Autenticação • ML Processing│
└─────────────────┬───────────────────────────────────┘
                  │
        ┌─────────┴─────────┐
        │                   │
┌───────▼────────┐  ┌──────▼──────┐
│ MySQL Database │  │  YOLO Model │
│  Users • Cams  │  │  Detection  │
│  Alerts • Deps │  │  Inference  │
└────────────────┘  └─────────────┘
```

## 🚀 Início Rápido

### Pré-requisitos

- Python 3.10+
- Node.js 16+
- MySQL 8.0+
- (Opcional) GPU NVIDIA com CUDA para melhor performance

### Instalação Rápida

```bash
# Clone o repositório
git clone https://github.com/EugenioNMNeto/EPI_GUARD.git
cd EPI_GUARD

# Configure o backend
cd backend
python -m venv .venv
.venv\Scripts\activate  # Windows
pip install -r requirements.txt

# Configure o frontend
cd ../frontend
npm install

# Execute o sistema
# Terminal 1 - Backend
cd backend
uvicorn app.main:app --reload

# Terminal 2 - Frontend
cd frontend
npm run dev
```

Acesse o sistema em `http://localhost:5173`

## 📚 Documentação

Esta documentação está organizada nas seguintes seções:

### [Início Rápido](getting-started/installation.md)
Guias passo a passo para instalação, configuração e primeiro uso do sistema.

### [Arquitetura](architecture/overview.md)
Detalhes técnicos sobre a estrutura do backend, frontend e banco de dados.

### [API Reference](api/overview.md)
Documentação completa de todos os endpoints da API REST.

### [Detecção de EPIs](ml/yolo-model.md)
Informações sobre o modelo YOLO, métricas de performance, classes detectadas e configuração de câmeras.

### [Guias](guides/deployment.md)
Tutoriais para deployment, configuração avançada e troubleshooting.

### [Desenvolvimento](development/setup.md)
Informações para desenvolvedores que desejam contribuir com o projeto.

## 🛠️ Tecnologias Utilizadas

### Backend
- **FastAPI**: Framework web moderno e rápido
- **SQLAlchemy**: ORM para banco de dados
- **Ultralytics YOLO**: Modelo de detecção de objetos
- **OpenCV**: Processamento de vídeo
- **PyMySQL**: Conector MySQL
- **Python-Jose**: Tokens JWT
- **Passlib**: Hash de senhas com bcrypt

### Frontend
- **React 18**: Biblioteca UI
- **Vite**: Build tool
- **React Router**: Navegação SPA
- **Axios**: Cliente HTTP
- **WebSocket**: Streaming em tempo real

### Infraestrutura
- **MySQL**: Banco de dados relacional
- **Alembic**: Migrations de banco de dados
- **Telegram API**: Sistema de alertas

## 📊 Classes de EPIs Detectadas

O modelo é capaz de detectar as seguintes classes:

| Categoria | EPIs |
|-----------|------|
| **Cabeça** | helmet, head, ear, ear-muffs |
| **Face** | face, face-guard, face-mask, glasses |
| **Corpo** | safety-vest, safety-suit, medical-suit |
| **Mãos** | hands, gloves |
| **Pés** | foot, shoes |
| **Outros** | person, tool |

## 🔐 Segurança

- Autenticação JWT com tokens de acesso
- Senhas criptografadas com bcrypt
- CORS configurável
- Controle de acesso baseado em roles
- Validação de entrada em todas as APIs

## 📞 Suporte

Para questões, bugs ou sugestões:

- 📧 Email: suporte@epiguard.com.br
- 🐛 Issues: [GitHub Issues](https://github.com/EugenioNMNeto/EPI_GUARD/issues)
- 📖 Documentação: [Docs](https://epiguard.com.br/docs)

## 📄 Licença

Este projeto é propriedade da equipe EPI-GUARD.

---

**Desenvolvido com ❤️ pela equipe EPI-GUARD**
