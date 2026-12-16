import React from "react";

interface ShinyTextProps {
  text: string;
  className?: string;
}

export function ShinyText({ text, className = "" }: ShinyTextProps) {
  return <span className={`serviq-shiny-text ${className}`}>{text}</span>;
}
