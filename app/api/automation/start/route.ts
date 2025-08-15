import { type NextRequest, NextResponse } from "next/server"

let automationQueue: any[] = []
let automationConfig: any = null
let automationRunning = false
let automationStats = {
  pending: 0,
  processing: 0,
  completed: 0,
  failed: 0,
  total: 0,
}

export async function POST(request: NextRequest) {
  try {
    const { contacts, config } = await request.json()

    // Validate input
    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No valid contacts provided",
        },
        { status: 400 },
      )
    }

    // Check WhatsApp connection
    if (!globalThis.whatsappConnected) {
      return NextResponse.json(
        {
          success: false,
          error: "WhatsApp must be connected before starting automation",
        },
        { status: 400 },
      )
    }

    const queueId = `automation_${Date.now()}`

    automationQueue = contacts.map((contact: any) => ({
      ...contact,
      status: "pending",
      attempts: 0,
      queueId,
    }))

    automationConfig = config
    automationRunning = true

    // Update stats
    automationStats = {
      pending: contacts.length,
      processing: 0,
      completed: 0,
      failed: 0,
      total: contacts.length,
    }

    console.log(`[v0] Started REAL automation queue ${queueId} with ${contacts.length} contacts`)
    console.log(`[v0] Config:`, config)

    // Start processing queue
    processAutomationQueue()

    return NextResponse.json({
      success: true,
      queueId,
      totalContacts: contacts.length,
      estimatedDuration: (contacts.length * (config.intervalTime / 1000)) / 60, // minutes
      startedAt: new Date().toISOString(),
      realAutomation: true,
    })
  } catch (error: any) {
    console.error("[v0] Automation start error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to start real automation",
      },
      { status: 500 },
    )
  }
}

async function processAutomationQueue() {
  console.log("[v0] Starting real queue processing...")

  while (automationRunning && automationQueue.length > 0) {
    const contact = automationQueue.find((c) => c.status === "pending")

    if (!contact) {
      console.log("[v0] No more pending contacts")
      break
    }

    try {
      // Update status to processing
      contact.status = "processing"
      automationStats.pending--
      automationStats.processing++

      console.log(`[v0] Processing contact: ${contact.name} (${contact.phone})`)

      // Get appropriate message for funnel
      let message = automationConfig.messages.msgFunnel1
      if (contact.funnel === 2) message = automationConfig.messages.msgFunnel2
      if (contact.funnel === 3) message = automationConfig.messages.msgFunnel3

      // Personalize message
      message = message.replace("{nome}", contact.name)

      // Send real message
      const response = await fetch("/api/whatsapp/send-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: contact.phone,
          message,
          contactName: contact.name,
        }),
      })

      const result = await response.json()

      if (result.success) {
        contact.status = "completed"
        contact.sentAt = new Date().toISOString()
        automationStats.processing--
        automationStats.completed++

        console.log(`[v0] Successfully sent to ${contact.name}`)

        // Move Trello card if configured
        if (automationConfig.cardMovementConfig) {
          await moveTrelloCard(contact)
        }
      } else {
        throw new Error(result.error)
      }
    } catch (error: any) {
      console.error(`[v0] Failed to process ${contact.name}:`, error)
      contact.status = "failed"
      contact.error = error.message
      contact.attempts++
      automationStats.processing--
      automationStats.failed++
    }

    // Wait for configured interval
    await new Promise((resolve) => setTimeout(resolve, automationConfig.intervalTime))
  }

  automationRunning = false
  console.log("[v0] Queue processing completed")
}

async function moveTrelloCard(contact: any) {
  try {
    let targetListId = null

    if (contact.funnel === 1) {
      targetListId = automationConfig.cardMovementConfig.funnel2ListId
    } else if (contact.funnel === 2) {
      targetListId = automationConfig.cardMovementConfig.funnel3ListId
    } else if (contact.funnel === 3) {
      targetListId = automationConfig.cardMovementConfig.finalListId
    }

    if (targetListId) {
      // Move card via Trello API (implementation would go here)
      console.log(`[v0] Moving card ${contact.id} to list ${targetListId}`)
    }
  } catch (error: any) {
    console.error(`[v0] Failed to move card for ${contact.name}:`, error)
  }
}

// Export queue status for status API
export { automationQueue, automationStats, automationRunning }
