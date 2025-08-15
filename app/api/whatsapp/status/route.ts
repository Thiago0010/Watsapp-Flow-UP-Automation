import { type NextRequest, NextResponse } from "next/server"

declare global {
  var whatsappConnected: boolean | undefined
  var whatsappSessionId: string | undefined
  var globalPage: any | undefined
  var globalBrowser: any | undefined
}

export async function GET(request: NextRequest) {
  try {
    const connected = globalThis.whatsappConnected || false
    const sessionId = globalThis.whatsappSessionId || null

    let sessionInfo = null

    if (connected && globalThis.globalPage) {
      try {
        // Try to get user info from WhatsApp Web
        const userElement = await globalThis.globalPage.$('div[data-testid="default-user"]')
        if (userElement) {
          const userName = await userElement.evaluate(
            (el: any) => el.querySelector("span")?.textContent || "WhatsApp User",
          )

          sessionInfo = {
            name: userName,
            sessionId: sessionId?.slice(0, 12) + "...",
            connectedAt: new Date().toISOString(),
            status: "active",
          }
        }
      } catch (error: any) {
        console.log("[v0] Could not fetch user info:", error?.message || error)
      }
    }

    console.log(`[v0] WhatsApp status check: ${connected ? "CONNECTED" : "DISCONNECTED"}`)

    return NextResponse.json({
      connected,
      status: connected ? "active" : "disconnected",
      lastHeartbeat: new Date().toISOString(),
      sessionInfo,
      realConnection: true, // Indicate this is a real connection
    })
  } catch (error: any) {
    console.error("[v0] Status check error:", error?.message || error)
    return NextResponse.json(
      {
        connected: false,
        status: "error",
        error: error?.message || "Unknown error",
        realConnection: true,
      },
      { status: 500 },
    )
  }
}
