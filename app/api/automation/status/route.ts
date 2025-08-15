import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const { automationQueue, automationStats, automationRunning } = await import("./start/route")

    // Get recent updates (last 5 processed contacts)
    const recentUpdates = automationQueue
      .filter((contact: any) => contact.status === "completed" || contact.status === "failed")
      .slice(-5)
      .map((contact: any) => ({
        contactId: contact.id,
        contact: {
          name: contact.name,
          phone: contact.phone,
          funnel: contact.funnel,
        },
        status: contact.status === "completed" ? "success" : "failed",
        messageSent: contact.status === "completed",
        attempts: contact.attempts,
        timestamp: contact.sentAt || contact.updatedAt || new Date().toISOString(),
      }))

    const status = {
      queue: automationStats,
      updates: recentUpdates,
      completed: !automationRunning && automationStats.pending === 0,
      running: automationRunning,
      summary: {
        successRate: automationStats.total > 0 ? automationStats.completed / automationStats.total : 0,
        totalProcessed: automationStats.completed + automationStats.failed,
        remaining: automationStats.pending,
      },
      realAutomation: true,
    }

    return NextResponse.json(status)
  } catch (error: any) {
    console.error("[v0] Status check error:", error)
    return NextResponse.json(
      {
        queue: { pending: 0, processing: 0, completed: 0, failed: 0, total: 0 },
        updates: [],
        completed: false,
        error: error?.message,
        realAutomation: true,
      },
      { status: 500 },
    )
  }
}
