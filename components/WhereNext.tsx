"use client";

/** "Where next?": opens somewhere else on the site, chosen at random. Without the script, Trajectory. */
export default function WhereNext({ places, className }: { places: string[]; className?: string }) {
  return (
    <a
      className={className ? `where-next ${className}` : "where-next"}
      href="/trajectory"
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        const elsewhere = places.filter((place) => place.split("#")[0] !== location.pathname || place.includes("#"));
        const place = elsewhere[Math.floor(Math.random() * elsewhere.length)];
        if (!place) return;
        event.preventDefault();
        // A panel's address on the homepage is only a change of hash, so the page has to be asked for.
        location.assign(place);
        if (location.pathname === "/" && place.startsWith("/#")) location.reload();
      }}
    >
      Where next?
    </a>
  );
}
