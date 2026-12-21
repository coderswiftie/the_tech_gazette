"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createBrowserAuthClient } from "@/lib/db/browser";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const supabase = createBrowserAuthClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/admin`;
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: redirectTo },
      });

      if (error) {
        setErrorMessage(error.message);
      } else {
        setStatusMessage("Magic link sent. Check your inbox if your email is allow-listed.");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Supabase environment variables are not configured.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main id="content" className="mx-auto max-w-[42rem] px-5 py-16">
      <header className="border-b border-[var(--rule)] pb-6">
        <p className="text-sm uppercase tracking-[0.12em] text-[var(--muted)]">
          Editorial Desk
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[var(--ink)]">
          Editor sign-in
        </h1>
      </header>

      <p className="mt-6 text-base leading-relaxed text-[var(--muted)]">
        Sign in with an allow-listed editor email address (<code>EDITOR_EMAILS</code>).
        Magic-link authentication is verified on the server for every editorial action.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div>
          <label
            htmlFor="editor-email"
            className="block text-sm font-medium text-[var(--ink)]"
          >
            Editor email address
          </label>
          <p id="editor-email-hint" className="mt-1 text-sm text-[var(--muted)]">
            Must match an address in the publication allow-list.
          </p>
          <input
            id="editor-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-describedby="editor-email-hint"
            className="mt-2 block min-h-12 w-full border border-[var(--ink)] bg-[var(--paper)] px-3 py-2 text-base text-[var(--ink)]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-12 border border-[var(--accent)] bg-[var(--accent)] px-6 py-2.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {submitting ? "Sending link..." : "Send magic link"}
        </button>

        <div aria-live="polite" className="min-h-6 text-sm">
          {statusMessage && (
            <p className="text-[var(--ink)]">{statusMessage}</p>
          )}
          {errorMessage && (
            <p role="alert" className="text-[var(--accent)]">
              {errorMessage}
            </p>
          )}
        </div>
      </form>

      <p className="mt-10 border-t border-[var(--rule)] pt-6 text-sm">
        <Link href="/">Return to Today&apos;s edition</Link>
      </p>
    </main>
  );
}
