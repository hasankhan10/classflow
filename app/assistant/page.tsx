"use client";

import * as React from "react";
import {
  Bot,
  Check,
  Copy,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  User,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const QUICK_PROMPTS = [
  "Who has pending fees right now?",
  "How much fee did we collect this month?",
  "Give me today's student attendance summary.",
  "Show staff attendance summary for this month.",
  "List all active enquiries waiting for a demo.",
  "What exams are scheduled?",
];

function renderInline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="rounded bg-zinc-200/70 dark:bg-zinc-800 px-1 py-0.5 font-mono text-[0.9em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function renderMessage(content: string): React.ReactNode {
  return content.split("\n").map((line, i) => {
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) {
      return (
        <div key={i} className="flex gap-2 pl-1">
          <span className="text-muted-foreground">•</span>
          <span className="min-w-0 flex-1">{renderInline(bullet[1])}</span>
        </div>
      );
    }
    if (!line.trim()) return <div key={i} className="h-2" />;
    return <div key={i}>{renderInline(line)}</div>;
  });
}

const CHAT_STORAGE_KEY = "classflow:ai-chat-session:v1";
const MAX_HISTORY_MESSAGES = 10;

export default function AiAssistantPage() {
  const { config, role } = useInstituteConfig();
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const [recording, setRecording] = React.useState(false);
  const [transcribing, setTranscribing] = React.useState(false);
  const [copiedIdx, setCopiedIdx] = React.useState<number | null>(null);
  const endRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  // Restore active chat session (survives switching tabs & reloads)
  React.useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = sessionStorage.getItem(CHAT_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as ChatMessage[];
          if (Array.isArray(parsed)) setMessages(parsed);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  React.useEffect(() => {
    if (streaming) return;
    try {
      sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage errors
    }
  }, [messages, streaming]);
  const recorderRef = React.useRef<{
    stopRecording: (cb: () => void) => void;
    getBlob: () => Blob;
    destroy: () => void;
  } | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const liveChunksRef = React.useRef<Blob[]>([]);
  const liveBusyRef = React.useRef(false);
  const liveSessionRef = React.useRef(0);
  const baseInputRef = React.useRef("");

  React.useEffect(() => {
    return () => {
      recorderRef.current?.destroy();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopAndTranscribe = (autoSend: boolean) => {
    const rec = recorderRef.current;
    if (!rec) return;
    // Invalidate any in-flight live preview request so it can NEVER overwrite input after Stop/Send
    liveSessionRef.current += 1;
    recorderRef.current = null;
    setRecording(false);
    setTranscribing(true);
    if (autoSend) setInput("");
    rec.stopRecording(async () => {
      try {
        const blob = rec.getBlob();
        rec.destroy();
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        liveChunksRef.current = [];

        const fd = new FormData();
        fd.append("file", blob, "recording.webm");
        const res = await fetch("/api/transcribe", { method: "POST", body: fd });
        const data = (await res.json()) as { text?: string; error?: string };
        if (!res.ok) throw new Error(data.error || "Could not transcribe audio");

        const base = baseInputRef.current.trim();
        const finalText = [base, data.text?.trim()].filter(Boolean).join(" ").trim();
        if (finalText) {
          if (autoSend) {
            setInput("");
            setTranscribing(false);
            await sendMessage(finalText);
            return;
          }
          setInput(finalText);
        } else {
          toast("No speech detected. Try speaking closer to the mic.");
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Voice transcription failed"
        );
      } finally {
        setTranscribing(false);
      }
    });
  };

  const toggleRecording = async () => {
    if (transcribing || streaming) return;

    if (recording && recorderRef.current) {
      stopAndTranscribe(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const { default: RecordRTC } = await import("recordrtc");
      baseInputRef.current = input;
      liveChunksRef.current = [];
      liveBusyRef.current = false;
      const thisSession = (liveSessionRef.current += 1);

      const rec = new RecordRTC(stream, {
        type: "audio",
        mimeType: "audio/webm",
        numberOfAudioChannels: 1,
        timeSlice: 2200,
        ondataavailable: (chunk: Blob) => {
          if (!chunk || chunk.size === 0) return;
          if (liveSessionRef.current !== thisSession || !recorderRef.current) return;
          liveChunksRef.current.push(chunk);
          if (liveBusyRef.current) return;
          liveBusyRef.current = true;
          const partial = new Blob(liveChunksRef.current, { type: "audio/webm" });
          const fd = new FormData();
          fd.append("file", partial, "live.webm");
          fetch("/api/transcribe?mode=live", { method: "POST", body: fd })
            .then((r) => (r.ok ? r.json() : null))
            .then((data: { text?: string } | null) => {
              if (
                !data?.text ||
                liveSessionRef.current !== thisSession ||
                !recorderRef.current
              ) {
                return;
              }
              const base = baseInputRef.current.trim();
              setInput([base, data.text.trim()].filter(Boolean).join(" "));
            })
            .catch(() => {})
            .finally(() => {
              liveBusyRef.current = false;
            });
        },
      });
      streamRef.current = stream;
      recorderRef.current = rec;
      rec.startRecording();
      setRecording(true);
    } catch {
      toast.error("Microphone permission denied or unavailable");
    }
  };

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const sendMessage = async (text: string) => {
    const prompt = text.trim();
    if (!prompt || streaming) return;

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: prompt },
    ];
    setMessages([...nextMessages, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);

    try {
      const res = await fetch("/api/ai-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages.slice(-MAX_HISTORY_MESSAGES) }),
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        throw new Error(err.error || "Could not get AI response");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (!chunk) continue;
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = {
            role: "assistant",
            content: (last?.content ?? "") + chunk,
          };
          return updated;
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      toast.error(msg);
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: `Sorry, I couldn't answer that: ${msg}`,
        };
        return updated;
      });
    } finally {
      setStreaming(false);
    }
  };

  const handleCopy = (content: string, idx: number) => {
    navigator.clipboard.writeText(content);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  return (
    <div className="flex h-[calc(100dvh-10rem)] md:h-[calc(100dvh-7.5rem)] flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-foreground">
              {config.name} AI Assistant
            </h1>
            <p className="truncate text-[11px] text-muted-foreground capitalize">
              Live database insights • {role} access
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setMessages([]);
              try {
                sessionStorage.removeItem(CHAT_STORAGE_KEY);
              } catch {
                // Ignore storage errors
              }
            }}
            disabled={streaming}
            className="h-8 text-xs shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Chat
          </Button>
        )}
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <Bot className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
              Ask anything about your institute
            </h2>
            <p className="mt-1 text-xs text-muted-foreground max-w-md">
              I read your live Supabase data directly—fees, pending dues,
              attendance, staff records, enquiries, exams, and routines.
            </p>

            <div className="mt-6 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 px-3.5 py-2.5 text-left text-xs font-medium text-foreground transition-colors hover:border-brand/50 hover:bg-brand-soft/40 cursor-pointer touch-manipulation"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4">
            {messages.map((msg, idx) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={idx}
                  className={cn(
                    "flex items-start gap-2.5",
                    isUser && "flex-row-reverse"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border",
                      isUser
                        ? "border-brand bg-brand text-brand-foreground"
                        : "border-border bg-muted text-foreground"
                    )}
                  >
                    {isUser ? (
                      <User className="h-3.5 w-3.5" />
                    ) : (
                      <Bot className="h-3.5 w-3.5" />
                    )}
                  </div>

                  <div
                    className={cn(
                      "group relative max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed",
                      isUser
                        ? "bg-brand text-brand-foreground rounded-tr-sm whitespace-pre-wrap"
                        : "border border-border bg-zinc-50/80 dark:bg-zinc-900/60 text-foreground rounded-tl-sm"
                    )}
                  >
                    {msg.content ? (
                      isUser ? (
                        msg.content
                      ) : (
                        <div className="space-y-0.5">{renderMessage(msg.content)}</div>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Checking live data...
                      </span>
                    )}

                    {!isUser && msg.content && (
                      <div className="mt-2 pt-1 border-t border-border/50">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.content, idx)}
                          className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {copiedIdx === idx ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-500" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (recording) {
            stopAndTranscribe(true);
          } else {
            sendMessage(input);
          }
        }}
        className="shrink-0 border-t border-border bg-surface p-3"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (recording) {
                  stopAndTranscribe(true);
                } else if (input.trim() && !streaming && !transcribing) {
                  void sendMessage(input);
                }
              }
            }}
            placeholder={
              recording
                ? "Listening... tap stop when done"
                : transcribing
                ? "Transcribing voice..."
                : "Ask about fees, students, staff attendance, exams..."
            }
            disabled={streaming || transcribing}
            className="min-h-10 max-h-36 flex-1 resize-none overflow-y-auto rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm leading-5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
          <Button
            type="button"
            variant={recording ? "destructive" : "outline"}
            size="icon"
            onClick={toggleRecording}
            disabled={streaming || transcribing}
            className={cn(
              "h-10 w-10 shrink-0 touch-manipulation",
              recording && "animate-pulse"
            )}
            aria-label={recording ? "Stop recording" : "Speak message"}
          >
            {transcribing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : recording ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={streaming || transcribing || (!recording && !input.trim())}
            className="h-10 px-4 shrink-0"
          >
            {streaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Send</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
