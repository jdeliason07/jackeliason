"use client";

import { useState } from "react";

/** Asks for the editor password; the server checks it and sets the session cookie. */
export default function PasswordForm({ onSignedIn, autoFocus = true }: { onSignedIn: () => void; autoFocus?: boolean }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/editor/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.ok) {
        setPassword("");
        onSignedIn();
      } else {
        setError(result.error ?? "That didn't work. Try again.");
      }
    } catch {
      setError("Couldn't reach the site. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="password studio">
      <h2>
        <label htmlFor="editor-password">Password</label>
      </h2>
      <p className="studio-note">Only Jack can write here.</p>
      <div className="password-row">
        <input
          id="editor-password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus={autoFocus}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button type="submit" disabled={busy}>
          {busy ? "Checking" : "Unlock"}
        </button>
      </div>
      {error && (
        <p role="alert" className="studio-alert">
          {error}
        </p>
      )}
    </form>
  );
}
