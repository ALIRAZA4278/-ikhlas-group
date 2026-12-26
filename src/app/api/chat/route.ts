import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { CHAT_SYSTEM_PROMPT, liveAdmissionInfo } from "@/lib/chat-knowledge";
import { site } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Public admissions chatbot. POST { messages: [{ role, content }] } and the answer streams back as plain text.
 * The API key stays on the server (ANTHROPIC_API_KEY). CHAT_MODEL picks the model (default claude-opus-5-5).
 */

export const runtime = "nodejs";

const MODEL = process.env.CHAT_MODEL || "claude-opus-5-5";
// Server-side refusal fallback: supported on Opus 5.5 / Opus 5 / Fable 5.1 / Sonnet 5.5 (not Haiku).
const SUPPORTS_FALLBACK = /^claude-(opus-5|fable-5-1|sonnet-5-5)/.test(MODEL);

const Body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(1500) }))
    .min(1)
    .max(30)
    .refine((m) => m[0].role === "user" && m[m.length - 1].role === "user", "Conversation must start and end with the student."),
});

// Abuse limit per visitor (single server instance): 10 messages a minute, 60 an hour.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 60 * 60_000)) hits.delete(k);
  return recent.filter((t) => now - t < 60_000).length > 10 || recent.length > 60;
}

const CONTACT = `Please WhatsApp us on ${site.phone} or call ${site.admissionPhones[0]} (${site.hours}).`;

async function settings() {
  try {
    const { data } = await createAdminClient().from("settings").select("session_name, fees, deadlines, test_dates").single();
    return data;
  } catch {
    return null;
  }
}

let client: Anthropic | null = null;

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return new Response("The chat assistant isn't switched on yet.", { status: 503 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  if (limited(ip)) return new Response(`You're sending messages very quickly. Please wait a minute and try again, or ${CONTACT}`, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response("Please type your question again.", { status: 400 });
  // Keep only the latest turns so long chats stay cheap.
  const history = parsed.data.messages.slice(-12);
  if (history[0].role !== "user") history.shift();

  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });
  client ??= new Anthropic();

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: "low" },
    system: [
      // Fixed knowledge first (cached), then the live values, which can change at any time.
      { type: "text", text: CHAT_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
      { type: "text", text: liveAdmissionInfo(await settings(), today) },
    ],
    messages: history,
    ...(SUPPORTS_FALLBACK ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sent = false;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            sent = true;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal")
          controller.enqueue(encoder.encode(`${sent ? "\n\n" : ""}Sorry, I can't help with that here. For admission questions, ${CONTACT}`));
        else if (!sent) controller.enqueue(encoder.encode(`Sorry, I couldn't answer that. ${CONTACT}`));
      } catch (err) {
        if (err instanceof Anthropic.RateLimitError) console.error("chat: rate limited by Anthropic");
        else if (err instanceof Anthropic.AuthenticationError) console.error("chat: ANTHROPIC_API_KEY is invalid");
        else if (err instanceof Anthropic.APIError) console.error("chat: API error", err.status, err.message);
        else console.error("chat: failed", err);
        controller.enqueue(encoder.encode(`${sent ? "\n\n" : ""}Sorry, the assistant is having trouble right now. ${CONTACT}`));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
