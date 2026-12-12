"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getSupabase } from "@/lib/supabase";

// Signed-in visitors skip the homepage and go straight to their Library.
export function RedirectIfSignedIn() {
  const router = useRouter();
  useEffect(() => {
    getSupabase()
      ?.auth.getSession()
      .then(({ data }) => {
        if (data.session) router.replace("/library");
      });
  }, [router]);
  return null;
}
