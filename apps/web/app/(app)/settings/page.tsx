export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-4xl font-bold text-wood-dark">Settings</h1>

      <section className="paper px-6 py-5">
        <h2 className="text-2xl font-semibold text-wood-dark">Profile</h2>
        <p className="mt-1 text-ink-soft">
          Your name and avatar come from Discord.
        </p>
      </section>

      <section className="paper px-6 py-5">
        <h2 className="text-2xl font-semibold text-wood-dark">Texts</h2>
        <p className="mt-1 text-ink-soft">
          Get scheduling polls, reminders, and &quot;recap is ready&quot; by text.
          Your number is never shown to your party.
        </p>
        <label htmlFor="phone" className="mt-4 block font-semibold">
          Phone number
        </label>
        <div className="mt-1 flex flex-wrap gap-3">
          <input
            id="phone"
            type="tel"
            disabled
            placeholder="+1 555 123 4567"
            className="min-w-0 flex-1 rounded-md border border-wood/30 bg-white/70 px-3 py-2 disabled:opacity-60"
          />
          <button
            type="button"
            disabled
            className="rounded-md bg-oxblood px-4 py-2 font-display font-semibold text-parchment disabled:opacity-50"
          >
            Send code
          </button>
        </div>
        <p className="mt-2 text-sm text-ink-soft">Arrives with milestone M2.</p>
      </section>

      <section className="paper px-6 py-5">
        <h2 className="text-2xl font-semibold text-wood-dark">Account</h2>
        <p className="mt-1 text-ink-soft">
          Deleting your account keeps your notes in each Book, shown as
          &quot;Former member&quot;.
        </p>
        <button
          type="button"
          disabled
          className="mt-3 rounded-md border border-oxblood px-4 py-2 font-semibold text-oxblood disabled:opacity-50"
        >
          Delete account
        </button>
      </section>
    </div>
  );
}
