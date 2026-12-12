import { Suspense } from "react";
import { NavBar } from "@/components/NavBar";
import { SampleBanner } from "@/components/ui";

// Shown for an instant while the nav works out which page is current.
function NavFallback() {
  return (
    <header className="bg-wood-dark shadow-md">
      <div className="mx-auto max-w-6xl px-4 py-3">
        <span className="font-display text-2xl font-bold text-gold">DNDScribe</span>
      </div>
    </header>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<NavFallback />}>
        <NavBar />
      </Suspense>
      <SampleBanner />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
