"use client";

import { useEffect, useState } from "react";
import type { TavernScene } from "@/lib/taverns";

const ROTATE_MS = 8000;

// Full-screen backdrop that slowly cross-fades between tavern scenes.
export function TavernBackdrop({ scenes }: { scenes: TavernScene[] }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (scenes.length < 2) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const timer = setInterval(
      () => setActive((i) => (i + 1) % scenes.length),
      ROTATE_MS,
    );
    return () => clearInterval(timer);
  }, [scenes.length]);

  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-wood-dark">
      {scenes.map((scene, i) => (
        <div
          key={scene.image ?? i}
          className="absolute inset-0 bg-cover bg-center transition-opacity duration-[2000ms] ease-in-out"
          style={{
            opacity: i === active ? 1 : 0,
            backgroundImage: scene.image
              ? `url(${scene.image})`
              : scene.gradient,
          }}
        />
      ))}
      {/* Warm dark wash so text stays readable over any image. */}
      <div className="absolute inset-0 bg-gradient-to-b from-wood-dark/50 via-wood-dark/30 to-wood-dark/80" />
    </div>
  );
}
