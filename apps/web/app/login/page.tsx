import { LoginCard } from "@/components/LoginCard";
import { TavernBackdrop } from "@/components/TavernBackdrop";
import { getTavernScenes } from "@/lib/taverns";

export default function LoginPage() {
  const scenes = getTavernScenes();
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <TavernBackdrop scenes={scenes} />
      <LoginCard />
    </main>
  );
}
