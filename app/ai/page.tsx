"use client";

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/lib/supabase";
import { useState, useRef, useEffect, FormEvent } from "react";
import {
  Bot,
  Sparkles,
  ArrowLeft,
  Send,
  Loader2,
  MessageSquare,
  Plus,
} from "lucide-react";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const STORAGE_KEY = "globora-ai-chat-v1";
const DB_NAME = "globora-ai-storage";
const DB_STORE = "conversations";

type SavedChat = {
  messages: ChatMessage[];
  contextMessages: ChatMessage[];
  contextSummary: string;
};

async function openChatDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DB_STORE)) {
        request.result.createObjectStore(DB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readSavedChat(): Promise<SavedChat | null> {
  const db = await openChatDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readonly");
    const request = tx.objectStore(DB_STORE).get(STORAGE_KEY);
    request.onsuccess = () => {
      db.close();
      resolve((request.result as SavedChat | undefined) ?? null);
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function saveChat(data: SavedChat): Promise<void> {
  const db = await openChatDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readwrite");
    tx.objectStore(DB_STORE).put(data, STORAGE_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export default function AIPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [contextMessages, setContextMessages] = useState<ChatMessage[]>([]);
  const [contextSummary, setContextSummary] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;

    async function restoreChat() {
      try {
        let saved = await readSavedChat();

        if (!saved) {
          const legacy = localStorage.getItem(STORAGE_KEY);
          if (legacy) {
            const parsed = JSON.parse(legacy);
            if (parsed && typeof parsed === "object") {
              saved = parsed;
              await saveChat({
                messages: Array.isArray(parsed.messages) ? parsed.messages : [],
                contextMessages: Array.isArray(parsed.contextMessages) ? parsed.contextMessages : [],
                contextSummary: typeof parsed.contextSummary === "string" ? parsed.contextSummary : "",
              });
            }
          }
        }

        if (!active || !saved) return;
        if (Array.isArray(saved.messages)) setMessages(saved.messages);
        if (Array.isArray(saved.contextMessages)) setContextMessages(saved.contextMessages);
        if (typeof saved.contextSummary === "string") setContextSummary(saved.contextSummary);
      } catch (err) {
        console.error("GLOBORA AI: Could not restore saved chat.", err);
        if (active) setError("Saved chat could not be restored. Please check browser storage.");
      } finally {
        if (active) setHydrated(true);
      }
    }

    restoreChat();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveChat({ messages, contextMessages, contextSummary }).catch((err) => {
      console.error("GLOBORA AI: Could not save chat.", err);
      setError("Chat storage is unavailable. Your current conversation is still visible.");
    });
  }, [messages, contextMessages, contextSummary, hydrated]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const question = input.trim();

    if (!question || loading) return;

    const updatedMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: question },
    ];

    const updatedContextMessages: ChatMessage[] = [
      ...contextMessages,
      { role: "user", content: question },
    ];

    setMessages(updatedMessages);
    setContextMessages(updatedContextMessages);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;

      if (!accessToken) {
        throw new Error("Please sign in to use GLOBORA AI.");
      }

      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          messages: updatedContextMessages,
          summary: contextSummary,
        }),
      });

      const data: {
        reply?: string;
        error?: string;
        summary?: string;
        compactedMessages?: number;
      } = await response.json();

      if (!response.ok || !data.reply) {
        throw new Error(data.error || "AI could not respond. Please try again.");
      }

      const compacted = Math.max(
        0,
        Math.min(
          updatedContextMessages.length,
          Number(data.compactedMessages) || 0
        )
      );

      const nextContextMessages = [
        ...updatedContextMessages.slice(compacted),
        { role: "assistant" as const, content: data.reply },
      ];

      setContextSummary(
        typeof data.summary === "string" ? data.summary : contextSummary
      );
      setContextMessages(nextContextMessages);

      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply as string },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function startNewChat() {
    if (loading) return;
    setMessages([]);
    setContextMessages([]);
    setContextSummary("");
    setInput("");
    setError("");
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-800">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-8">
        <Link href="/" className="text-2xl font-extrabold tracking-tight">
          <span className="text-blue-600">G</span>
          <span className="text-red-500">L</span>
          <span className="text-yellow-500">O</span>
          <span className="text-blue-600">B</span>
          <span className="text-green-600">O</span>
          <span className="text-red-500">R</span>
          <span className="text-blue-600">A</span>
          <span className="ml-2 text-sm font-medium text-gray-500">AI</span>
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={startNewChat}
            disabled={loading}
            className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
          >
            <Plus size={16} />
            New chat
          </button>
          <Link
            href="/apps"
            className="text-sm font-medium text-gray-600 hover:text-blue-600"
          >
            <ArrowLeft size={16} className="mr-1 inline" />
            Apps
          </Link>
        </div>
      </header>

      <section className="mx-auto flex min-h-[calc(100vh-64px)] max-w-4xl flex-col px-4 py-8">
        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center pb-12">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
              <Bot size={36} />
            </div>

            <h1 className="text-center text-3xl font-bold sm:text-4xl">
              GLOBORA AI
            </h1>

            <p className="mt-3 text-center text-gray-500">
              Ask anything. Explore ideas. Learn something new.
            </p>

            <div className="mt-10 w-full rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Sparkles size={22} />
                </div>
                <div>
                  <h2 className="font-semibold">Your AI assistant</h2>
                  <p className="text-sm text-gray-500">
                    বাংলা ও English support
                  </p>
                </div>
              </div>

              <div className="mt-8 rounded-xl border border-blue-100 bg-blue-50/60 p-6 text-center">
                <MessageSquare
                  className="mx-auto text-blue-500"
                  size={30}
                />
                <h3 className="mt-3 font-semibold">
                  How can I help you today?
                </h3>
                <p className="mt-2 text-sm text-gray-600">
                  Ask a question in বাংলা or English to get started.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 space-y-6 pb-8">
            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`flex gap-3 ${
                  message.role === "user"
                    ? "justify-end"
                    : "justify-start"
                }`}
              >
                {message.role === "assistant" && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                    <Bot size={20} />
                  </div>
                )}

                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-7 sm:max-w-[80%] ${
                    message.role === "user"
                      ? "bg-blue-600 text-white"
                      : "border border-gray-200 bg-white text-gray-800 shadow-sm"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <div className="max-w-none break-words [&_p]:my-2 [&_h1]:mb-3 [&_h1]:mt-4 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:font-semibold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_strong]:font-bold [&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-3 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-gray-900 [&_pre]:p-3 [&_pre]:text-gray-100 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_code]:rounded [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_a]:text-blue-600 [&_a]:underline">
                      <ReactMarkdown>{message.content}</ReactMarkdown>
                    </div>
                  ) : (
                    message.content
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3 text-sm text-gray-500">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                  <Bot size={20} />
                </div>
                <Loader2 size={17} className="animate-spin" />
                GLOBORA AI is thinking...
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <form
          onSubmit={handleSubmit}
          className="sticky bottom-0 mt-auto rounded-2xl border border-gray-200 bg-white p-3 shadow-lg"
        >
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onInput={(event) => setInput(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Message GLOBORA AI..."
            rows={2}
            disabled={loading}
            className="max-h-40 min-h-14 w-full resize-y bg-transparent px-2 py-2 text-sm outline-none placeholder:text-gray-400 disabled:opacity-60"
          />

          <div className="flex items-center justify-between border-t border-gray-100 pt-2">
            <span className="text-xs text-gray-400">
              {input.length.toLocaleString()} characters · বাংলা ও English
            </span>

            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Send message"
            >
              {loading ? (
                <Loader2 size={19} className="animate-spin" />
              ) : (
                <Send size={19} />
              )}
            </button>
          </div>
        </form>

        <p className="mt-3 text-center text-xs text-gray-400">
          GLOBORA AI can make mistakes. Check important information.
        </p>
      </section>
    </main>
  );
}
