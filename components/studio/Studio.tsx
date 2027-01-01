"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { deleteDraft, exportDrafts, listDrafts, restoreDrafts, saveDraft, type Format, type LocalDraft } from "@/lib/drafts";
import { markAuthor } from "@/lib/author";
import { allKinds, hrefOf, isKind, isSlug, kinds, refOf, slugify, type Kind } from "@/lib/works/kinds";
import PasswordForm from "../PasswordForm";
import type { Linked } from "../works/parts";
import { asks, blank, check, finalText, formatName, fromDraft, stillMissing, toDraft, toFields, toValues, type Ask, type Piece, type Values } from "./forms";
import { preparePhoto } from "./photo";

const Preview = dynamic(() => import("./Preview"), { ssr: false });

export type Published = Linked & { number?: number };
type Trouble = { message: string; problems?: string[] };

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const newId = () => crypto.randomUUID();
const addressOf = (piece: { kind: Format; slug: string }) => (piece.kind === "now" ? "/now" : hrefOf({ kind: piece.kind, slug: piece.slug }));

/** Never rejects: a lost or stalled connection comes back as a failure with status 0. */
async function api<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T & { error?: string; problems?: string[] } }> {
  try {
    const response = await fetch(path, { cache: "no-store", signal: AbortSignal.timeout(45_000), ...init });
    const data = await response.json().catch((error) => {
      if (response.ok) throw error; // cut off partway: not a success
      return {};
    });
    return { ok: response.ok, status: response.status, data };
  } catch {
    const error = "Couldn’t reach the site. Check your connection, then try again. Anything you’ve written is still here.";
    return { ok: false, status: 0, data: { error } as T & { error: string } };
  }
}

/**
 * The studio. Writing stays in this browser until Publish, which commits it to the public
 * repository; Vercel then deploys it, and it's live about a minute later.
 */
export default function Studio({ published }: { published: Published[] }) {
  const router = useRouter();
  // The address only says where the studio starts. Later changes to it must not reload over typing.
  const params = useSearchParams();
  const [start] = useState(() => {
    const essay = params.get("essay"); // the studio's older address for an essay
    const kind = params.get("kind");
    return { format: (essay ? "essay" : kind === "now" || isKind(kind) ? kind : "essay") as Format, slug: essay ?? (kind === "now" ? "now" : params.get("slug")) };
  });

  const [state, setState] = useState<"checking" | "locked" | "ready">("checking");
  const [canPublish, setCanPublish] = useState(true);
  const [works, setWorks] = useState<Published[]>(published);
  const [hasNow, setHasNow] = useState(false);
  const [drafts, setDrafts] = useState<LocalDraft[]>([]);
  const [piece, setPiece] = useState<Piece>(() => blank(start.format, today()));
  const [draftId, setDraftId] = useState<string | null>(null);
  const [addressTyped, setAddressTyped] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [note, setNote] = useState<React.ReactNode>(null);
  const [previewing, setPreviewing] = useState(false);
  const [photos, setPhotos] = useState<Map<string, string>>(new Map());
  const confirm = useRef<HTMLDialogElement>(null);
  const begun = useRef(false);
  const editing = Boolean(piece.sha);

  /* ---------- Opening ---------- */

  const show = useCallback((next: Piece, id: string | null = null) => {
    setPiece(next);
    setDraftId(id);
    setAddressTyped(Boolean(next.slug));
    setDirty(false);
    setTrouble(null);
    setNote(null);
  }, []);

  const openPublished = useCallback(
    async (format: Format, slug: string) => {
      setBusy("Opening");
      const { ok, data } = await api<{ sha: string; fields: Record<string, unknown>; text: string; postscripts: Piece["postscripts"]; transcript: string }>(
        `/api/editor/works/${format}/${encodeURIComponent(slug)}`,
      );
      setBusy(null);
      if (!ok) return setTrouble({ message: data.error ?? "Couldn’t open that." });
      show({ kind: format, slug, sha: data.sha, values: toValues(data.fields), text: data.text, postscripts: data.postscripts, transcript: data.transcript });
      if (data.problems?.length) setTrouble({ message: "This has problems the site will reject until they’re fixed:", problems: data.problems });
    },
    [show],
  );

  const begin = useCallback(async () => {
    setState("ready");
    markAuthor(true);
    setDrafts(listDrafts(localStorage));
    const { ok, data } = await api<{ works: { kind: Kind; slug: string }[]; now: boolean }>("/api/editor/works");
    if (ok) {
      setHasNow(data.now);
      setWorks(data.works.map((work) => published.find((each) => each.kind === work.kind && each.slug === work.slug) ?? { ...work, title: work.slug }));
    } else setTrouble({ message: data.error ?? "Couldn’t list what’s published." });
    // Signing in again mustn't reload over writing, so the address is only followed once.
    if (begun.current) return;
    begun.current = true;
    if (start.format === "now" ? ok && data.now : start.slug) await openPublished(start.format, start.slug!);
  }, [openPublished, published, start]);

  useEffect(() => {
    let cancelled = false;
    api<{ signedIn: boolean; canPublish: boolean }>("/api/editor/session").then(({ data }) => {
      if (cancelled) return;
      setCanPublish(data.canPublish !== false);
      if (data.signedIn) void begin();
      else setState("locked");
    });
    return () => {
      cancelled = true;
    };
  }, [begin]);

  /* ---------- Changing ---------- */

  const change = (patch: Partial<Piece>) => {
    begun.current = true;
    setDirty(true);
    setNote(null);
    setPiece((current) => ({ ...current, ...patch }));
  };
  /** Adds to the end of the text as it is now, not as it was when a slow upload began. */
  const append = (more: string) => {
    setDirty(true);
    setPiece((current) => ({ ...current, text: `${current.text.trimEnd()}\n\n${more}\n` }));
  };
  const set = (key: string, value: Values[string]) => {
    begun.current = true;
    setDirty(true);
    setNote(null);
    setPiece((current) => ({
      ...current,
      values: { ...current.values, [key]: value },
      ...(key === "title" && !current.sha && !addressTyped ? { slug: slugify(String(value)) } : {}),
    }));
  };

  // Leaving with writing that's saved nowhere asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Once a draft has been saved here on purpose, it keeps itself up to date.
  useEffect(() => {
    if (!dirty || !draftId) return;
    const timer = setTimeout(() => {
      if (!saveDraft(localStorage, toDraft(piece, draftId, Date.now()))) return;
      setDrafts(listDrafts(localStorage));
      setDirty(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [dirty, draftId, piece]);

  const discardOk = () => !dirty || window.confirm("Discard what you’ve written here? It isn’t saved anywhere else.");

  const nextNumber = (format: Format) => Math.max(0, ...works.filter((work) => work.kind === format).map((work) => work.number ?? 0)) + 1;

  function startNew(format: Format) {
    if (!discardOk()) return;
    if (format === "now" && hasNow) return void openPublished("now", "now");
    show(blank(format, today(), nextNumber(format)));
    router.replace(`/write?kind=${format}`, { scroll: false });
  }

  function pick(value: string) {
    if (!value || !discardOk()) return;
    const [from, ...rest] = value.split(":");
    if (from === "draft") {
      const draft = drafts.find((each) => each.id === rest[0]);
      if (draft) show(fromDraft(draft), draft.id);
      return;
    }
    const [format, slug] = rest[0].split("/") as [Format, string];
    router.replace(format === "now" ? "/write?kind=now" : `/write?kind=${format}&slug=${encodeURIComponent(slug)}`, { scroll: false });
    void openPublished(format, slug);
  }

  /* ---------- Drafts on this device ---------- */

  function saveHere() {
    const id = draftId ?? newId();
    if (!saveDraft(localStorage, toDraft(piece, id, Date.now()))) {
      return setTrouble({ message: "This browser wouldn’t keep it: private browsing, or no room left. Copy your writing somewhere safe before you leave." });
    }
    setDraftId(id);
    setDrafts(listDrafts(localStorage));
    setDirty(false);
    setTrouble(null);
    setNote("Saved on this device only. From here it saves itself as you write.");
  }

  function dropDraft() {
    if (!draftId || !window.confirm("Delete this draft from this device? There’s no other copy, unless you exported it.")) return;
    deleteDraft(localStorage, draftId);
    setDrafts(listDrafts(localStorage));
    show(blank(piece.kind, today(), nextNumber(piece.kind)));
  }

  function download() {
    const url = URL.createObjectURL(new Blob([exportDrafts(listDrafts(localStorage))], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `drafts-${today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function restore(file: File | undefined) {
    if (!file) return;
    const { added, same, error } = restoreDrafts(localStorage, await file.text(), newId);
    setDrafts(listDrafts(localStorage));
    if (error) return setTrouble({ message: error });
    setNote(`${added} restored${same ? `, ${same} already here` : ""}.`);
  }

  /* ---------- Photos ---------- */

  async function addPhoto(file: File | undefined, done: (path: string) => void) {
    if (!file) return;
    if (piece.kind !== "now" && !isSlug(piece.slug)) return setTrouble({ message: "Give this a title first, so the photo has somewhere to live." });
    if (!window.confirm("Photos go straight to the public repository, where anyone can see them, even before this is published. Add it?")) return;
    setBusy("Adding photo");
    setTrouble(null);
    try {
      const blob = await preparePhoto(file);
      const name = `${slugify(file.name.replace(/\.[^.]+$/, "")).slice(0, 40).replace(/-+$/, "") || "photo"}-${Date.now().toString(36)}`;
      const path = piece.kind === "now" ? `/now/photos/${name}.jpg` : `${hrefOf({ kind: piece.kind, slug: piece.slug })}/${name}.jpg`;
      const { ok, status, data } = await api(`/api/editor/images?path=${encodeURIComponent(path)}`, { method: "PUT", body: blob });
      if (status === 401) setState("locked");
      if (!ok) return setTrouble({ message: data.error ?? "Couldn’t add that photo." });
      setPhotos((current) => new Map(current).set(path, URL.createObjectURL(blob)));
      done(path);
    } catch {
      setTrouble({ message: "This browser couldn’t read that photo. Try a JPEG." });
    } finally {
      setBusy(null);
    }
  }

  /* ---------- Publishing ---------- */

  function askToPublish() {
    const { problems } = check(piece);
    if (problems.length) return setTrouble({ message: "Fix these first:", problems });
    setTrouble(null);
    confirm.current?.showModal();
  }

  async function publish() {
    confirm.current?.close();
    setBusy("Publishing");
    setTrouble(null);
    const { ok, status, data } = await api<{ sha: string; unchanged?: boolean }>(`/api/editor/works/${piece.kind}/${encodeURIComponent(piece.slug)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sha: piece.sha, fields: toFields(piece.kind, piece.values), text: finalText(piece), postscripts: piece.postscripts, transcript: piece.transcript }),
    });
    setBusy(null);
    if (status === 401) {
      setState("locked");
      return setTrouble({ message: "Your session ended. Sign in again; your writing is still here." });
    }
    if (!ok) return setTrouble({ message: data.error ?? "Couldn’t publish.", problems: data.problems });

    setPiece((current) => ({ ...current, sha: data.sha }));
    setAddressTyped(true);
    setDirty(false);
    if (draftId) {
      deleteDraft(localStorage, draftId);
      setDraftId(null);
      setDrafts(listDrafts(localStorage));
    }
    if (piece.kind === "now") setHasNow(true);
    else {
      const work: Published = { kind: piece.kind, slug: piece.slug, title: String(piece.values.title), number: Number(piece.values.number) || undefined };
      setWorks((current) => [work, ...current.filter((each) => refOf(each) !== refOf(work))]);
      router.replace(`/write?kind=${piece.kind}&slug=${encodeURIComponent(piece.slug)}`, { scroll: false });
    }
    setNote(
      data.unchanged ? (
        "That’s already what’s published."
      ) : (
        <>
          Published. It’s live in about a minute, at <a href={addressOf(piece)}>{addressOf(piece)}</a>.
        </>
      ),
    );
  }

  async function signOut() {
    if (!discardOk()) return;
    const { ok, data } = await api("/api/editor/session", { method: "DELETE" });
    if (!ok) return setTrouble({ message: data.error ?? "Couldn’t sign out." });
    markAuthor(false);
    show(blank("essay", today()));
    begun.current = true;
    setState("locked");
  }

  /* ---------- The page ---------- */

  if (state === "checking") return <p className="studio-note">Opening the studio…</p>;
  if (state === "locked") {
    return (
      <div className="password-card">
        {trouble && <p className="studio-alert">{trouble.message}</p>}
        <PasswordForm
          onSignedIn={() => {
            setTrouble(null);
            void begin();
          }}
        />
      </div>
    );
  }

  const ask = (each: Ask) => <Answer key={each.key} ask={each} value={piece.values[each.key]} set={(value) => set(each.key, value)} addPhoto={addPhoto} photo={photos.get(String(piece.values.poster ?? ""))} />;
  const connected = [
    ...((piece.values.related as string[]) ?? []).map((ref) => ({ ref, same: false })),
    ...((piece.values.sameMoment as string[]) ?? []).map((ref) => ({ ref, same: true })),
  ];
  const connect = (list: { ref: string; same: boolean }[]) => {
    set("related", list.filter((each) => !each.same).map((each) => each.ref));
    set("sameMoment", list.filter((each) => each.same).map((each) => each.ref));
  };
  const others = works.filter((work) => refOf(work) !== `${piece.kind}/${piece.slug}` && !connected.some((each) => each.ref === refOf(work)));
  const missing = stillMissing(piece);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        askToPublish();
      }}
    >
      {!canPublish && <p className="studio-alert">This isn’t the live site, so publishing is off. Writing, previews, and drafts on this device all work.</p>}

      <div className="studio-head">
        <label>
          <span>Open</span>
          <select value="" onChange={(event) => pick(event.target.value)}>
            <option value="">{editing || draftId ? String(piece.values.title || formatName(piece.kind)) : "Something already started…"}</option>
            {drafts.length > 0 && (
              <optgroup label="Only on this device">
                {drafts.map((draft) => (
                  <option key={draft.id} value={`draft:${draft.id}`}>
                    {String(draft.fields.title || "Untitled")} ({formatName(draft.kind)})
                  </option>
                ))}
              </optgroup>
            )}
            {hasNow && (
              <optgroup label="Now">
                <option value="published:now/now">Now</option>
              </optgroup>
            )}
            {allKinds.map((kind) => {
              const list = works.filter((work) => work.kind === kind);
              return (
                list.length > 0 && (
                  <optgroup key={kind} label={`Published: ${kinds[kind].many}`}>
                    {list.map((work) => (
                      <option key={work.slug} value={`published:${refOf(work)}`}>
                        {work.title}
                      </option>
                    ))}
                  </optgroup>
                )
              );
            })}
          </select>
        </label>
        <button type="button" onClick={signOut} className="quiet">
          Sign out
        </button>
      </div>

      <fieldset className="studio-formats">
        <legend>Start something new</legend>
        {[...allKinds, "now" as const].map((format) => (
          <button type="button" key={format} aria-pressed={piece.kind === format && !editing} onClick={() => startNew(format)}>
            {formatName(format)}
          </button>
        ))}
      </fieldset>

      {piece.kind === "now" ? (
        <label>
          <span>As of</span>
          <input type="date" value={String(piece.values.updated ?? "")} onChange={(event) => set("updated", event.target.value)} />
        </label>
      ) : (
        <>
          <label>
            <span>{piece.kind === "experiment" ? "The question" : "Title"}</span>
            <input value={String(piece.values.title ?? "")} onChange={(event) => set("title", event.target.value)} />
          </label>
          <label>
            <span>Address</span>
            <span className="studio-slug">
              {kinds[piece.kind].path}/
              <input
                readOnly={editing}
                value={piece.slug}
                onChange={(event) => {
                  setAddressTyped(true);
                  change({ slug: event.target.value });
                }}
              />
            </span>
            {editing && <span className="studio-note">An address never changes once it’s published, so links to it never break.</span>}
          </label>
          <label>
            <span>Summary</span>
            <input value={String(piece.values.summary ?? "")} onChange={(event) => set("summary", event.target.value)} />
            <span className="studio-note">One line, for the page, search results, and link previews</span>
          </label>
          <div className="studio-pair">{asks[piece.kind].first.map(ask)}</div>
          <details className="studio-more">
            <summary>More details</summary>
            <div className="studio-pair">{asks[piece.kind].more.map(ask)}</div>
          </details>
          <fieldset className="studio-links">
            <legend>Connected to</legend>
            {connected.map((each, i) => (
              <div key={each.ref}>
                <strong>{works.find((work) => refOf(work) === each.ref)?.title ?? each.ref}</strong>
                <label className="check">
                  <input type="checkbox" checked={each.same} onChange={(event) => connect(connected.map((one, j) => (j === i ? { ...one, same: event.target.checked } : one)))} />
                  The same moment
                </label>
                <button type="button" className="quiet" onClick={() => connect(connected.filter((_, j) => j !== i))}>
                  Remove
                </button>
              </div>
            ))}
            {others.length > 0 ? (
              <select aria-label="Connect something" value="" onChange={(event) => event.target.value && connect([...connected, { ref: event.target.value, same: false }])}>
                <option value="">Connect something…</option>
                {allKinds.map((kind) => {
                  const list = others.filter((work) => work.kind === kind);
                  return (
                    list.length > 0 && (
                      <optgroup key={kind} label={kinds[kind].name}>
                        {list.map((work) => (
                          <option key={work.slug} value={refOf(work)}>
                            {work.title}
                          </option>
                        ))}
                      </optgroup>
                    )
                  );
                })}
              </select>
            ) : (
              !connected.length && <p className="studio-note">Nothing else is published yet.</p>
            )}
            <p className="studio-note">Connect it here or on the other piece, not both. The link shows on both pages.</p>
          </fieldset>
        </>
      )}

      <label>
        <span>{piece.kind === "episode" ? "Notes (optional)" : piece.kind === "experiment" ? "Anything else (optional)" : "Text"}</span>
        <textarea
          rows={piece.kind === "episode" || piece.kind === "experiment" ? 8 : 20}
          value={piece.text}
          onChange={(event) => change({ text: event.target.value })}
          placeholder="Markdown: ## for a section, *emphasis*, [a link](https://example.com), > a quote."
        />
      </label>
      <PhotoButton label="Add a photo to the text" onPick={(file) => addPhoto(file, (path) => append(`![](${path} "A caption, or delete this and the quotes")`))} />

      {piece.kind === "episode" && (
        <label>
          <span>Transcript (optional)</span>
          <textarea className="is-short" rows={6} value={piece.transcript} onChange={(event) => change({ transcript: event.target.value })} />
        </label>
      )}

      {editing && piece.kind !== "now" && (
        <fieldset className="studio-postscripts">
          <legend>Postscripts</legend>
          <p className="studio-note">Something to add, looking back. It goes underneath with its date, and the original stays as it was.</p>
          {piece.postscripts.map((postscript, i) => {
            const edit = (patch: Partial<typeof postscript>) => change({ postscripts: piece.postscripts.map((one, j) => (j === i ? { ...one, ...patch } : one)) });
            return (
              <div key={i}>
                <input type="date" aria-label="Date of the postscript" value={postscript.date} onChange={(event) => edit({ date: event.target.value })} />
                <textarea className="is-short" aria-label="Postscript" rows={4} value={postscript.text} onChange={(event) => edit({ text: event.target.value })} />
                <button type="button" className="quiet" onClick={() => change({ postscripts: piece.postscripts.filter((_, j) => j !== i) })}>
                  Remove
                </button>
              </div>
            );
          })}
          <button type="button" className="quiet" onClick={() => change({ postscripts: [...piece.postscripts, { date: today(), text: "" }] })}>
            Add a postscript
          </button>
        </fieldset>
      )}

      {missing.length > 0 && (
        <div className="studio-missing">
          <p>It can be published without these, but not everyone will be able to follow it:</p>
          <ul>
            {missing.map((each) => (
              <li key={each}>{each}</li>
            ))}
          </ul>
        </div>
      )}

      {trouble && (
        <div role="alert" className="studio-alert">
          <p>{trouble.message}</p>
          {trouble.problems && (
            <ul>
              {trouble.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {note && (
        <p role="status" className="studio-alert">
          {note}
        </p>
      )}

      <div className="studio-actions">
        <button type="button" className="outline" onClick={() => setPreviewing(true)}>
          Preview
        </button>
        <button type="button" className="outline" onClick={saveHere}>
          Save privately on this device
        </button>
        <button type="submit" disabled={Boolean(busy) || !canPublish}>
          {busy ?? "Publish"}
        </button>
        <span className="studio-note" aria-live="polite">
          {dirty ? (draftId ? "Saving on this device…" : "Not saved anywhere yet") : draftId ? "Saved on this device, not published" : editing ? "Published" : ""}
        </span>
      </div>

      <details className="studio-more">
        <summary>Drafts on this device ({drafts.length})</summary>
        <p className="studio-note">
          Drafts live only in this browser. They don’t follow you to another device, clearing the browser’s data deletes them, and anyone who can use this browser could read them. Export a copy of anything you’d hate to lose.
        </p>
        <div className="studio-actions">
          <button type="button" className="outline" disabled={!drafts.length} onClick={download}>
            Export all
          </button>
          <label className="outline file">
            Restore from a file
            <input type="file" accept="application/json,.json" onChange={(event) => (void restore(event.target.files?.[0]), (event.target.value = ""))} />
          </label>
          {draftId && (
            <button type="button" className="quiet" onClick={dropDraft}>
              Delete this draft
            </button>
          )}
        </div>
      </details>

      <dialog ref={confirm} className="edit-dialog studio" aria-labelledby="publish-heading">
        <h2 id="publish-heading">{editing ? "Publish these changes?" : `Publish this ${piece.kind === "now" ? "page" : kinds[piece.kind].one}?`}</h2>
        <p>It becomes public: on the site at {addressOf(piece)}, and in a public GitHub repository that keeps every version, even if you change or remove it later.</p>
        <div className="studio-actions">
          <button type="button" className="outline" onClick={() => confirm.current?.close()}>
            Keep writing
          </button>
          <button type="button" onClick={publish}>
            Publish
          </button>
        </div>
      </dialog>

      {previewing && <Preview piece={piece} titles={works} photos={photos} onClose={() => setPreviewing(false)} />}
    </form>
  );
}

function PhotoButton({ label, onPick }: { label: string; onPick: (file: File | undefined) => void }) {
  return (
    <label className="outline file">
      {label}
      <input type="file" accept="image/*" onChange={(event) => (onPick(event.target.files?.[0]), (event.target.value = ""))} />
    </label>
  );
}

function Answer({
  ask,
  value,
  set,
  addPhoto,
  photo,
}: {
  ask: Ask;
  value: Values[string] | undefined;
  set: (value: Values[string]) => void;
  addPhoto: (file: File | undefined, done: (path: string) => void) => Promise<void>;
  photo?: string;
}) {
  if (ask.as === "check") {
    return (
      <label className="check">
        <input type="checkbox" checked={value === true} onChange={(event) => set(event.target.checked)} />
        {ask.label}
      </label>
    );
  }
  const text = String(value ?? "");
  return (
    <div className={ask.as === "area" ? "is-wide" : undefined}>
      <label>
        <span>{ask.label}</span>
        {ask.as === "area" ? (
          <textarea className="is-short" rows={3} value={text} onChange={(event) => set(event.target.value)} />
        ) : (
          <input type={ask.as === "date" ? "date" : "text"} inputMode={ask.as === "number" ? "numeric" : undefined} value={text} onChange={(event) => set(event.target.value)} />
        )}
        {ask.hint && <span className="studio-note">{ask.hint}</span>}
      </label>
      {ask.as === "photo" && (
        <>
          <PhotoButton label={text ? "Replace the still" : "Choose a still"} onPick={(file) => void addPhoto(file, set)} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {text && <img className="studio-still" src={photo ?? text} alt="" />}
        </>
      )}
    </div>
  );
}
