import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;

// Returns null when the env vars are missing, so the app still runs
// with sample data on a machine that has no keys yet.
export function getSupabase(): SupabaseClient | null {
  if (!url || !key) return null;
  client ??= createClient(url, key);
  return client;
}

export async function signInWithDiscord(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) {
    return "Supabase is not configured. Add the URL and publishable key to .env.local.";
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "discord",
    options: {
      scopes: "identify",
      redirectTo: `${window.location.origin}/library`,
    },
  });
  return error ? error.message : null;
}
