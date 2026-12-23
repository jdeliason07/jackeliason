"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import PasswordForm from "./PasswordForm";

type Listed = { slug: string; title: string; date: string; draft: boolean };
type Draft = { slug: string; title: string; date: string; summary: string; updated: string; draft: boolean; body: string; sha?: string };
type Saved = { slug: string; draft: boolean; commitUrl: string };

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const blank = (): Draft => ({ slug: "", title: "", date: today(), summary: "", updated: "", draft: false, body: "" });

/** "On Simplicity" → "on-simplicity": the URL rules the build enforces. */
function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Never rejects: a lost or stalled connection comes back as a failure with status 0. */
async function api<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T & { error?: string; problems?: string[] } }> {
  try {
    const response = await fetch(path, {
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
    const data = await response.json().catch((error) => {
      if (response.ok) throw error; // cut off partway: not a success
      return {};
    });
    return { ok: response.ok, status: response.status, data };
  } catch {
    const error = "Couldn't reach the site. Check your connection, then try again. Anything you've written is still here.";
    return { ok: false, status: 0, data: { error } as T & { error: string } };
  }
}

/**
 * Write a new essay or edit one. Saving commits the Markdown file to the repository,
 * which Vercel deploys; the essay is live about a minute later.
 */
export default function Editor() {
  const router = useRouter();
  // The essay in the URL is only where the editor starts. Later URL changes (after a save,
  // or picking another essay) must not re-run start-up, which would reload over unsaved typing.
  const essayInUrl = useSearchParams().get("essay");
  // Cleared once it opens or anything is typed, so signing in again never reloads over writing.
  const toOpen = useRef(essayInUrl);
  const [state, setState] = useState<"checking" | "locked" | "ready">("checking");
  const [essays, setEssays] = useState<Listed[]>([]);
  const [draft, setDraft] = useState<Draft>(blank);
  const [slugEdited, setSlugEdited] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; problems?: string[] } | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const editing = Boolean(draft.sha);

  const loadList = useCallback(async () => {
    const { ok, data } = await api<{ essays: Listed[] }>("/api/editor/essays");
    if (ok) setEssays(data.essays);
    else setError({ message: data.error ?? "Couldn't list the essays." });
  }, []);

  const loadEssay = useCallback(async (slug: string) => {
    setBusy("Opening");
    setError(null);
    setSaved(null);
    const { ok, data } = await api<Draft & { problems: string[] }>(`/api/editor/essays/${encodeURIComponent(slug)}`);
    setBusy(null);
    if (!ok) return setError({ message: data.error ?? "Couldn't open that essay." });
    toOpen.current = null;
    setDraft({
      slug: data.slug,
      sha: data.sha,
      title: data.title ?? "",
      date: data.date ?? today(),
      summary: data.summary ?? "",
      updated: data.updated ?? "",
      draft: data.draft ?? false,
      body: data.body ?? "",
    });
    setSlugEdited(true);
    setDirty(false);
    if (data.problems?.length) setError({ message: "This essay has problems the site will reject until they're fixed:", problems: data.problems });
  }, []);

  const start = useCallback(async () => {
    setState("ready");
    await loadList();
    if (toOpen.current) await loadEssay(toOpen.current);
  }, [loadList, loadEssay]);

  useEffect(() => {
    let cancelled = false;
    api<{ signedIn: boolean }>("/api/editor/session").then(({ data }) => {
      if (cancelled) return;
      if (data.signedIn) void start();
      else setState("locked");
    });
    return () => {
      cancelled = true;
    };
  }, [start]);

  // Warn before leaving with unsaved writing.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const discardOk = () => !dirty || window.confirm("Discard your unsaved changes?");

  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    toOpen.current = null;
    setDirty(true);
    setSaved(null);
    setDraft((current) => {
      const next = { ...current, [key]: value };
      if (key === "title" && !editing && !slugEdited) next.slug = slugify(String(value));
      return next;
    });
  }

  function pick(slug: string) {
    if (!discardOk()) return;
    toOpen.current = null;
    if (slug) {
      router.replace(`/write?essay=${encodeURIComponent(slug)}`, { scroll: false });
      void loadEssay(slug);
    } else {
      router.replace("/write", { scroll: false });
      setDraft(blank());
      setSlugEdited(false);
      setDirty(false);
      setError(null);
      setSaved(null);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(draft.draft ? "Saving" : "Publishing");
    setError(null);
    const { ok, status, data } = await api<Saved & { sha?: string }>(`/api/editor/essays/${encodeURIComponent(draft.slug)}`, {
      method: "PUT",
      body: JSON.stringify(draft),
    });
    setBusy(null);
    if (status === 401) {
      setState("locked");
      return setError({ message: "Your session ended. Sign in again; your writing is still here." });
    }
    if (!ok) return setError({ message: data.error ?? "Couldn't save.", problems: data.problems });
    setDraft((current) => ({ ...current, sha: data.sha }));
    setSlugEdited(true);
    setDirty(false);
    setSaved({ slug: data.slug, draft: data.draft, commitUrl: data.commitUrl });
    router.replace(`/write?essay=${encodeURIComponent(data.slug)}`, { scroll: false });
    void loadList();
  }

  async function signOut() {
    if (!discardOk()) return;
    const { ok, data } = await api("/api/editor/session", { method: "DELETE" });
    if (!ok) return setError({ message: data.error ?? "Couldn't sign out." });
    // Discard what's here; signing in again opens the same essay afresh.
    toOpen.current = editing ? draft.slug : null;
    setDraft(blank());
    setSlugEdited(false);
    setSaved(null);
    setError(null);
    setDirty(false);
    setState("locked");
  }

  if (state === "checking") return <p className="studio-note">Opening the editor…</p>;

  if (state === "locked") {
    return (
      <div className="password-card">
        {error && <p className="studio-alert">{error.message}</p>}
        <PasswordForm
          onSignedIn={() => {
            setError(null);
            void start();
          }}
        />
      </div>
    );
  }

  return (
    <form onSubmit={save}>
      <div className="studio-head">
        <label>
          <span>Essay</span>
          <select value={editing ? draft.slug : ""} onChange={(event) => pick(event.target.value)}>
            <option value="">New essay</option>
            {essays.map((essay) => (
              <option key={essay.slug} value={essay.slug}>
                {essay.title}
                {essay.draft ? " (draft)" : ""}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={signOut} className="quiet">
          Sign out
        </button>
      </div>

      <label>
        <span>Title</span>
        <input required value={draft.title} onChange={(event) => change("title", event.target.value)} />
      </label>

      <label>
        <span>URL</span>
        <span className="studio-slug">
          /essays/
          <input
            required
            readOnly={editing}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="Lowercase letters, numbers, and single hyphens"
            value={draft.slug}
            onChange={(event) => {
              setSlugEdited(true);
              change("slug", event.target.value);
            }}
          />
        </span>
        {editing && <span className="studio-note">An essay keeps its URL, so links to it never break.</span>}
      </label>

      <div className="studio-pair">
        <label>
          <span>Date</span>
          <input type="date" required value={draft.date} onChange={(event) => change("date", event.target.value)} />
        </label>
        <label>
          <span>Updated (optional)</span>
          <input type="date" value={draft.updated} min={draft.date} onChange={(event) => change("updated", event.target.value)} />
        </label>
      </div>

      <label>
        <span>Summary</span>
        <input
          required
          placeholder="One line: the pull quote under the title, and the text for search results, link previews, and RSS"
          value={draft.summary}
          onChange={(event) => change("summary", event.target.value)}
        />
      </label>

      <label>
        <span>Essay</span>
        <textarea
          required
          rows={18}
          placeholder="Write in Markdown: ## for a section, *emphasis*, [a link](https://example.com), > a quote."
          value={draft.body}
          onChange={(event) => change("body", event.target.value)}
        />
      </label>

      <label className="check">
        <input type="checkbox" checked={draft.draft} onChange={(event) => change("draft", event.target.checked)} />
        Draft: keep it off the live site
      </label>

      {error && (
        <div role="alert" className="studio-alert">
          <p>{error.message}</p>
          {error.problems && (
            <ul>
              {error.problems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {saved && (
        <p role="status" className="studio-alert">
          {saved.draft ? "Saved as a draft. It stays off the live site." : "Published."} The site updates in about a minute
          {saved.draft ? "." : ": "}
          {!saved.draft && <a href={`/essays/${saved.slug}`}>/essays/{saved.slug}</a>}
        </p>
      )}

      <div className="studio-actions">
        <span className="studio-note">{dirty ? "Unsaved changes" : editing ? "Saved" : ""}</span>
        <button type="submit" disabled={Boolean(busy)}>
          {busy ?? (draft.draft ? "Save draft" : "Publish")}
        </button>
      </div>
    </form>
  );
}
