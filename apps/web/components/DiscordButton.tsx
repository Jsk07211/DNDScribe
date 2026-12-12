"use client";

import { useState } from "react";
import { signInWithDiscord } from "@/lib/supabase";

export function DiscordButton({ className = "" }: { className?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    setError(null);
    const message = await signInWithDiscord();
    if (message) {
      setError(message);
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={handleClick} disabled={busy} className={className}>
        {busy ? "Opening Discord…" : "Continue with Discord"}
      </button>
      {error && (
        <p role="alert" className="basis-full rounded bg-vellum/90 px-3 py-1 text-base text-oxblood">
          {error}
        </p>
      )}
    </>
  );
}
