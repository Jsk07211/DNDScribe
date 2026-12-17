"use client";

import Link from "next/link";
import { useState } from "react";
import { signInWithDiscord } from "@/lib/supabase";

export function LoginCard() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleDiscord() {
    setBusy(true);
    setError(null);
    const message = await signInWithDiscord();
    if (message) {
      setError(message);
      setBusy(false);
    }
  }

  return (
    <div className="paper relative w-full max-w-md px-8 py-10 text-center">
      <p className="font-display text-sm uppercase tracking-[0.3em] text-oxblood">
        Welcome, traveller
      </p>
      <h1 className="mt-2 text-4xl font-bold text-wood-dark">DNDScribe</h1>
      <p className="mt-3 text-ink-soft">
        Turn your sessions into a scrapbook your whole party can keep.
      </p>

      <button
        type="button"
        onClick={handleDiscord}
        disabled={busy}
        className="mt-8 w-full rounded-md bg-oxblood px-5 py-3 font-display text-lg font-semibold text-parchment shadow-md transition hover:bg-ember focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-60"
      >
        {busy ? "Opening Discord…" : "Continue with Discord"}
      </button>

      {error && (
        <p role="alert" className="mt-4 text-base text-oxblood">
          {error}
        </p>
      )}

      <Link
        href="/library"
        className="mt-6 inline-block text-base text-ink-soft underline decoration-clay underline-offset-4 hover:text-oxblood"
      >
        Look around with sample data
      </Link>
    </div>
  );
}
