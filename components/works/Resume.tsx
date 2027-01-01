"use client";

import { useSyncExternalStore } from "react";
import { readMarks, resumeFrom, type Listed } from "@/lib/progress";

const never = () => () => {};
const raw = () => {
  try {
    return JSON.stringify(readMarks(localStorage));
  } catch {
    return "{}";
  }
};

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** "Pick up where you left off", when this browser remembers a place. Empty otherwise. */
export default function Resume({ listed, className = "resume" }: { listed: Listed[]; className?: string }) {
  const marks = useSyncExternalStore(never, raw, () => "{}");
  const place = resumeFrom(JSON.parse(marks), listed);
  if (!place) return null;
  return (
    <p className={className}>
      <a href={place.href}>
        {place.next ? "Next for you: " : "Pick up where you left off: "}
        <cite>{place.title}</cite>
        {place.seconds ? `, at ${clock(place.seconds)}` : ""}
      </a>
    </p>
  );
}
