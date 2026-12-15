"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import PasswordForm from "./PasswordForm";

/**
 * The + in the corner of the Essays panel and each essay. It opens the editor: for a new essay
 * from the archive, or for this essay from an essay's page. The editor asks for
 * the password first unless this browser is already signed in.
 */
export default function EditButton({ slug }: { slug?: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const target = slug ? `/write?essay=${encodeURIComponent(slug)}` : "/write";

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
      <button type="button" onClick={open} aria-label={slug ? "Edit this essay" : "Write a new essay"} className="edit-button">
        <span aria-hidden="true">+</span>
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
