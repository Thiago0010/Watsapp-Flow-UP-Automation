# Sistema Empresarial de Automação Trello-WhatsApp

## Descrição
Sistema profissional de automação que integra Trello com WhatsApp Web para envio automatizado de mensagens personalizadas através de funis de vendas.

## Características Principais
- ✅ **Integração Real com WhatsApp Web** via Puppeteer
- ✅ **Sistema de Filas Empresarial** com rate limiting seguro
- ✅ **Monitoramento em Tempo Real** com logs detalhados
- ✅ **Movimentação Automática de Cards** no Trello
- ✅ **3 Funis de Vendas** configuráveis
- ✅ **Interface de Monitoramento** estilo enterprise

## Requisitos do Sistema
- Node.js 18+ 
- Chrome/Chromium instalado
- Conta Trello com API habilitada
- WhatsApp Web compatível

## Instalação

1. **Clone o projeto**
\`\`\`bash
git clone <repository-url>
cd trello-whatsapp-automation
\`\`\`

2. **Instale as dependências**
\`\`\`bash
npm install
\`\`\`

3. **Configure as variáveis de ambiente**
\`\`\`bash
# Opcional: adicione suas configurações no .env.local
NEXT_PUBLIC_APP_NAME="Automação Empresarial"
\`\`\`

4. **Execute o projeto**
\`\`\`bash
npm run dev
\`\`\`

## Configuração

### 1. Trello API
- Acesse: https://trello.com/app-key
- Copie sua API Key e Token
- Obtenha o Board ID do seu quadro

### 2. WhatsApp Web
- O sistema abrirá automaticamente o navegador
- Escaneie o QR code com seu WhatsApp
- Aguarde a confirmação de conexão

### 3. Configuração de Funis
- Configure as mensagens para cada funil (1, 2, 3)
- Defina os IDs das listas de destino no Trello
- Ajuste o intervalo de envio (mínimo 3 segundos)

## Uso Empresarial

### Fluxo de Trabalho
1. **Conectar Trello** - Validar credenciais e carregar contatos
2. **Conectar WhatsApp** - Escanear QR code e verificar conexão
3. **Configurar Funis** - Personalizar mensagens e destinos
4. **Iniciar Automação** - Processar fila com monitoramento
5. **Acompanhar Progresso** - Logs em tempo real e estatísticas

### Recursos de Monitoramento
- **Indicadores de Saúde** - Status de WhatsApp, Trello e Fila
- **Logs em Tempo Real** - Terminal estilo enterprise
- **Estatísticas Detalhadas** - Taxa de sucesso, falhas, progresso
- **Histórico de Envios** - Rastreamento completo de atividades

### Segurança e Compliance
- Rate limiting automático (mínimo 3s entre envios)
- Tratamento robusto de erros e reconexões
- Logs detalhados para auditoria
- Parada graceful da automação

## Estrutura do Projeto

\`\`\`
app/
├── page.tsx                    # Interface principal
├── api/
│   ├── whatsapp/
│   │   ├── initialize/         # Inicialização WhatsApp Web
│   │   ├── status/            # Verificação de conexão
│   │   └── send-message/      # Envio real de mensagens
│   └── automation/
│       ├── start/             # Gerenciamento de filas
│       ├── status/            # Monitoramento de progresso
│       └── stop/              # Parada graceful
\`\`\`

## Troubleshooting

### Problemas Comuns
- **QR Code não aparece**: Verifique se o Chrome está instalado
- **Conexão falha**: Aguarde 30s e tente novamente
- **Mensagens não enviam**: Verifique conexão WhatsApp e rate limiting
- **Cards não movem**: Confirme IDs das listas no Trello

### Logs de Debug
Todos os logs são exibidos no terminal da interface com timestamps e níveis de severidade.

## Suporte
Para suporte empresarial, consulte a documentação técnica ou entre em contato com o administrador do sistema.

---
**Versão Enterprise 2.0** - Sistema Profissional de Automação WhatsApp-Trello
