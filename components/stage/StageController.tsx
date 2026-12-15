"use client";

import { useEffect } from "react";
import { startStage } from "./controller";

/** Runs the homepage stage once the page is interactive. Renders nothing. */
export default function StageController() {
  useEffect(() => startStage(), []);
  return null;
}
