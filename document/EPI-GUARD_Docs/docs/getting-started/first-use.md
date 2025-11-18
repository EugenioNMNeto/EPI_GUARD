# Primeiro Uso

Este guia irá ajudá-lo a dar os primeiros passos no EPI-GUARD após a instalação e configuração.

## Iniciando o Sistema

### 1. Inicie o Backend

```bash
cd backend
# Ative o ambiente virtual se ainda não estiver ativo
.venv\Scripts\activate  # Windows
# source .venv/bin/activate  # Linux/Mac

uvicorn app.main:app --reload
```

Você verá:
```
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Started reloader process
INFO:     Started server process
INFO:     Waiting for application startup.
INFO:     Application startup complete.
```

### 2. Inicie o Frontend (em outro terminal)

```bash
cd frontend
npm run dev
```

Você verá:
```
  VITE v7.1.12  ready in 500 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

## Primeiro Acesso

### 1. Acesse o Sistema

Abra seu navegador e acesse: `http://localhost:5173`

Você verá a tela de login do EPI-GUARD.

### 2. Faça Login

Se você criou um usuário admin durante a configuração, use essas credenciais:

- **Email**: `admin@epiguard.com`
- **Senha**: `Admin123!`

!!! tip "Primeiro Login"
    Após o primeiro login bem-sucedido, você será redirecionado para o Dashboard.

## Explorando o Dashboard

### Visão Geral

O Dashboard mostra:

- **Total de Câmeras**: Número total de câmeras cadastradas
- **Câmeras Ativas**: Quantas estão atualmente ativas
- **Total de Alertas**: Número de alertas gerados
- **Alertas Não Resolvidos**: Alertas pendentes de ação
- **Total de Usuários**: Usuários cadastrados no sistema

### Menu de Navegação

No menu lateral esquerdo, você encontra:

- 🏠 **Início**: Dashboard principal
- 📹 **Câmeras**: Gerenciamento de câmeras e monitoramento
- 👥 **Usuários**: Gerenciamento de usuários (apenas admin)
- 🏢 **Departamentos**: Gerenciamento de departamentos (apenas admin)

## Criando um Departamento

Departamentos são usados para organizar câmeras e controlar acesso de usuários.

### 1. Acesse Departamentos

Clique em **Departamentos** no menu lateral.

### 2. Adicione um Novo Departamento

1. Clique no botão **+ Novo Departamento**
2. Preencha os campos:
   - **Nome**: Ex: "Produção", "Almoxarifado", "Manutenção"
3. Clique em **Salvar**

!!! example "Exemplo"
    - Nome: **Linha de Produção 1**
    - Status: **Ativo** ✓

## Cadastrando uma Câmera

### 1. Acesse Câmeras

Clique em **Câmeras** no menu lateral.

### 2. Adicione uma Nova Câmera

1. Clique no botão **+ Nova Câmera**
2. Preencha os campos:

**Informações Básicas:**
- **Nome**: Identificação da câmera (Ex: "Câmera Entrada Principal")
- **Localização**: Descrição do local (Ex: "Portão de Entrada - Setor A")
- **Departamento**: Selecione o departamento criado anteriormente

**Configuração de Stream:**
- **URL do Stream**: Endereço da câmera

**Tipos de Stream Suportados:**

=== "Webcam Local"
    ```
    local:0
    ```
    - `0` é o índice da webcam (geralmente 0 para a primeira)
    - Use `local:1`, `local:2` para outras webcams

=== "Stream RTSP"
    ```
    rtsp://usuario:senha@192.168.1.100:554/stream1
    ```

=== "Stream HTTP"
    ```
    http://192.168.1.100:8080/video
    ```

**Configuração de EPIs:**
- **EPIs Obrigatórios**: Selecione os EPIs que devem ser detectados

3. Clique em **Salvar**

!!! example "Exemplo Completo"
    ```
    Nome: Câmera Produção A1
    Localização: Linha de Montagem - Setor A
    Departamento: Produção
    URL do Stream: local:0
    EPIs Obrigatórios: helmet, safety-vest
    ```

## Selecionando EPIs para Detecção

O sistema pode detectar diversos EPIs. Para cada câmera, você pode selecionar quais são obrigatórios:

### EPIs Disponíveis

| EPI | Descrição |
|-----|-----------|
| `helmet` | Capacete de segurança |
| `safety-vest` | Colete de segurança |
| `face-mask` | Máscara facial |
| `gloves` | Luvas de proteção |
| `glasses` | Óculos de proteção |
| `shoes` | Calçado de segurança |
| `face-guard` | Protetor facial |
| `ear-muffs` | Protetor auricular |
| `safety-suit` | Macacão de segurança |

!!! tip "Dica de Seleção"
    Selecione apenas os EPIs realmente obrigatórios para aquele local específico. Isso reduz falsos positivos.

## Monitorando uma Câmera

### 1. Visualize a Câmera

1. Na tela de **Câmeras**, clique no ícone 👁️ (visualizar) na câmera desejada
2. Uma modal será aberta mostrando:
   - Stream de vídeo em tempo real
   - Detecções ativas
   - EPIs configurados
   - Última inferência executada

### 2. Entendendo as Detecções

As detecções aparecem na parte inferior da modal:

```
🎯 Detecções Ativas: 3
- person (95.2%)
- helmet (87.5%)
- safety-vest (92.1%)
```

### 3. Sistema de Alertas

Quando uma pessoa é detectada **SEM** um EPI obrigatório:

1. O sistema conta detecções consecutivas
2. Após **2 detecções consecutivas**, um alerta é enviado
3. Alertas são enviados via **Telegram** (se configurado)
4. Há um **cooldown de 5 minutos** entre alertas da mesma câmera

!!! warning "Alerta de Violação"
    ```
    🚨 ALERTA DE SEGURANÇA 🚨
    
    📍 Local: Câmera Produção A1
    🏢 Departamento: Linha de Montagem - Setor A
    ⏰ Horário: 16/11/2025 14:30:45
    
    ⚠️ VIOLAÇÃO DETECTADA:
    Pessoa detectada sem os seguintes EPIs obrigatórios:
    helmet, safety-vest
    ```

## Criando Novos Usuários

### 1. Acesse Usuários (Admin)

Clique em **Usuários** no menu lateral.

### 2. Adicione um Novo Usuário

1. Clique em **+ Novo Usuário**
2. Preencha os dados:

```
Nome: João Silva
Email: joao.silva@empresa.com
ou
Telefone: (11) 98765-4321

Senha: ********
Função: user ou admin
Departamentos: [Selecione um ou mais]
Status: Ativo ✓
```

3. Clique em **Salvar**

### Tipos de Usuários

**Admin:**
- Acesso total ao sistema
- Pode criar/editar/excluir usuários, câmeras e departamentos
- Visualiza todas as câmeras

**User:**
- Acesso restrito aos departamentos atribuídos
- Pode apenas visualizar câmeras de seus departamentos
- Não pode gerenciar usuários

!!! warning "Importante"
    Sempre deve existir pelo menos 1 admin ativo no sistema. O sistema impedirá que você delete ou desative o último admin.

## Configurando Alertas do Telegram

### 1. Crie um Bot no Telegram

1. Abra o Telegram e procure por [@BotFather](https://t.me/botfather)
2. Envie o comando `/newbot`
3. Siga as instruções e escolha um nome para seu bot
4. Copie o **token** fornecido

### 2. Obtenha seu Chat ID

1. Procure por [@userinfobot](https://t.me/userinfobot) no Telegram
2. Inicie uma conversa
3. O bot enviará seu **Chat ID**

### 3. Configure no Backend

Edite o arquivo `.env`:

```env
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=123456789
```

### 4. Reinicie o Backend

```bash
# Pare o servidor (CTRL+C)
# Inicie novamente
uvicorn app.main:app --reload
```

### 5. Teste os Alertas

1. Posicione-se na frente de uma câmera
2. **Não use** um EPI obrigatório (ex: capacete)
3. Aguarde alguns segundos
4. Você receberá um alerta no Telegram com foto da ocorrência!

## Ajustando Performance

### Se o Sistema Estiver Lento

Edite o `.env` e ajuste:

```env
# Reduza workers
CAMERA_INFERENCE_WORKERS=2

# Aumente intervalo entre detecções (120 = 2 minutos)
CAMERA_INFERENCE_INTERVAL_SECONDS=120

# Reduza resolução
CAMERA_MAX_FRAME_WIDTH=640
```

Reinicie o backend.

### Se Quiser Detecções Mais Frequentes

```env
# Aumente workers (se tiver CPU/GPU potente)
CAMERA_INFERENCE_WORKERS=8

# Reduza intervalo (30 = a cada 30 segundos)
CAMERA_INFERENCE_INTERVAL_SECONDS=30

# Mantenha resolução boa
CAMERA_MAX_FRAME_WIDTH=960
```

## Fluxo de Trabalho Recomendado

### 1. Configuração Inicial
- [ ] Criar departamentos
- [ ] Cadastrar câmeras
- [ ] Configurar EPIs obrigatórios por câmera
- [ ] Criar usuários para cada departamento

### 2. Teste e Validação
- [ ] Testar cada câmera individualmente
- [ ] Validar detecções de EPIs
- [ ] Ajustar confiança se necessário
- [ ] Testar alertas do Telegram

### 3. Monitoramento
- [ ] Verificar dashboard diariamente
- [ ] Revisar alertas não resolvidos
- [ ] Ajustar configurações conforme necessário

## Dicas de Uso

!!! tip "Melhor Posicionamento de Câmeras"
    - Instale em altura de 2-3 metros
    - Aponte para áreas de entrada/saída
    - Evite contra-luz
    - Mantenha lente limpa

!!! tip "Otimizando Detecções"
    - Use iluminação adequada
    - EPIs com cores contrastantes são melhor detectados
    - Evite obstruções no campo de visão

!!! tip "Gestão de Alertas"
    - Configure cooldown adequado (5-10 min)
    - Revise alertas periodicamente
    - Ajuste EPIs obrigatórios conforme a realidade

## Próximos Passos

Agora que você já usou o sistema:

1. Explore a [documentação da API](../api/overview.md) para integrações
2. Aprenda sobre a [arquitetura do sistema](../architecture/overview.md)
3. Configure [deployment em produção](../guides/deployment.md)
4. Leia sobre [segurança e boas práticas](../guides/security.md)

## Precisa de Ajuda?

- 📖 [Troubleshooting](../guides/troubleshooting.md)
- 📧 Email: suporte@epiguard.com.br
- 🐛 [GitHub Issues](https://github.com/EugenioNMNeto/EPI_GUARD/issues)
