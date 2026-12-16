import React from "react";

interface StarBorderProps {
  children: React.ReactNode;
  color?: string;
  className?: string;
}

export function StarBorder({
  children,
  color = "#13B88A",
  className = "",
}: StarBorderProps) {
  return (
    <div
      className={`relative inline-flex overflow-hidden rounded-xl p-[2px] ${className}`}
    >
      <span
        aria-hidden="true"
        className="serviq-star-bottom pointer-events-none absolute -bottom-2 -right-3/4 z-0 h-[55%] w-[260%] rounded-full"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 22%)`,
        }}
      />
      <span
        aria-hidden="true"
        className="serviq-star-top pointer-events-none absolute -left-3/4 -top-2 z-0 h-[55%] w-[260%] rounded-full"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 22%)`,
        }}
      />
      <div className="relative z-10 inline-flex">{children}</div>
    </div>
  );
}
