import Link from "next/link";
import { DiscordButton } from "@/components/DiscordButton";
import { BookDemo, PollDemo, RecapDemo, ShelfDemo } from "@/components/home/Demos";
import { RedirectIfSignedIn } from "@/components/RedirectIfSignedIn";

const links = [
  { id: "library", label: "Library" },
  { id: "chapters", label: "Chapters" },
  { id: "recaps", label: "Recaps" },
  { id: "scheduling", label: "Scheduling" },
];

function FeatureText({
  label,
  title,
  text,
  dark = false,
  center = false,
}: {
  label: string;
  title: string;
  text: string;
  dark?: boolean;
  center?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : ""}>
      <p
        className={`font-display text-base font-semibold uppercase tracking-[0.25em] ${
          dark ? "text-gold" : "text-oxblood"
        }`}
      >
        {label}
      </p>
      <h2
        className={`mt-2 text-4xl font-bold leading-tight sm:text-5xl ${
          dark ? "text-parchment" : "text-wood-dark"
        }`}
      >
        {title}
      </h2>
      <p className={`mt-4 text-xl ${dark ? "text-parchment/85" : "text-ink-soft"}`}>
        {text}
      </p>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <RedirectIfSignedIn />

      <section className="hero relative flex min-h-svh flex-col overflow-hidden">
        <div aria-hidden className="hero-art absolute inset-0" />
        <div aria-hidden className="hero-wash absolute inset-0" />

        <header className="relative flex justify-end px-5 py-4 sm:px-8">
          <Link
            href="/login"
            className="rounded-full border border-wood-dark/50 bg-vellum/80 px-4 py-1.5 font-display text-sm font-semibold text-wood-dark backdrop-blur-sm transition hover:bg-vellum focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wood-dark"
          >
            Log in
          </Link>
        </header>

        <div className="hero-rise relative mx-auto flex w-full max-w-4xl flex-col items-center px-5 pt-[5vh] text-center sm:pt-[7vh]">
          <h1 className="hero-title font-bold text-wood-dark">DNDScribe</h1>

          {/* A parchment plaque keeps the small text readable over the busy sky. */}
          <div className="hero-plaque mt-4 px-5 py-3 sm:px-8">
            <p className="hero-tagline font-display font-bold uppercase text-wood-dark">
              Every campaign, a book worth keeping
            </p>
            <div aria-hidden className="mx-auto my-2 flex w-48 items-center gap-3 text-oxblood sm:w-64">
              <span className="h-px flex-1 bg-current" />
              <span className="h-2 w-2 rotate-45 bg-current" />
              <span className="h-px flex-1 bg-current" />
            </div>
            <nav aria-label="What DNDScribe does">
              <ul className="flex flex-wrap justify-center gap-x-6 gap-y-1">
                {links.map((l) => (
                  <li key={l.id}>
                    <a
                      href={`#${l.id}`}
                      className="inline-block py-1 font-display text-base font-bold uppercase tracking-[0.16em] text-wood-dark underline-offset-8 hover:text-oxblood hover:underline focus-visible:underline"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <DiscordButton className="min-h-12 rounded-md bg-oxblood px-6 py-3 font-display text-lg font-semibold text-parchment shadow-lg shadow-wood-dark/40 transition hover:bg-ember focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wood-dark disabled:opacity-60" />
            <Link
              href="/library"
              className="flex min-h-12 items-center rounded-md border-2 border-wood-dark bg-vellum/90 px-6 py-3 font-display text-lg font-semibold text-wood-dark shadow-lg shadow-wood-dark/30 backdrop-blur-sm transition hover:bg-vellum focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wood-dark"
            >
              Look around
            </Link>
          </div>
        </div>
      </section>

      {/* Library */}
      <section id="library" className="scroll-mt-0 bg-parchment-deep px-5 py-20 sm:px-8 sm:py-28">
        <div className="reveal mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <div>
            <FeatureText
              label="Library"
              title="A shelf for every adventure"
              text="Each campaign becomes a Book. Your Library keeps every one you've played or run, finished or not."
            />
            <Link
              href="/library"
              className="mt-6 inline-flex min-h-12 items-center rounded-md bg-oxblood px-6 font-display text-lg font-semibold text-parchment shadow hover:bg-ember"
            >
              Browse the shelf
            </Link>
          </div>
          <ShelfDemo />
        </div>
      </section>

      {/* Chapters */}
      <section id="chapters" className="bg-parchment px-5 py-20 sm:px-8 sm:py-28">
        <div className="reveal mx-auto max-w-4xl">
          <FeatureText
            center
            label="Chapters"
            title="Flip through the story"
            text="Every session is a chapter. The AI's recap and your DM's notes sit side by side. Go on, turn the page."
          />
          <div className="mt-10">
            <BookDemo />
          </div>
        </div>
      </section>

      {/* Recaps */}
      <section id="recaps" className="bg-wood-dark px-5 py-20 text-parchment sm:px-8 sm:py-28">
        <div className="reveal mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <RecapDemo />
          <div className="lg:order-first">
            <FeatureText
              dark
              label="Recaps"
              title="Nobody has to take notes"
              text="Record your session. DNDScribe labels every line with the right character, then writes the recap for your DM to approve."
            />
          </div>
        </div>
      </section>

      {/* Scheduling */}
      <section id="scheduling" className="bg-parchment-deep px-5 py-20 sm:px-8 sm:py-28">
        <div className="reveal mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <FeatureText
            label="Scheduling"
            title="Find a night that works"
            text="Polls and reminders by text or Discord, so the next session actually happens. Try voting."
          />
          <PollDemo />
        </div>
      </section>

      {/* Closing call */}
      <section className="bg-wood-dark px-5 py-20 text-center text-parchment sm:px-8">
        <h2 className="text-4xl font-bold sm:text-5xl">Start your first Book</h2>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <DiscordButton className="min-h-12 rounded-md bg-oxblood px-6 py-3 font-display text-lg font-semibold text-parchment shadow-lg transition hover:bg-ember focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-60" />
          <Link
            href="/library"
            className="flex min-h-12 items-center rounded-md border-2 border-parchment/70 px-6 py-3 font-display text-lg font-semibold text-parchment transition hover:border-gold hover:text-gold"
          >
            Look around
          </Link>
        </div>
        <p className="mx-auto mt-12 max-w-2xl text-base text-parchment/60">
          DNDScribe is a fan-made tool and is not affiliated with Wizards of the Coast or Discord.
        </p>
      </section>
    </>
  );
}
