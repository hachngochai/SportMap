"use client";

import { useEffect } from "react";
import { cueMascot } from "./mascot-motion";

export function MascotCelebration() {
  useEffect(() => { cueMascot("cheer_celebrate"); }, []);
  return null;
}
