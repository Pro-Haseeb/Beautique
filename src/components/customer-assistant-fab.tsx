"use client";

import Link from "next/link";
import { Bot } from "lucide-react";
import { useEffect, useState } from "react";

export function CustomerAssistantFab() {
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    const showTimer = window.setTimeout(() => setShowWelcome(true), 450);
    const hideTimer = window.setTimeout(() => setShowWelcome(false), 5450);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  return (
    <div className="fixed bottom-5 right-5 z-50 flex items-end gap-3">
      {showWelcome && (
        <button
          type="button"
          onClick={() => setShowWelcome(false)}
          className="max-w-[250px] rounded-2xl rounded-br-sm border border-charcoal/10 bg-white px-4 py-3 text-left text-sm font-semibold shadow-[0_10px_35px_rgba(41,41,41,.18)] animate-[welcome-in_.35s_ease-out]"
          aria-label="Dismiss welcome message"
        >
          Hey, I&apos;m your AI Assistant
        </button>
      )}
      <Link
        href="/assistant"
        onClick={() => setShowWelcome(false)}
        aria-label="Open AI beauty assistant"
        title="AI beauty assistant"
        className="grid size-16 shrink-0 place-items-center rounded-full border-2 border-gold/70 bg-charcoal shadow-[0_12px_35px_rgba(41,41,41,.28)] transition-all duration-300 hover:-translate-y-1.5 hover:scale-105 hover:shadow-[0_16px_40px_rgba(183,110,121,.35)] focus-ring"
      >
        <Bot size={31} strokeWidth={1.8} className="text-gold" />
      </Link>
    </div>
  );
}
