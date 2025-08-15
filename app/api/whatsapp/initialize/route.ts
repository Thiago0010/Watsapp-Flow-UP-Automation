import { type NextRequest, NextResponse } from "next/server"
import puppeteer from "puppeteer"

declare global {
  var whatsappConnected: boolean | undefined
  var whatsappSessionId: string | undefined
  var globalPage: any | undefined
  var globalBrowser: any | undefined
}

// Global variables to store browser and page instances
let browser: any = null
let page: any = null
let currentSessionId: string | null = null

export async function POST(request: NextRequest) {
  try {
    console.log("[v0] Initializing real WhatsApp Web connection...")

    // Generate unique session ID
    const sessionId = `wa_session_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`
    currentSessionId = sessionId

    if (browser) {
      await browser.close()
    }

    browser = await puppeteer.launch({
      headless: false, // Show browser for QR scanning
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--no-first-run",
        "--no-zygote",
        "--disable-gpu",
      ],
    })

    page = await browser.newPage()

    // Set user agent to avoid detection
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    )

    console.log("[v0] Navigating to WhatsApp Web...")
    await page.goto("https://web.whatsapp.com", {
      waitUntil: "networkidle2",
      timeout: 30000,
    })

    // Wait for QR code to appear
    console.log("[v0] Waiting for QR code...")
    await page.waitForSelector('div[data-testid="qr-code"]', { timeout: 30000 })

    // Extract QR code data
    const qrCodeElement = await page.$('div[data-testid="qr-code"] img')
    if (!qrCodeElement) {
      throw new Error("QR code not found")
    }

    const qrCodeSrc = await qrCodeElement.evaluate((img: any) => img.src)

    console.log("[v0] QR Code generated successfully")

    // Store global references
    globalThis.globalBrowser = browser
    globalThis.globalPage = page

    // Start monitoring for connection
    monitorWhatsAppConnection(sessionId)

    return NextResponse.json({
      success: true,
      sessionId,
      qrCode: qrCodeSrc,
      expiresIn: 300, // 5 minutes
      message: "Real WhatsApp Web session initialized",
    })
  } catch (error: any) {
    console.error("[v0] WhatsApp initialization error:", error)

    // Cleanup on error
    if (browser) {
      await browser.close()
      browser = null
      page = null
    }

    return NextResponse.json(
      {
        success: false,
        error: `Failed to initialize WhatsApp session: ${error?.message || error}`,
      },
      { status: 500 },
    )
  }
}

async function monitorWhatsAppConnection(sessionId: string) {
  if (!page) return

  try {
    // Wait for either QR code to disappear (connected) or timeout
    const connected = await Promise.race([
      page
        .waitForSelector('div[data-testid="qr-code"]', {
          hidden: true,
          timeout: 300000, // 5 minutes
        })
        .then(() => true),
      new Promise((resolve) => setTimeout(() => resolve(false), 300000)),
    ])

    if (connected) {
      console.log("[v0] WhatsApp connected successfully!")

      // Wait for chat interface to load
      await page.waitForSelector('div[data-testid="chat-list"]', { timeout: 10000 })

      // Store connection status using globalThis
      globalThis.whatsappConnected = true
      globalThis.whatsappSessionId = sessionId
    } else {
      console.log("[v0] WhatsApp connection timeout")
      globalThis.whatsappConnected = false
    }
  } catch (error: any) {
    console.error("[v0] Connection monitoring error:", error)
    globalThis.whatsappConnected = false
  }
}

// Export browser instance for other APIs
export { browser, page }
