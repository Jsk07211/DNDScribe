import fs from "node:fs";
import path from "node:path";

export type TavernScene = { image?: string; gradient: string };

// Painted stand-ins, shown until real images are added.
const gradients = [
  "radial-gradient(60% 50% at 25% 70%, #c8963e55 0%, transparent 70%), radial-gradient(50% 45% at 80% 30%, #b5462a66 0%, transparent 70%), linear-gradient(160deg, #24140c 0%, #4a2c1a 55%, #7a1f1f 100%)",
  "radial-gradient(55% 50% at 70% 75%, #c8963e66 0%, transparent 70%), radial-gradient(45% 40% at 20% 25%, #a8693d55 0%, transparent 70%), linear-gradient(200deg, #2a1810 0%, #5b3a22 60%, #24140c 100%)",
  "radial-gradient(65% 55% at 50% 85%, #b5462a77 0%, transparent 70%), radial-gradient(40% 35% at 85% 20%, #5f6b3a44 0%, transparent 70%), linear-gradient(180deg, #24140c 0%, #4a2c1a 70%, #a8693d 100%)",
  "radial-gradient(50% 45% at 15% 40%, #7a1f1f77 0%, transparent 70%), radial-gradient(55% 50% at 75% 65%, #c8963e55 0%, transparent 70%), linear-gradient(140deg, #2b1a10 0%, #4a2c1a 50%, #24140c 100%)",
];

// Any image dropped into public/taverns joins the rotation automatically.
export function getTavernScenes(): TavernScene[] {
  let images: string[] = [];
  try {
    images = fs
      .readdirSync(path.join(process.cwd(), "public", "taverns"))
      .filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))
      .sort();
  } catch {
    // Folder missing: fall back to the painted scenes.
  }
  if (images.length === 0) return gradients.map((gradient) => ({ gradient }));
  return images.map((file, i) => ({
    image: `/taverns/${file}`,
    gradient: gradients[i % gradients.length],
  }));
}
