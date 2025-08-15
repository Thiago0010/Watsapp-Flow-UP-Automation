import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const { phone, message, contactName } = await request.json()

    if (!phone || !message) {
      return NextResponse.json(
        {
          success: false,
          error: "Phone and message are required",
        },
        { status: 400 },
      )
    }

    // Check if WhatsApp is connected
    if (!globalThis.whatsappConnected || !globalThis.globalPage) {
      return NextResponse.json(
        {
          success: false,
          error: "WhatsApp not connected. Please connect first.",
        },
        { status: 400 },
      )
    }

    console.log(`[v0] Sending real message to ${contactName} (${phone})`)

    const formattedPhone = formatPhoneNumber(phone)
    const result = await sendRealWhatsAppMessage(formattedPhone, message, contactName)

    if (result.success) {
      console.log(`[v0] Message sent successfully to ${contactName}`)
      return NextResponse.json({
        success: true,
        message: "Real message sent via WhatsApp Web",
        phone: formattedPhone,
        timestamp: new Date().toISOString(),
        realSend: true,
      })
    } else {
      throw new Error(result.error)
    }
  } catch (error: any) {
    console.error("[v0] Failed to send real message:", error)
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to send message",
        realSend: true,
      },
      { status: 500 },
    )
  }
}

function formatPhoneNumber(phone: string): string {
  // Remove all non-digits
  const digits = phone.replace(/\D/g, "")

  // Add Brazil country code if not present
  if (digits.length === 11 && digits.startsWith("11")) {
    return `55${digits}`
  } else if (digits.length === 10) {
    return `5511${digits}`
  } else if (digits.length === 13 && digits.startsWith("55")) {
    return digits
  }

  return digits
}

async function sendRealWhatsAppMessage(phone: string, message: string, contactName: string) {
  try {
    const page = globalThis.globalPage
    if (!page) {
      throw new Error("WhatsApp page not available")
    }

    console.log(`[v0] Opening chat with ${phone}`)

    // Navigate to specific chat
    const chatUrl = `https://web.whatsapp.com/send?phone=${phone}`
    await page.goto(chatUrl, { waitUntil: "networkidle2", timeout: 30000 })

    // Wait for chat to load
    await page.waitForSelector('div[data-testid="conversation-compose-box-input"]', { timeout: 15000 })

    console.log(`[v0] Chat loaded, typing message...`)

    // Click on message input
    await page.click('div[data-testid="conversation-compose-box-input"]')

    // Type the message
    await page.type('div[data-testid="conversation-compose-box-input"]', message, { delay: 50 })

    // Wait a moment for message to be typed
    await page.waitForTimeout(1000)

    console.log(`[v0] Sending message...`)

    // Send the message
    await page.click('button[data-testid="compose-btn-send"]')

    // Wait for message to be sent (look for sent indicator)
    await page.waitForSelector('span[data-testid="msg-time"]', { timeout: 10000 })

    console.log(`[v0] Message sent successfully to ${contactName}`)

    return {
      success: true,
      message: "Message sent via real WhatsApp Web",
    }
  } catch (error: any) {
    console.error(`[v0] Error sending message to ${contactName}:`, error)
    return {
      success: false,
      error: error?.message || "Failed to send WhatsApp message",
    }
  }
}
