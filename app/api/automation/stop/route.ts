import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const { automationQueue, automationStats } = await import("./start/route")

    console.log("[v0] Graceful shutdown initiated for REAL automation")

    // Signal to stop processing
    globalThis.automationRunning = false

    // Wait for current operation to complete
    await new Promise((resolve) => setTimeout(resolve, 2000))

    const summary = {
      stoppedAt: new Date().toISOString(),
      totalProcessed: automationStats.completed + automationStats.failed,
      successCount: automationStats.completed,
      failureCount: automationStats.failed,
      pendingCount: automationStats.pending,
      reason: "user_requested",
      realAutomation: true,
    }

    console.log("[v0] Real automation shutdown complete:", summary)

    return NextResponse.json({
      success: true,
      message: "Real automation stopped gracefully",
      summary,
    })
  } catch (error: any) {
    console.error("[v0] Automation stop error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to stop real automation gracefully",
      },
      { status: 500 },
    )
  }
}
