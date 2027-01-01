"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { kinds, type Kind } from "@/lib/works/kinds";
import PasswordForm from "./PasswordForm";

/**
 * The way into the studio: for something new, or for the piece on this page. To visitors it's a
 * small + at the foot of the page. In the author's own browser (lib/author.ts) it's a button that
 * stays in the corner and says what it does. The studio asks for the password first unless this browser is already signed in.
 */
export default function EditButton({ kind = "essay", slug, now = false }: { kind?: Kind; slug?: string; now?: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const target = now ? "/write?kind=now" : `/write?kind=${kind}${slug ? `&slug=${encodeURIComponent(slug)}` : ""}`;
  const label = now ? "Edit Now" : slug ? `Edit this ${kinds[kind].one}` : "Write something new";

  async function open() {
    try {
      const response = await fetch("/api/editor/session", { cache: "no-store" });
      const state = (await response.json()) as { signedIn?: boolean };
      if (state.signedIn) return router.push(target);
    } catch {
      // Fall through to the password; it reports any connection problem.
    }
    dialog.current?.showModal();
  }

  return (
    <>
      <button type="button" onClick={open} aria-label={label} className="edit-button">
        <span className="edit-plus" aria-hidden="true">
          +
        </span>
        <span className="edit-word" aria-hidden="true">
          {slug || now ? "Edit" : "Write"}
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Sign in to write"
        className="edit-dialog"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close(); // click outside the card closes it
        }}
      >
        <PasswordForm onSignedIn={() => router.push(target)} />
      </dialog>
    </>
  );
}
