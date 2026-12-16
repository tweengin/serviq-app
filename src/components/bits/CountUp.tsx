"use client";

import React, { useEffect, useRef, useState } from "react";

interface CountUpProps {
  to: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function CountUp({
  to,
  durationMs = 850,
  prefix = "",
  suffix = "",
  className = "",
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const hasAnimatedRef = useRef(false);
  const prevTargetRef = useRef(to);
  const [displayValue, setDisplayValue] = useState(to);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      prevTargetRef.current = to;
      setDisplayValue(to);
      return;
    }

    let frameId = 0;

    function animate(fromValue: number, toValue: number) {
      if (fromValue === toValue) {
        setDisplayValue(toValue);
        return;
      }

      const startTime = performance.now();
      function step(now: number) {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(fromValue + (toValue - fromValue) * eased);
        setDisplayValue(current);
        if (progress < 1) {
          frameId = window.requestAnimationFrame(step);
        } else {
          setDisplayValue(toValue);
        }
      }
      frameId = window.requestAnimationFrame(step);
    }

    if (hasAnimatedRef.current) {
      const from = prevTargetRef.current;
      prevTargetRef.current = to;
      animate(from, to);
      return () => window.cancelAnimationFrame(frameId);
    }

    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      hasAnimatedRef.current = true;
      prevTargetRef.current = to;
      animate(0, to);
      return () => window.cancelAnimationFrame(frameId);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          hasAnimatedRef.current = true;
          prevTargetRef.current = to;
          animate(0, to);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frameId);
    };
  }, [to, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {displayValue.toLocaleString("tr-TR")}
      {suffix}
    </span>
  );
}
