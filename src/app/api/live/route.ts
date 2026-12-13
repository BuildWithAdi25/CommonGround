import { liveBus } from "@/lib/server/liveBus";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const sendChunk = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup?.();
        }
      };

      const unsubscribe = liveBus.subscribe((event) => {
        sendChunk(`event: update\ndata: ${JSON.stringify(event)}\n\n`);
      });

      const heartbeat = setInterval(() => {
        sendChunk(`: heartbeat\n\n`);
      }, 25_000);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        req.signal.removeEventListener("abort", onAbort);
        try {
          controller.close();
        } catch {
          // Stream may already be closed
        }
      };

      const onAbort = () => {
        cleanup?.();
      };

      req.signal.addEventListener("abort", onAbort, { once: true });

      sendChunk(
        `event: connected\ndata: ${JSON.stringify({
          ok: true,
          timestamp: new Date().toISOString(),
        })}\n\n`
      );
    },
    cancel() {
      cleanup?.();
    },
  });

  const headers = new Headers({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    "X-Content-Type-Options": "nosniff",
  });

  const allowedOrigin = process.env.ALLOWED_ORIGIN;
  const origin = req.headers.get("origin");
  if (allowedOrigin && origin === allowedOrigin) {
    headers.set("Access-Control-Allow-Origin", allowedOrigin);
    headers.set("Vary", "Origin");
  }

  return new Response(stream, { status: 200, headers });
}
