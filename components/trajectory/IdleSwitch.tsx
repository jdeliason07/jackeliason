"use client";

import { useSyncExternalStore } from "react";
import { IDLE_AFTER, SETTING } from "@/lib/idle";

const CHANGED = "screensaver-setting";

export function screensaverOn(): boolean {
  try {
    return localStorage.getItem(SETTING) === "on";
  } catch {
    return false;
  }
}

export function watchSetting(changed: () => void) {
  addEventListener(CHANGED, changed);
  addEventListener("storage", changed);
  return () => {
    removeEventListener(CHANGED, changed);
    removeEventListener("storage", changed);
  };
}

/** Turns the homepage's own screensaver on or off, on this device. Off until someone wants it. */
export default function IdleSwitch({ explain = false }: { explain?: boolean }) {
  const on = useSyncExternalStore(watchSetting, screensaverOn, () => false);
  return (
    <span className="idle-setting needs-motion">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        className="switch"
        title={`On this device, the homepage turns into Trajectory after ${IDLE_AFTER} seconds without a touch.`}
        onClick={() => {
          try {
            localStorage.setItem(SETTING, on ? "off" : "on");
          } catch {
            // Storage is turned off, so there's nowhere to keep the choice.
          }
          dispatchEvent(new Event(CHANGED));
        }}
      >
        <span>Start when idle</span>
        <i aria-hidden="true" />
      </button>
      {explain && <span className="idle-explain">On this device, the homepage turns into Trajectory after {IDLE_AFTER} seconds without a touch.</span>}
    </span>
  );
}
