"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { site } from "@/lib/site";

type Msg = { role: "user" | "assistant"; content: string };

const STORE = "ikhlas_chat_v1";
const GREETING: Msg = {
  role: "assistant",
  content: "Assalam-o-Alaikum! I'm the IKHLAS admissions assistant. Ask me about DPT or BS Nursing: eligibility, fees, dates or how to apply. You can write in English or Roman Urdu.",
};
const SUGGESTIONS = ["How do I apply?", "DPT ki eligibility kya hai?", "BS Nursing fee kitni hai?", "Last date kab hai?"];

/** Turns URLs and the WhatsApp number in a reply into links. */
function linkify(text: string): ReactNode[] {
  return text.split(/(https?:\/\/[^\s)]+|0345 9599914)/g).map((part, i) => {
    if (/^https?:\/\//.test(part)) {
      const url = part.replace(/[.,;:!?]+$/, "");
      const rest = part.slice(url.length);
      const internal = url.startsWith(site.url);
      return (
        <span key={i}>
          <a href={internal ? url.slice(site.url.length) || "/" : url} target={internal ? undefined : "_blank"} rel="noopener noreferrer" className="break-all font-semibold text-teal-700 underline">
            {internal ? url.replace(/^https?:\/\//, "") : url}
          </a>
          {rest}
        </span>
      );
    }
    if (part === "0345 9599914")
      return (
        <a key={i} href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">
          {part}
        </a>
      );
    return part;
  });
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Restore this visitor's chat for the browser tab (cleared when the tab closes).
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as Msg[] | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from browser storage
      if (saved?.length) setMessages(saved);
    } catch {
      /* storage blocked */
    }
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-30)));
    } catch {
      /* storage blocked */
    }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    setBusy(true);
    const convo: Msg[] = [...messages, { role: "user", content: q.slice(0, 1500) }];
    setMessages([...convo, { role: "assistant", content: "" }]);
    const update = (content: string) => setMessages([...convo, { role: "assistant", content }]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The greeting is ours, not the model's, so it isn't sent.
        body: JSON.stringify({ messages: convo.filter((m) => m !== GREETING && m.content) }),
      });
      if (!res.ok || !res.body) {
        update((await res.text().catch(() => "")) || `Sorry, I couldn't answer right now. Please WhatsApp us on ${site.phone}.`);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        update(answer);
      }
      if (!answer.trim()) update(`Sorry, I couldn't answer that. Please WhatsApp us on ${site.phone}.`);
    } catch {
      update(`Sorry, the connection dropped. Please try again or WhatsApp us on ${site.phone}.`);
    } finally {
      setBusy(false);
    }
  }

  const started = messages.some((m) => m.role === "user");

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-[5.5rem] right-5 z-50 inline-flex items-center gap-2 rounded-full bg-teal-700 py-3 pl-4 pr-5 text-sm font-bold text-white shadow-xl shadow-navy-900/30 ring-2 ring-white transition hover:bg-teal-800 motion-safe:hover:scale-105"
          aria-label="Open the admissions chat assistant"
        >
          <MessageCircle className="h-5 w-5" aria-hidden /> Ask IKHLAS
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="IKHLAS admissions assistant"
          className="fixed inset-x-3 bottom-3 z-[60] flex h-[min(80dvh,620px)] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[380px]"
        >
          <header className="flex items-center gap-3 bg-navy-900 px-4 py-3 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-600">
              <MessageCircle className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">IKHLAS Admissions</p>
              <p className="text-xs text-white/70">AI assistant · replies in seconds</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Close chat">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-paper px-3 py-4" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <p
                  className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === "user" ? "rounded-br-md bg-teal-700 text-white" : "rounded-bl-md border border-line bg-white text-ink"
                  }`}
                >
                  {m.content ? (m.role === "assistant" ? linkify(m.content) : m.content) : <span className="inline-flex gap-1 py-1" aria-label="Typing"><Dot /><Dot d="150ms" /><Dot d="300ms" /></span>}
                </p>
              </div>
            ))}
            {!started && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-teal-600/40 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50">
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="border-t border-line bg-white p-3"
          >
            <div className="flex items-end gap-2">
              <label htmlFor="chat-input" className="sr-only">Your question</label>
              <textarea
                id="chat-input"
                ref={inputRef}
                rows={1}
                maxLength={1500}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Type your question…"
                className="max-h-28 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-line px-3 py-2.5 text-base focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 sm:text-sm"
              />
              <button type="submit" disabled={busy || !input.trim()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50" aria-label="Send">
                <Send className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
              <span>AI answers can be wrong. The admission office confirms everything.</span>
              <a href="/apply" className="shrink-0 rounded-full bg-accent px-3 py-1 text-xs font-bold text-navy-950 hover:bg-accent-600">Apply now</a>
            </div>
          </form>
        </section>
      )}
    </>
  );
}

function Dot({ d = "0ms" }: { d?: string }) {
  return <span className="h-1.5 w-1.5 rounded-full bg-slate-400 motion-safe:animate-bounce" style={{ animationDelay: d }} />;
}
