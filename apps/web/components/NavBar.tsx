"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

const links = [
  { href: "/library", label: "Library" },
  { href: "/settings", label: "Settings" },
];

export function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const meta = session?.user.user_metadata;
      setName(meta?.full_name ?? meta?.name ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function signOut() {
    await getSupabase()?.auth.signOut();
    router.push("/login");
  }

  return (
    <header className="bg-wood-dark text-parchment shadow-md">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/library" className="font-display text-2xl font-bold text-gold">
          DNDScribe
        </Link>
        <ul className="flex gap-4">
          {links.map((link) => {
            const current = pathname.startsWith(link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  className={`rounded px-2 py-1 font-display hover:text-gold ${
                    current ? "text-gold underline underline-offset-8" : ""
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="ml-auto flex items-center gap-3 text-base">
          {name ? (
            <>
              <span>{name}</span>
              <button
                type="button"
                onClick={signOut}
                className="rounded border border-parchment/40 px-2 py-0.5 hover:border-gold hover:text-gold"
              >
                Log out
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded border border-parchment/40 px-2 py-0.5 hover:border-gold hover:text-gold"
            >
              Log in
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
