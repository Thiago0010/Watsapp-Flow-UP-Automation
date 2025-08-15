"use client"

import { useState, useEffect } from "react"

export default function TrelloWhatsAppAutomation() {
  // State variables
  const [trelloData, setTrelloData] = useState([])
  const [isRunning, setIsRunning] = useState(false)
  const [currentContactIndex, setCurrentContactIndex] = useState(0)
  const [connectionStatus, setConnectionStatus] = useState("disconnected")
  const [qrCodeUrl, setQrCodeUrl] = useState("")
  const [sessionId, setSessionId] = useState("")
  const [waitingForScan, setWaitingForScan] = useState(false)
  const [connectionVerified, setConnectionVerified] = useState(false)

  // Form states
  const [boardId, setBoardId] = useState("")
  const [apiKey, setApiKey] = useState("")
  const [apiToken, setApiToken] = useState("")
  const [intervalTime, setIntervalTime] = useState(5000) // Increased to 5 seconds for enterprise safety
  const [msgFunnel1, setMsgFunnel1] = useState("Olá {nome}, vimos que você está no funil 1. Gostaríamos de oferecer...")
  const [msgFunnel2, setMsgFunnel2] = useState(
    "Olá {nome}, vimos que você avançou para o funil 2. Aqui está uma oferta especial...",
  )
  const [msgFunnel3, setMsgFunnel3] = useState(
    "Olá {nome}, você chegou ao funil 3! Esta é nossa oferta final e exclusiva...",
  )

  // Progress states
  const [statusText, setStatusText] = useState("Sistema pronto - Conecte o WhatsApp")
  const [progressPercentage, setProgressPercentage] = useState(0)
  const [processedCount, setProcessedCount] = useState(0)
  const [totalContacts, setTotalContacts] = useState(0)
  const [history, setHistory] = useState([])
  const [logs, setLogs] = useState([])
  const [queueStatus, setQueueStatus] = useState({ pending: 0, processing: 0, completed: 0, failed: 0 })

  const [cardMovementConfig, setCardMovementConfig] = useState({
    funnel1ListId: "",
    funnel2ListId: "",
    funnel3ListId: "",
    finalListId: "",
  })

  const [systemHealth, setSystemHealth] = useState({
    whatsappConnected: false,
    trelloConnected: false,
    queueHealthy: true,
    lastHeartbeat: null,
  })

  useEffect(() => {
    startSystemMonitoring()
    return () => {
      // Cleanup on unmount
      if (isRunning) {
        stopAutomation()
      }
    }
  }, [])

  const startSystemMonitoring = () => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch("/api/whatsapp/status")
        const status = await response.json()

        setSystemHealth((prev) => ({
          ...prev,
          whatsappConnected: status.connected,
          lastHeartbeat: new Date().toISOString(),
        }))

        if (status.connected !== connectionVerified) {
          setConnectionVerified(status.connected)
          setConnectionStatus(status.connected ? "connected" : "disconnected")
        }
      } catch (error) {
        addLog("error", "System monitoring failed: " + error.message)
      }
    }, 10000) // Check every 10 seconds

    return () => clearInterval(interval)
  }

  const addLog = (level, message, data = null) => {
    const logEntry = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      level,
      message,
      data,
    }
    setLogs((prev) => [logEntry, ...prev.slice(0, 99)]) // Keep last 100 logs
    console.log(`[${level.toUpperCase()}] ${message}`, data)
  }

  const initializeWhatsApp = async () => {
    try {
      setConnectionStatus("initializing")
      addLog("info", "Initializing WhatsApp session...")

      const response = await fetch("/api/whatsapp/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })

      const result = await response.json()

      if (result.success) {
        setSessionId(result.sessionId)
        setQrCodeUrl(result.qrCode)
        setWaitingForScan(true)
        setConnectionStatus("waiting_qr")
        addLog("info", "QR Code generated successfully", { sessionId: result.sessionId })
        updateUIStatus("QR Code gerado - Escaneie com WhatsApp", "blue")
      } else {
        throw new Error(result.error || "Failed to initialize WhatsApp")
      }
    } catch (error) {
      addLog("error", "Failed to initialize WhatsApp", error)
      updateUIStatus("Erro ao inicializar WhatsApp: " + error.message, "red")
      setConnectionStatus("disconnected")
    }
  }

  const testTrelloConnection = async () => {
    if (!boardId || !apiKey || !apiToken) {
      updateUIStatus("Preencha todos os campos do Trello", "red")
      return
    }

    updateUIStatus("Validando credenciais do Trello...", "blue")
    addLog("info", "Testing Trello connection", { boardId })

    try {
      // First validate API credentials
      const authResponse = await fetch(`https://api.trello.com/1/members/me?key=${apiKey}&token=${apiToken}`)
      if (!authResponse.ok) throw new Error("Invalid Trello credentials")

      // Then test board access
      const boardResponse = await fetch(`https://api.trello.com/1/boards/${boardId}?key=${apiKey}&token=${apiToken}`)
      if (!boardResponse.ok) throw new Error("Board not found or no access")

      // Load cards with enhanced processing
      const cardsResponse = await fetch(
        `https://api.trello.com/1/boards/${boardId}/cards?key=${apiKey}&token=${apiToken}&customFieldItems=true`,
      )
      if (!cardsResponse.ok) throw new Error("Failed to load cards")

      const data = await cardsResponse.json()
      const processedData = processTrelloData(data)

      setTrelloData(processedData)
      setSystemHealth((prev) => ({ ...prev, trelloConnected: true }))
      updateUIStatus(`Trello conectado - ${processedData.length} contatos válidos encontrados`, "green")
      updateProgress(0, processedData.length)
      addLog("success", "Trello connection successful", {
        contactsFound: processedData.length,
        boardId,
      })
    } catch (error) {
      addLog("error", "Trello connection failed", error)
      setSystemHealth((prev) => ({ ...prev, trelloConnected: false }))
      updateUIStatus("Falha na conexão com o Trello: " + error.message, "red")
    }
  }

  const processTrelloData = (data) => {
    const validContacts = []
    const invalidContacts = []

    data.forEach((card) => {
      let phone = "Não encontrado"
      let funnel = 1
      const name = card.name?.trim()

      if (!name) {
        invalidContacts.push({ reason: "Nome vazio", cardId: card.id })
        return
      }

      if (card.desc) {
        const phonePatterns = [
          /\+55\s?\d{2}\s?9\d{4,5}[\s-]?\d{4}/g, // +55 11 99999-9999
          /\d{2}\s?9\d{4,5}[\s-]?\d{4}/g, // 11 99999-9999
          /\d{10,11}/g, // Simple 10-11 digit numbers
        ]

        for (const pattern of phonePatterns) {
          const match = card.desc.match(pattern)
          if (match) {
            phone = match[0].replace(/\D/g, "") // Clean phone number
            if (phone.length >= 10) break
          }
        }
      }

      // Extract funnel from custom fields or card position
      if (card.customFieldItems?.length > 0) {
        card.customFieldItems.forEach((field) => {
          if (field.idCustomField === "funnel_field_id") {
            funnel = Number.parseInt(field.value?.number) || 1
          }
        })
      }

      if (phone === "Não encontrado" || phone.length < 10) {
        invalidContacts.push({
          reason: "Telefone inválido",
          cardId: card.id,
          name,
          phone,
        })
        return
      }

      validContacts.push({
        id: card.id,
        name,
        phone,
        funnel: Math.min(Math.max(funnel, 1), 3), // Ensure funnel is 1-3
        status: "pending",
        attempts: 0,
        lastAttempt: null,
      })
    })

    if (invalidContacts.length > 0) {
      addLog("warning", `${invalidContacts.length} contacts skipped due to validation errors`, invalidContacts)
    }

    return validContacts
  }

  const startAutomation = async () => {
    if (isRunning) return

    // Pre-flight checks
    if (!connectionVerified || connectionStatus !== "connected") {
      updateUIStatus("WhatsApp deve estar conectado e verificado", "red")
      return
    }

    if (trelloData.length === 0) {
      updateUIStatus("Carregue os contatos do Trello primeiro", "red")
      return
    }

    if (!cardMovementConfig.funnel2ListId || !cardMovementConfig.funnel3ListId || !cardMovementConfig.finalListId) {
      updateUIStatus("Configure os IDs das listas de destino", "red")
      return
    }

    try {
      setIsRunning(true)
      addLog("info", "Starting automation", {
        totalContacts: trelloData.length,
        interval: intervalTime,
      })

      // Initialize queue
      const response = await fetch("/api/automation/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contacts: trelloData.filter((c) => c.status === "pending"),
          config: {
            intervalTime,
            cardMovementConfig,
            messages: { msgFunnel1, msgFunnel2, msgFunnel3 },
          },
        }),
      })

      const result = await response.json()

      if (result.success) {
        updateUIStatus("Automação iniciada - Processando fila...", "blue")
        startQueueMonitoring()
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      addLog("error", "Failed to start automation", error)
      updateUIStatus("Erro ao iniciar automação: " + error.message, "red")
      setIsRunning(false)
    }
  }

  const startQueueMonitoring = () => {
    const interval = setInterval(async () => {
      if (!isRunning) {
        clearInterval(interval)
        return
      }

      try {
        const response = await fetch("/api/automation/status")
        const status = await response.json()

        setQueueStatus(status.queue)
        updateProgress(status.queue.completed, status.queue.total)

        // Update contact statuses
        if (status.updates?.length > 0) {
          status.updates.forEach((update) => {
            const contact = trelloData.find((c) => c.id === update.contactId)
            if (contact) {
              contact.status = update.status
              contact.attempts = update.attempts
              contact.lastAttempt = update.timestamp
            }

            addToHistory(update.contact, update.status, update.messageSent)
          })
          setTrelloData([...trelloData])
        }

        // Check if automation completed
        if (status.completed) {
          setIsRunning(false)
          updateUIStatus("Automação concluída!", "green")
          addLog("success", "Automation completed", status.summary)
          clearInterval(interval)
        }
      } catch (error) {
        addLog("error", "Queue monitoring failed", error)
      }
    }, 2000) // Check every 2 seconds
  }

  const stopAutomation = async () => {
    try {
      const response = await fetch("/api/automation/stop", { method: "POST" })
      const result = await response.json()

      setIsRunning(false)
      updateUIStatus("Automação interrompida pelo usuário", "yellow")
      addLog("info", "Automation stopped by user", result.summary)
    } catch (error) {
      addLog("error", "Failed to stop automation gracefully", error)
      setIsRunning(false)
    }
  }

  // Update UI status
  const updateUIStatus = (status, color = "gray") => {
    setStatusText(status)
  }

  // Update progress
  const updateProgress = (current, total) => {
    const percentage = total > 0 ? Math.round((current / total) * 100) : 0
    setProgressPercentage(percentage)
    setProcessedCount(current)
    setTotalContacts(total)
  }

  // Add to history
  const addToHistory = (contact, status, messageSent) => {
    const newEntry = {
      id: Date.now(),
      contact,
      status,
      messageSent,
      timestamp: new Date().toLocaleTimeString(),
    }
    setHistory((prev) => [newEntry, ...prev.slice(0, 49)]) // Keep last 50 entries
  }

  return (
    <div className="min-h-screen p-6 bg-gray-100">
      <div className="max-w-6xl mx-auto bg-white rounded-xl shadow-md overflow-hidden">
        <div className="p-8">
          {/* Header with System Health */}
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Automação Empresarial Trello-WhatsApp</h1>
              <p className="text-gray-600">Sistema profissional de follow-up com monitoramento em tempo real</p>
            </div>
            <div className="flex items-center space-x-4">
              {/* System Health Indicators */}
              <div className="flex items-center space-x-2">
                <div
                  className={`w-3 h-3 rounded-full ${systemHealth.whatsappConnected ? "bg-green-500" : "bg-red-500"}`}
                ></div>
                <span className="text-sm text-gray-600">WhatsApp</span>
              </div>
              <div className="flex items-center space-x-2">
                <div
                  className={`w-3 h-3 rounded-full ${systemHealth.trelloConnected ? "bg-green-500" : "bg-red-500"}`}
                ></div>
                <span className="text-sm text-gray-600">Trello</span>
              </div>
              <div className="flex items-center space-x-2">
                <div
                  className={`w-3 h-3 rounded-full ${systemHealth.queueHealthy ? "bg-green-500" : "bg-yellow-500"}`}
                ></div>
                <span className="text-sm text-gray-600">Fila</span>
              </div>
            </div>
          </div>

          {/* Main Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            {/* Trello Configuration */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="font-semibold text-gray-700 mb-2">Configurações do Trello</h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Board ID</label>
                  <input
                    type="text"
                    value={boardId}
                    onChange={(e) => setBoardId(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                    placeholder="ID do board do Trello"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">API Key</label>
                  <input
                    type="text"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                    placeholder="Sua API Key do Trello"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Token</label>
                  <input
                    type="password"
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                    placeholder="Seu token do Trello"
                  />
                </div>
                <button
                  onClick={testTrelloConnection}
                  disabled={!boardId || !apiKey || !apiToken}
                  className="w-full bg-blue-100 text-blue-700 py-2 rounded-md hover:bg-blue-200 disabled:opacity-50 transition"
                >
                  Validar & Conectar
                </button>
              </div>
            </div>

            {/* Message Configuration */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="font-semibold text-gray-700 mb-2">Configurações de Mensagens</h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Intervalo Seguro (ms)</label>
                  <input
                    type="number"
                    value={intervalTime}
                    onChange={(e) => setIntervalTime(Math.max(3000, Number(e.target.value)))}
                    min="3000"
                    className="w-full p-2 border border-gray-300 rounded-md"
                    placeholder="Mínimo 3000ms"
                  />
                  <p className="text-xs text-gray-500 mt-1">Mínimo 3s para evitar bloqueios</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mensagem Funil 1</label>
                  <textarea
                    value={msgFunnel1}
                    onChange={(e) => setMsgFunnel1(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md h-16 text-sm"
                    placeholder="Use {nome} para personalizar"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mensagem Funil 2</label>
                  <textarea
                    value={msgFunnel2}
                    onChange={(e) => setMsgFunnel2(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md h-16 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mensagem Funil 3</label>
                  <textarea
                    value={msgFunnel3}
                    onChange={(e) => setMsgFunnel3(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md h-16 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Control Panel */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="font-semibold text-gray-700 mb-2">Painel de Controle</h2>
              <div className="flex flex-col h-full">
                <div className="flex-1">
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Status do Sistema</label>
                    <div className="text-sm text-gray-600 bg-white p-2 rounded border">{statusText}</div>
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Progresso</label>
                    <div className="w-full bg-gray-200 rounded-full h-3">
                      <div
                        className="bg-blue-600 h-3 rounded-full transition-all duration-300"
                        style={{ width: `${progressPercentage}%` }}
                      ></div>
                    </div>
                    <div className="text-right text-xs text-gray-500 mt-1">
                      {processedCount}/{totalContacts} ({progressPercentage}%)
                    </div>
                  </div>
                  {/* Queue Status */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Status da Fila</label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-yellow-100 p-2 rounded text-center">
                        <div className="font-semibold">{queueStatus.pending}</div>
                        <div>Pendente</div>
                      </div>
                      <div className="bg-blue-100 p-2 rounded text-center">
                        <div className="font-semibold">{queueStatus.processing}</div>
                        <div>Processando</div>
                      </div>
                      <div className="bg-green-100 p-2 rounded text-center">
                        <div className="font-semibold">{queueStatus.completed}</div>
                        <div>Concluído</div>
                      </div>
                      <div className="bg-red-100 p-2 rounded text-center">
                        <div className="font-semibold">{queueStatus.failed}</div>
                        <div>Falhou</div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <button
                    onClick={startAutomation}
                    disabled={!connectionVerified || trelloData.length === 0 || isRunning}
                    className="w-full bg-green-600 text-white py-2 rounded-md hover:bg-green-700 disabled:opacity-50 transition"
                  >
                    {isRunning ? "Executando..." : "Iniciar Automação"}
                  </button>
                  <button
                    onClick={stopAutomation}
                    disabled={!isRunning}
                    className="w-full bg-red-600 text-white py-2 rounded-md hover:bg-red-700 disabled:opacity-50 transition"
                  >
                    Parar Automação
                  </button>
                  <button
                    onClick={initializeWhatsApp}
                    disabled={waitingForScan || connectionVerified}
                    className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition"
                  >
                    {connectionVerified ? "WhatsApp Conectado" : "Conectar WhatsApp"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Card Movement Configuration */}
          <div className="bg-yellow-50 p-4 rounded-lg mb-6 border border-yellow-200">
            <h2 className="font-semibold text-gray-700 mb-2">⚙️ Configuração de Movimento de Cards</h2>
            <p className="text-sm text-gray-600 mb-3">
              Configure os IDs das listas para progressão automática dos cards após envio bem-sucedido
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Lista Funil 2 (ID)</label>
                <input
                  type="text"
                  value={cardMovementConfig.funnel2ListId}
                  onChange={(e) => setCardMovementConfig((prev) => ({ ...prev, funnel2ListId: e.target.value }))}
                  placeholder="ID da lista destino do funil 2"
                  className="w-full p-2 border border-gray-300 rounded-md text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Lista Funil 3 (ID)</label>
                <input
                  type="text"
                  value={cardMovementConfig.funnel3ListId}
                  onChange={(e) => setCardMovementConfig((prev) => ({ ...prev, funnel3ListId: e.target.value }))}
                  placeholder="ID da lista destino do funil 3"
                  className="w-full p-2 border border-gray-300 rounded-md text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Lista Final (ID)</label>
                <input
                  type="text"
                  value={cardMovementConfig.finalListId}
                  onChange={(e) => setCardMovementConfig((prev) => ({ ...prev, finalListId: e.target.value }))}
                  placeholder="ID da lista final (pós funil 3)"
                  className="w-full p-2 border border-gray-300 rounded-md text-sm"
                />
              </div>
            </div>
          </div>

          {/* WhatsApp Connection and Logs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* WhatsApp Connection */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="font-semibold text-gray-700 mb-2">Conexão WhatsApp Enterprise</h2>
              <div className="text-center">
                <div className="w-48 h-48 mx-auto border border-gray-300 rounded-lg flex items-center justify-center relative">
                  {connectionVerified ? (
                    <div className="text-green-500 text-center">
                      <div className="w-16 h-16 mx-auto mb-2 text-4xl">✓</div>
                      <p className="font-semibold">Conectado</p>
                      <p className="text-xs text-gray-500 mt-1">Sessão ativa</p>
                      {sessionId && <p className="text-xs text-gray-400 mt-1">ID: {sessionId.slice(0, 8)}...</p>}
                    </div>
                  ) : qrCodeUrl ? (
                    <img
                      src={qrCodeUrl || "/placeholder.svg"}
                      alt="QR Code do WhatsApp"
                      className="w-full h-full object-contain rounded"
                    />
                  ) : (
                    <div className="text-gray-500 text-center">
                      <div className="w-16 h-16 mx-auto mb-2 text-4xl">📱</div>
                      <p>Inicializar WhatsApp</p>
                      <p className="text-xs text-gray-500 mt-1">Clique no botão abaixo</p>
                    </div>
                  )}
                </div>

                <div className="mt-4">
                  {connectionVerified ? (
                    <div className="text-center">
                      <p className="text-sm text-green-600 font-semibold">WhatsApp conectado com sucesso!</p>
                      <p className="text-xs text-gray-500">Sistema pronto para automação</p>
                    </div>
                  ) : waitingForScan ? (
                    <div className="text-center">
                      <p className="text-sm text-blue-600">1. Abra WhatsApp no celular</p>
                      <p className="text-sm text-blue-600">2. Toque em ⋮ → Dispositivos conectados</p>
                      <p className="text-sm text-blue-600">3. Escaneie o QR code acima</p>
                      <div className="mt-2 p-2 bg-blue-50 rounded text-xs text-blue-700">Aguardando conexão...</div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-600">Clique em "Conectar WhatsApp" para começar</p>
                  )}
                </div>
              </div>
            </div>

            {/* System Logs */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="font-semibold text-gray-700 mb-2">Logs do Sistema</h2>
              <div className="overflow-y-auto max-h-60 bg-black text-green-400 p-3 rounded font-mono text-xs">
                {logs.length === 0 ? (
                  <div className="text-gray-500">Sistema iniciado - aguardando atividade...</div>
                ) : (
                  logs.map((log) => (
                    <div key={log.id} className="mb-1">
                      <span className="text-gray-400">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                      <span
                        className={`ml-2 ${
                          log.level === "error"
                            ? "text-red-400"
                            : log.level === "warning"
                              ? "text-yellow-400"
                              : log.level === "success"
                                ? "text-green-400"
                                : "text-blue-400"
                        }`}
                      >
                        {log.level.toUpperCase()}
                      </span>
                      <span className="ml-2">{log.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* History and Contacts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* History */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="font-semibold text-gray-700 mb-2">Histórico de Envios</h2>
              <div className="overflow-y-auto max-h-60">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">Contato</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">Funil</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">Hora</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {history.map((entry) => (
                      <tr key={entry.id} className="text-xs">
                        <td className="px-2 py-2">
                          <span
                            className={`inline-block w-2 h-2 rounded-full mr-1 ${
                              entry.status === "success" ? "bg-green-500" : "bg-red-500"
                            }`}
                          ></span>
                          {entry.status === "success" ? "✓" : "✗"}
                        </td>
                        <td className="px-2 py-2">
                          <div className="font-medium">{entry.contact.name}</div>
                          <div className="text-gray-500">{entry.contact.phone}</div>
                        </td>
                        <td className="px-2 py-2">
                          <span
                            className={`px-1 py-0.5 text-xs rounded ${
                              entry.contact.funnel === 1
                                ? "bg-blue-100 text-blue-800"
                                : entry.contact.funnel === 2
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-green-100 text-green-800"
                            }`}
                          >
                            F{entry.contact.funnel}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-gray-500">{entry.timestamp}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Loaded Contacts */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="font-semibold text-gray-700 mb-2">Contatos Carregados ({trelloData.length})</h2>
              <div className="overflow-y-auto max-h-60">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">Nome</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">Telefone</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">Funil</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {trelloData.map((contact) => (
                      <tr key={contact.id} className="hover:bg-gray-50 transition-colors text-xs">
                        <td className="px-2 py-2 font-medium">{contact.name}</td>
                        <td className="px-2 py-2 text-gray-600">{contact.phone}</td>
                        <td className="px-2 py-2">
                          <span
                            className={`px-1 py-0.5 text-xs rounded ${
                              contact.funnel === 1
                                ? "bg-blue-100 text-blue-800"
                                : contact.funnel === 2
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-green-100 text-green-800"
                            }`}
                          >
                            F{contact.funnel}
                          </span>
                        </td>
                        <td className="px-2 py-2">
                          <span
                            className={`inline-block w-2 h-2 rounded-full mr-1 ${
                              contact.status === "pending"
                                ? "bg-yellow-400"
                                : contact.status === "success"
                                  ? "bg-green-500"
                                  : "bg-red-500"
                            }`}
                          ></span>
                          <span className="text-xs">
                            {contact.status === "pending"
                              ? "Pendente"
                              : contact.status === "success"
                                ? "Enviado"
                                : "Falhou"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-8 text-center text-gray-500 text-sm">
        <p>Sistema Empresarial de Automação WhatsApp-Trello | Versão Enterprise 2.0</p>
      </footer>
    </div>
  )
}
