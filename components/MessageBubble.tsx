'use client';

import clsx from "classnames";
import { ConversationMessage } from "@/lib/assistant";

type Props = {
  message: ConversationMessage;
};

export function MessageBubble({ message }: Props) {
  const isAssistant = message.sender === "assistant" || message.sender === "system";

  return (
    <div
      className={clsx("flex w-full", {
        "justify-start": isAssistant,
        "justify-end": !isAssistant
      })}
    >
      <div
        className={clsx(
          "max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-lg",
          isAssistant
            ? "bg-slate-900/80 text-slate-100 ring-1 ring-brand-500/40"
            : "bg-brand-500 text-white"
        )}
      >
        <p>{message.content}</p>
        <span className="mt-2 block text-xs text-slate-300 opacity-70">
          {message.createdAt.toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit"
          })}
        </span>
      </div>
    </div>
  );
}

