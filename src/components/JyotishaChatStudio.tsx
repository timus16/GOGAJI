import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Send, Trash2, Wallet, X } from "lucide-react";
import { useChart } from "~/components/ChartProvider";
import { useLanguage } from "~/components/LanguageProvider";
import { WalletTopupModal, type LedgerEntry } from "~/components/WalletTopupModal";
import type { BirthInput } from "~/lib/astro";
import type { ChartMemorySnapshot, ChatLanguage } from "~/lib/jyotisha-memory";

interface ThreadItem {
  id: string;
  title: string;
  chartSummary: string;
  memoryNotes: string[];
  language: ChatLanguage;
  updated_at: string;
}

interface MessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  creditsCharged?: number;
  degraded?: boolean;
  created_at: string;
}

const DEFAULT_BIRTH: BirthInput = {
  name: "",
  date: "1996-08-14",
  time: "09:30",
  timezone: "Asia/Kolkata",
  place: "Jaipur, India",
  latitude: 26.9124,
  longitude: 75.7873,
};

const LANGUAGE_OPTIONS: readonly { id: ChatLanguage; label: string }[] = [
  { id: "en", label: "English" },
  { id: "hinglish", label: "Hinglish" },
  { id: "hi", label: "हिंदी" },
];

const STARTER_PROMPTS: Record<ChatLanguage, string[]> = {
  en: [
    "What does my current Mahādaśā say about career growth?",
    "Which house is strongest for marriage and stability?",
    "Suggest a simple weekly mantra suited to my chart.",
  ],
  hinglish: [
    "Meri current daśā career switch ke liye kaisi hai?",
    "Shaadi aur partnership ke liye kaunsa house strong hai?",
    "Mere chart ke hisaab se ek simple weekly upay batao.",
  ],
  hi: [
    "मेरी वर्तमान दशा करियर में बदलाव के लिए कैसी है?",
    "विवाह और स्थिरता के लिए कुंडली का कौन सा भाव मजबूत है?",
    "मेरी कुंडली के अनुसार एक सरल साप्ताहिक उपाय बताएं।",
  ],
};

function cityToLabel(place?: string): string {
  return place && place.trim() ? place.trim() : "Custom location";
}

export function JyotishaChatStudio() {
  const { chart } = useChart();
  const { t } = useLanguage();
  const initialBirth: BirthInput = chart?.input ?? DEFAULT_BIRTH;

  const [birthDate, setBirthDate] = useState(initialBirth.date);
  const [birthTime, setBirthTime] = useState(initialBirth.time);
  const [birthPlace, setBirthPlace] = useState(cityToLabel(initialBirth.place));
  const [birthLat, setBirthLat] = useState(String(initialBirth.latitude ?? 26.9124));
  const [birthLon, setBirthLon] = useState(String(initialBirth.longitude ?? 75.7873));
  const [timeZone, setTimeZone] = useState(initialBirth.timezone || "Asia/Kolkata");

  const [language, setLanguage] = useState<ChatLanguage>("hinglish");
  const [credits, setCredits] = useState<number>(5);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [walletOpen, setWalletOpen] = useState(false);

  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [memoryNotes, setMemoryNotes] = useState<string[]>([]);
  const [snapshot, setSnapshot] = useState<ChartMemorySnapshot | null>(null);

  const [composer, setComposer] = useState("");
  const [loadingInit, setLoadingInit] = useState(true);
  const [creatingThread, setCreatingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadWallet = useCallback(async () => {
    try {
      const res = await fetch("/api/wallet/status", {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        credits?: number;
        ledger?: LedgerEntry[];
      };
      if (typeof data.credits === "number") setCredits(data.credits);
      if (Array.isArray(data.ledger)) setLedger(data.ledger);
    } catch {
      // Quietly keep previous state
    }
  }, []);

  const openThread = useCallback(async (threadId: string) => {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/chat/threads/${encodeURIComponent(threadId)}`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        thread?: ThreadItem;
        messages?: MessageItem[];
        snapshot?: ChartMemorySnapshot | null;
      };
      if (data.thread) {
        setActiveThreadId(data.thread.id);
        setMemoryNotes(data.thread.memoryNotes ?? []);
        setLanguage(data.thread.language || "hinglish");
      }
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setSnapshot(data.snapshot ?? null);
    } catch {
      setError("Could not open this conversation.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [threadsRes] = await Promise.all([
          fetch("/api/chat/threads", {
            credentials: "include",
            headers: { Accept: "application/json" },
          }),
          loadWallet(),
        ]);
        if (!active || !threadsRes.ok) return;
        const data = (await threadsRes.json()) as {
          credits?: number;
          threads?: ThreadItem[];
        };
        if (typeof data.credits === "number") setCredits(data.credits);
        if (Array.isArray(data.threads) && data.threads.length > 0) {
          setThreads(data.threads);
          await openThread(data.threads[0].id);
        }
      } catch {
        // Initial load stays ready for a fresh conversation
      } finally {
        if (active) setLoadingInit(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWallet, openThread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  const currentBirthPayload = (): BirthInput | null => {
    const lat = Number(birthLat);
    const lon = Number(birthLon);
    if (!birthDate || !birthTime || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      return null;
    }
    return {
      name: "",
      date: birthDate.trim(),
      time: birthTime.trim(),
      timezone: timeZone.trim() || "Asia/Kolkata",
      place: birthPlace.trim() || "Custom location",
      latitude: lat,
      longitude: lon,
    };
  };

  const startNewThread = async (birthOverride?: BirthInput): Promise<string | null> => {
    const birth = birthOverride ?? currentBirthPayload();
    if (!birth) {
      setError("Please enter valid birth date, time, latitude, and longitude.");
      return null;
    }
    setCreatingThread(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/chat/threads", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ birth, language }),
      });
      const data = (await res.json()) as {
        thread?: ThreadItem;
        snapshot?: ChartMemorySnapshot;
        credits?: number;
        error?: string;
      };
      if (!res.ok || !data.thread) {
        throw new Error(data.error ?? "Could not start chart conversation.");
      }
      setThreads((prev) => [data.thread!, ...prev.filter((t) => t.id !== data.thread!.id)]);
      setActiveThreadId(data.thread.id);
      setMessages([]);
      setMemoryNotes(data.thread.memoryNotes ?? []);
      setSnapshot(data.snapshot ?? null);
      if (typeof data.credits === "number") setCredits(data.credits);
      return data.thread.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start chart conversation.");
      return null;
    } finally {
      setCreatingThread(false);
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const question = (textOverride ?? composer).trim();
    if (!question || sending) return;

    setError(null);
    setNotice(null);

    let threadId = activeThreadId;
    if (!threadId) {
      threadId = await startNewThread();
      if (!threadId) return;
    }

    setSending(true);
    if (!textOverride) setComposer("");

    const tempUserId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId,
        role: "user",
        content: question,
        created_at: new Date().toISOString(),
      },
    ]);

    try {
      const res = await fetch("/api/chat/send", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId, message: question, language }),
      });
      const data = (await res.json()) as {
        userMessage?: MessageItem;
        assistantMessage?: MessageItem;
        memoryNotes?: string[];
        credits?: number;
        refunded?: boolean;
        snapshot?: ChartMemorySnapshot;
        error?: string;
        code?: string;
      };

      if (res.status === 402 || data.code === "INSUFFICIENT_CREDITS") {
        setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
        setComposer(question);
        setCredits(0);
        setWalletOpen(true);
        return;
      }

      if (!res.ok || !data.assistantMessage) {
        throw new Error(data.error ?? "Could not get reply. Please try again.");
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempUserId),
        ...(data.userMessage ? [data.userMessage] : []),
        data.assistantMessage!,
      ]);
      if (Array.isArray(data.memoryNotes)) setMemoryNotes(data.memoryNotes);
      if (typeof data.credits === "number") setCredits(data.credits);
      if (data.snapshot) setSnapshot(data.snapshot);
      if (data.refunded) {
        setNotice("Live AI was offline — verified chart facts shown and your 1 credit was automatically refunded.");
      }
      void loadWallet();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
      setComposer(question);
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  const removeMemoryNote = async (index: number) => {
    if (!activeThreadId) return;
    const next = memoryNotes.filter((_, i) => i !== index);
    setMemoryNotes(next);
    try {
      await fetch(`/api/chat/threads/${encodeURIComponent(activeThreadId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memoryNotes: next }),
      });
    } catch {
      // Keep UI responsive
    }
  };

  const deleteThread = async (threadId: string) => {
    try {
      const res = await fetch(`/api/chat/threads/${encodeURIComponent(threadId)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) return;
      const remaining = threads.filter((t) => t.id !== threadId);
      setThreads(remaining);
      if (activeThreadId === threadId) {
        if (remaining.length > 0) {
          await openThread(remaining[0].id);
        } else {
          setActiveThreadId(null);
          setMessages([]);
          setMemoryNotes([]);
          setSnapshot(null);
        }
      }
    } catch {
      setError("Could not delete conversation.");
    }
  };

  const switchLanguage = async (next: ChatLanguage) => {
    setLanguage(next);
    if (!activeThreadId) return;
    try {
      await fetch(`/api/chat/threads/${encodeURIComponent(activeThreadId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: next }),
      });
    } catch {
      // Non-blocking preference sync
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
      <header className="flex flex-col gap-5 border-b border-gold/15 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-gold">
            {t("chat.eyebrow")}
          </p>
          <h1 className="display mt-1.5 text-balance text-2xl tracking-tight text-bone sm:text-4xl">
            {t("chat.title")}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-mute sm:text-base">
            Every reply is grounded strictly in your Lāhiri sidereal birth chart, active Vimśottarī daśā, and saved conversation memory. Start with 5 free credits — top up ₹29 or ₹49 anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setWalletOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2.5 whitespace-nowrap rounded-xl border border-gold/35 bg-gold/10 px-4 text-sm text-bone transition-colors hover:border-gold hover:bg-gold/15"
          >
            <Wallet size={16} className="text-gold" aria-hidden="true" />
            <span className="font-mono tabular-nums">{credits} credits</span>
            <span className="text-gold">· Top up</span>
          </button>
        </div>
      </header>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Main Editorial Consultation Canvas */}
        <section
          aria-label="Jyotiṣa consultation chat"
          className="flex min-h-[600px] flex-col rounded-2xl border border-gold/15 bg-white/[0.02]"
        >
          {/* Compact Workspace Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-bone">
                {snapshot ? snapshot.headline : "New chart consultation"}
              </p>
              <p className="truncate text-xs text-mute">
                {snapshot ? snapshot.dashaLabel : "Enter birth details on the right or ask directly"}
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-void/70 p-1" role="group" aria-label="Reply language">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void switchLanguage(opt.id)}
                  aria-pressed={language === opt.id}
                  className={`min-h-[34px] whitespace-nowrap rounded-md px-2.5 text-xs transition-colors ${
                    language === opt.id
                      ? "bg-gold/20 text-gold font-medium"
                      : "text-mute hover:text-bone"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6" style={{ maxHeight: "520px" }}>
            {loadingInit ? (
              <p className="py-12 text-center text-sm text-mute">Loading your consultations…</p>
            ) : messages.length === 0 ? (
              <div className="mx-auto max-w-xl py-8">
                <p className="text-sm leading-relaxed text-mute">
                  Choose a starter question below or type your own follow-up. Follow-up questions remember your chart placements, active daśā, and previous topics automatically.
                </p>
                <div className="mt-5 space-y-2">
                  {STARTER_PROMPTS[language].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      disabled={sending || creatingThread}
                      className="block w-full rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-left text-sm text-bone/90 transition-colors hover:border-gold/40 hover:bg-gold/[0.06] disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <article
                  key={msg.id}
                  className={msg.role === "user" ? "ml-auto max-w-[85%]" : "mr-auto max-w-[90%]"}
                >
                  <div className="mb-1 flex items-center gap-2 text-[11px] text-mute">
                    <span>{msg.role === "user" ? "You" : "Jyotiṣa Guide"}</span>
                    {msg.role === "assistant" && msg.degraded ? (
                      <span>· Offline fallback · 0 credits charged</span>
                    ) : msg.role === "assistant" && msg.creditsCharged ? (
                      <span>· {msg.creditsCharged} credit</span>
                    ) : null}
                  </div>
                  <div
                    className={`whitespace-pre-line rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "border border-gold/25 bg-gold/10 text-bone"
                        : "border border-white/10 bg-void/60 text-bone/95"
                    }`}
                  >
                    {msg.content}
                  </div>
                </article>
              ))
            )}

            {sending ? (
              <p className="text-xs text-gold">Consulting your birth chart and saved memory…</p>
            ) : null}
            <div ref={messagesEndRef} />
          </div>

          {notice ? (
            <p className="mx-4 mb-2 rounded-lg border border-gold/25 bg-gold/10 px-3 py-2 text-xs text-bone sm:mx-5">
              {notice}
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="mx-4 mb-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 sm:mx-5"
            >
              {error}
            </p>
          ) : null}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="border-t border-white/10 p-3 sm:p-4"
          >
            <div className="flex items-end gap-2.5">
              <label htmlFor="jyotisha-composer" className="sr-only">
                Ask your Jyotiṣa question
              </label>
              <textarea
                id="jyotisha-composer"
                value={composer}
                onChange={(e) => setComposer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                rows={2}
                maxLength={600}
                placeholder={
                  language === "hi"
                    ? "अपना सवाल पूछें (जैसे: करियर, विवाह, दशा)…"
                    : language === "hinglish"
                      ? "Apna sawal poochein (jaise career switch, shaadi, current daśā)…"
                      : "Ask a follow-up question about career, relationships, daśā, or remedies…"
                }
                className="min-h-[48px] flex-1 resize-none rounded-xl border border-white/15 bg-void/80 px-3.5 py-2.5 text-sm text-bone placeholder:text-mute/70 focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/50"
              />
              <button
                type="submit"
                disabled={sending || creatingThread || !composer.trim()}
                aria-label="Send question"
                className="inline-flex h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 text-sm font-medium text-void transition-colors hover:from-gold-light hover:to-gold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={15} aria-hidden="true" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            </div>
            <p className="mt-2 text-[11px] text-mute">
              Reflective Vedic guidance only — never medical, legal, or financial advice. 1 credit per live reply.
            </p>
          </form>
        </section>

        {/* Margin Rail: Memory + Birth Chart Context + Threads */}
        <aside className="space-y-6" aria-label="Chart memory and saved chats">
          {/* Birth Chart Binding */}
          <div className="rounded-2xl border border-gold/15 bg-white/[0.02] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-bone">Birth chart context</h2>
              <button
                type="button"
                onClick={() => void startNewThread()}
                disabled={creatingThread}
                className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg border border-gold/30 px-2.5 text-xs text-gold transition-colors hover:bg-gold/10 disabled:opacity-60"
              >
                <Plus size={13} aria-hidden="true" />
                <span>New chat</span>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="jc-date" className="text-[11px] text-mute">
                  Date
                </label>
                <input
                  id="jc-date"
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-void/80 px-2.5 py-2 text-xs text-bone focus:border-gold/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="jc-time" className="text-[11px] text-mute">
                  Time
                </label>
                <input
                  id="jc-time"
                  type="time"
                  value={birthTime}
                  onChange={(e) => setBirthTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-void/80 px-2.5 py-2 text-xs text-bone focus:border-gold/60 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-2.5">
              <label htmlFor="jc-place" className="text-[11px] text-mute">
                Place &amp; timezone
              </label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <input
                  id="jc-place"
                  type="text"
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  placeholder="City"
                  className="w-full rounded-lg border border-white/15 bg-void/80 px-2.5 py-2 text-xs text-bone focus:border-gold/60 focus:outline-none"
                />
                <input
                  aria-label="Timezone"
                  type="text"
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  placeholder="Asia/Kolkata"
                  className="w-full rounded-lg border border-white/15 bg-void/80 px-2.5 py-2 text-xs text-bone focus:border-gold/60 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="jc-lat" className="text-[11px] text-mute">
                  Latitude
                </label>
                <input
                  id="jc-lat"
                  type="text"
                  value={birthLat}
                  onChange={(e) => setBirthLat(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-void/80 px-2.5 py-2 font-mono text-xs tabular-nums text-bone focus:border-gold/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="jc-lon" className="text-[11px] text-mute">
                  Longitude
                </label>
                <input
                  id="jc-lon"
                  type="text"
                  value={birthLon}
                  onChange={(e) => setBirthLon(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-void/80 px-2.5 py-2 font-mono text-xs tabular-nums text-bone focus:border-gold/60 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Saved Conversation Memory */}
          <div className="rounded-2xl border border-gold/15 bg-white/[0.02] p-4">
            <h2 className="text-sm font-medium text-bone">Saved chart memory</h2>
            <p className="mt-1 text-xs text-mute">
              Key themes remembered across follow-ups. Remove any item anytime.
            </p>
            {snapshot ? (
              <dl className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-mute">Lagna</dt>
                  <dd className="text-right text-bone">{snapshot.lagnaLabel}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-mute">Nakṣatra</dt>
                  <dd className="text-right text-bone">{snapshot.nakshatraLabel.split(" (")[0]}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-mute">Ayanāṃśa</dt>
                  <dd className="text-right font-mono tabular-nums text-bone">{snapshot.ayanamsa}</dd>
                </div>
              </dl>
            ) : null}

            <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
              {memoryNotes.length === 0 ? (
                <p className="text-xs text-mute/80">No saved notes yet — ask a question to begin building memory.</p>
              ) : (
                memoryNotes.map((note, idx) => (
                  <div
                    key={`${note}-${idx}`}
                    className="flex items-start justify-between gap-2 py-1 text-xs text-bone/90"
                  >
                    <span className="leading-snug">{note}</span>
                    <button
                      type="button"
                      onClick={() => void removeMemoryNote(idx)}
                      aria-label={`Remove memory note: ${note}`}
                      className="shrink-0 p-1 text-mute transition-colors hover:text-bone"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Saved Conversations */}
          {threads.length > 0 ? (
            <div className="rounded-2xl border border-gold/15 bg-white/[0.02] p-4">
              <h2 className="text-sm font-medium text-bone">Recent conversations</h2>
              <ul className="mt-2.5 divide-y divide-white/5">
                {threads.map((thread) => {
                  const active = thread.id === activeThreadId;
                  return (
                    <li key={thread.id} className="flex items-center gap-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => void openThread(thread.id)}
                        className={`min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                          active ? "bg-gold/15 text-gold font-medium" : "text-mute hover:text-bone"
                        }`}
                      >
                        <p className="truncate">{thread.title}</p>
                        <p className="truncate text-[11px] opacity-80">{thread.chartSummary}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteThread(thread.id)}
                        aria-label={`Delete conversation ${thread.title}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-mute transition-colors hover:bg-white/5 hover:text-bone"
                      >
                        <Trash2 size={13} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>

      <WalletTopupModal
        open={walletOpen}
        credits={credits}
        ledger={ledger}
        onClose={() => setWalletOpen(false)}
        onCredited={(newBalance) => {
          setCredits(newBalance);
          void loadWallet();
        }}
      />
    </div>
  );
}
