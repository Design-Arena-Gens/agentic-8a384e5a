'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessageBubble } from "@/components/MessageBubble";
import { ReservationList } from "@/components/ReservationList";
import {
  ConversationMessage,
  Reservation,
  evaluateUserInput
} from "@/lib/assistant";
import { RESTAURANT_INFO } from "@/data/restaurant";
import clsx from "classnames";

const SUGGESTED_PROMPTS = [
  "Reserve for two tonight at 7pm",
  "Any chef specials this weekend?",
  "Can you book brunch for four on Saturday?",
  "What’s the address for Aurora Bistro?"
];

const INITIAL_ASSISTANT_MESSAGE =
  "Welcome to Aurora Bistro. I can help you secure a table, share menu highlights, or answer any questions about the experience. How may I assist you?";

type RecognitionInstance = {
  start: () => void;
  stop: () => void;
  abort: () => void;
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: any) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: any) => void) | null;
};

export function VoiceAssistant() {
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([
    {
      id: "assistant-welcome",
      sender: "assistant",
      content: INITIAL_ASSISTANT_MESSAGE,
      createdAt: new Date()
    }
  ]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [pendingReservation, setPendingReservation] = useState<Reservation | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<RecognitionInstance | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const addMessage = useCallback(
    (message: ConversationMessage) => {
      setMessages((prev) => [...prev, message]);
    },
    [setMessages]
  );

  const speak = useCallback((text: string) => {
    if (!synthRef.current || !text) return;
    synthRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 0.85;
    synthRef.current.speak(utterance);
  }, []);

  const scrollToBottom = useCallback(() => {
    if (!containerRef.current) return;
    containerRef.current.scrollTop = containerRef.current.scrollHeight;
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    synthRef.current = window.speechSynthesis ?? null;
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const RecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => RecognitionInstance }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => RecognitionInstance }).webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognitionRef.current = recognition;
    setSpeechSupported(true);

    return () => {
      recognition.stop();
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleUserMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const userMessage: ConversationMessage = {
        id: `user-${Date.now()}`,
        sender: "user",
        content: trimmed,
        createdAt: new Date()
      };

      addMessage(userMessage);

      const evaluation = evaluateUserInput(trimmed, {
        reservations,
        pendingReservation
      });

      if (evaluation.reservation) {
        if (evaluation.status === "confirmed") {
          setReservations((prev) => [...prev, evaluation.reservation!]);
          setPendingReservation(null);
        } else {
          setPendingReservation(evaluation.reservation);
        }
      }

      if (evaluation.status === "confirmed" && pendingReservation) {
        // ensure the confirmed reservation uses the latest pending details
        setPendingReservation(null);
      } else if (!evaluation.reservation && evaluation.status !== "confirmed") {
        setPendingReservation((prev) => prev);
      }

      const assistantMessage: ConversationMessage = {
        id: `assistant-${Date.now()}`,
        sender: "assistant",
        content: evaluation.followUp
          ? `${evaluation.reply} ${evaluation.followUp}`
          : evaluation.reply,
        createdAt: new Date()
      };

      addMessage(assistantMessage);
      speak(assistantMessage.content);
      setInputValue("");
    },
    [addMessage, reservations, pendingReservation, speak]
  );

  useEffect(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        handleUserMessage(transcript);
      }
    };

    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    return () => {
      recognition.onresult = null;
      recognition.onend = null;
      recognition.onerror = null;
    };
  }, [handleUserMessage]);

  const handleSubmit = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      if (!inputValue.trim()) return;
      handleUserMessage(inputValue);
    },
    [handleUserMessage, inputValue]
  );

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      setIsListening(true);
      recognitionRef.current.start();
    } catch {
      setIsListening(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    setIsListening(false);
  }, []);

  const toggleListening = useCallback(() => {
    if (!speechSupported) return;
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, speechSupported, startListening, stopListening]);

  const activePendingSummary = useMemo(() => {
    if (!pendingReservation) return null;
    const parts = [
      pendingReservation.partySize
        ? `party of ${pendingReservation.partySize}`
        : null,
      pendingReservation.datetime
        ? `on ${pendingReservation.datetime.toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric"
          })} at ${pendingReservation.datetime.toLocaleTimeString(undefined, {
            hour: "numeric",
            minute: "2-digit"
          })}`
        : null,
      pendingReservation.name ? `under ${pendingReservation.name}` : null
    ].filter(Boolean);

    if (!parts.length) return null;
    return `Holding: ${parts.join(" · ")}`;
  }, [pendingReservation]);

  const handleSuggestion = useCallback(
    (suggestion: string) => {
      handleUserMessage(suggestion);
    },
    [handleUserMessage]
  );

  const handleReservationSelect = useCallback(
    (reservation: Reservation) => {
      const message = `Here are the details we have on file for ${reservation.name || "your reservation"}: party of ${reservation.partySize} on ${reservation.datetime.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric"
      })} at ${reservation.datetime.toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit"
      })}.`;

      addMessage({
        id: `system-${reservation.id}`,
        sender: "system",
        content: message,
        createdAt: new Date()
      });

      const assistantMessage: ConversationMessage = {
        id: `assistant-review-${reservation.id}`,
        sender: "assistant",
        content:
          "Let me know if you’d like to adjust that time, change the party size, or add celebration notes.",
        createdAt: new Date()
      };
      addMessage(assistantMessage);
      speak(assistantMessage.content);
      setPendingReservation(reservation);
    },
    [addMessage, speak]
  );

  return (
    <div className="gradient-bg min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-6">
          <div className="glass rounded-3xl p-6">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.2em] text-brand-200">
                {RESTAURANT_INFO.neighborhood}
              </p>
              <h1 className="text-3xl font-semibold text-white">
                {RESTAURANT_INFO.name}
              </h1>
              <p className="text-sm text-slate-300">{RESTAURANT_INFO.tagline}</p>
              <div className="space-y-1 text-sm text-slate-300">
                <p>{RESTAURANT_INFO.location}</p>
                <p>{RESTAURANT_INFO.phone}</p>
                <p>{RESTAURANT_INFO.email}</p>
              </div>
            </div>
            {activePendingSummary ? (
              <div className="mt-6 rounded-2xl border border-brand-400/60 bg-brand-500/10 p-4 text-sm text-brand-100">
                {activePendingSummary}
              </div>
            ) : null}
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
              Upcoming Reservations
            </h2>
            <ReservationList
              reservations={reservations}
              onSelect={handleReservationSelect}
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
              Try saying
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => handleSuggestion(prompt)}
                  className="rounded-full border border-slate-700/40 px-3 py-2 text-xs text-slate-200 transition hover:border-brand-400/80 hover:text-white"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section className="glass relative flex h-[700px] flex-col overflow-hidden rounded-3xl">
          <div className="border-b border-slate-800/70 px-6 py-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-brand-200">
                  Voice Concierge
                </p>
                <p className="text-lg font-semibold text-white">
                  Aurora Bistro Reservations
                </p>
              </div>
              <button
                type="button"
                onClick={toggleListening}
                disabled={!speechSupported}
                className={clsx(
                  "relative flex h-12 w-12 items-center justify-center rounded-full border-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300",
                  speechSupported
                    ? isListening
                      ? "border-brand-400 bg-brand-500/20 text-brand-100"
                      : "border-brand-500 text-brand-100 hover:bg-brand-500/10"
                    : "cursor-not-allowed border-slate-700 text-slate-500"
                )}
              >
                <span className="sr-only">
                  {isListening ? "Stop listening" : "Start listening"}
                </span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className={clsx("h-6 w-6 transition", {
                    "animate-pulse": isListening
                  })}
                >
                  <path d="M12 14.5a3.5 3.5 0 0 0 3.5-3.5V5a3.5 3.5 0 0 0-7 0v6a3.5 3.5 0 0 0 3.5 3.5Z" />
                  <path d="M6.75 11a.75.75 0 0 0-1.5 0 6.75 6.75 0 0 0 6 6.709V20a.75.75 0 0 0 1.5 0v-2.291a6.75 6.75 0 0 0 6-6.709.75.75 0 0 0-1.5 0 5.25 5.25 0 0 1-10.5 0Z" />
                </svg>
                <span
                  className={clsx(
                    "pointer-events-none absolute inset-0 -z-10 rounded-full blur-xl transition",
                    isListening ? "bg-brand-500/40" : "bg-transparent"
                  )}
                />
              </button>
            </div>
            {!speechSupported ? (
              <p className="mt-2 text-xs text-slate-400">
                Voice capture isn’t supported on this device. Use the text input below.
              </p>
            ) : null}
          </div>

          <div
            ref={containerRef}
            className="flex-1 space-y-4 overflow-y-auto px-6 py-6"
          >
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-800/70 bg-slate-950/80 px-6 py-4"
          >
            <div className="flex items-end gap-3">
              <textarea
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder="Type or dictate your reservation request..."
                className="min-h-[64px] flex-1 resize-none rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-400/70"
              />
              <button
                type="submit"
                className="h-12 rounded-2xl bg-brand-500 px-5 text-sm font-semibold text-white transition hover:bg-brand-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!inputValue.trim()}
              >
                Send
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
