/**
 * Whether this browser is the author's. Signing in to the studio marks it, and signing out
 * unmarks it. The mark only decides whether the Write button is easy to see; it opens nothing by
 * itself, and the password is still checked on the server.
 */
export const AUTHOR = "jackeliason:author";

export function markAuthor(on: boolean): void {
  document.documentElement.classList.toggle("is-author", on);
  try {
    if (on) localStorage.setItem(AUTHOR, "1");
    else localStorage.removeItem(AUTHOR);
  } catch {
    // Storage is turned off: the small + at the foot of the page still works.
  }
}
