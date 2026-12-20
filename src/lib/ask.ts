import { API_URL, ApiError, getToken, SESSION_ENDED, api } from "./api";

/* The portfolio assistant: a status call, and one streamed answer per question (server-sent events over a
   POST, read with fetch so the request can carry the bearer token and be cancelled). */

export type AskStatus = { enabled: boolean; model: string | null; provider: string | null; used: number; limit: number };
export type AskSource = { title: string; kind: "holding" | "insight" | "note" | "fees" | "exposure" };
export type AskEvent =
  | { type: "sources"; items: AskSource[] }
  | { type: "round" }
  | { type: "delta"; text: string }
  | { type: "tool"; name: string; label: string }
  | { type: "reset" }
  | { type: "done"; model: string }
  | { type: "error"; message: string }
  | { type: "usage"; used: number; limit: number }
  | { type: "scope"; label: string; holdings: number; carried: boolean }
  | { type: "wait"; seconds: number }
  | { type: "check"; unverified: string[] };
export type Turn = { role: "user" | "assistant"; content: string };

export const askStatus = () => api<AskStatus>("/api/ask/status");

export async function askStream(question: string, history: Turn[], onEvent: (e: AskEvent) => void, signal: AbortSignal): Promise<void> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/ask`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "text/event-stream", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ question, history }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "Can't reach Kosh right now. Check your internet and try again.");
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) window.dispatchEvent(new Event(SESSION_ENDED));
    throw new ApiError(res.status, data.error ?? "Something went wrong. Please try again.");
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let cut: number;
    while ((cut = buf.indexOf("\n\n")) >= 0) {
      const block = buf.slice(0, cut);
      buf = buf.slice(cut + 2);
      const data = block
        .split("\n")
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trimStart())
        .join("\n");
      if (!data) continue;
      try {
        onEvent(JSON.parse(data) as AskEvent);
      } catch {
        /* a malformed event is skipped, not fatal */
      }
    }
  }
}
