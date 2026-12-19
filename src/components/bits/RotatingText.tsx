"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

interface RotatingTextProps {
  texts: string[];
  intervalMs?: number;
  className?: string;
}

export function RotatingText({
  texts,
  intervalMs = 2800,
  className = "",
}: RotatingTextProps) {
  const [index, setIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (texts.length <= 1 || reducedMotion) return;

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % texts.length);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [texts, intervalMs, reducedMotion]);

  return (
    <span className={`inline-block min-h-[1.2em] overflow-hidden align-bottom ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={texts[index]}
          initial={reducedMotion ? false : { y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reducedMotion ? { opacity: 1 } : { y: -16, opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.32, ease: "easeOut" }}
          className="inline-block"
        >
          {texts[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
