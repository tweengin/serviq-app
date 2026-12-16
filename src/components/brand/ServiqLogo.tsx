import React from "react";

interface ServiqLogoProps {
  variant?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  iconOnly?: boolean;
  className?: string;
}

export function ServiqLogo({
  variant = "light",
  size = "md",
  showTagline = false,
  iconOnly = false,
  className = "",
}: ServiqLogoProps) {
  const isDark = variant === "dark";

  if (iconOnly) {
    const src = isDark
      ? "/brand/serviq-icon-dark.png"
      : "/brand/serviq-icon.png";
    const sizeClass =
      size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-10 w-10";

    return (
      <span className={`inline-flex shrink-0 items-center ${className}`}>
        <img
          src={src}
          alt="SERVIQ"
          draggable={false}
          className={`${sizeClass} shrink-0 object-contain`}
        />
      </span>
    );
  }

  const src = showTagline
    ? isDark
      ? "/brand/serviq-logo-dark.png"
      : "/brand/serviq-logo-light.png"
    : isDark
      ? "/brand/serviq-logo-compact-dark.png"
      : "/brand/serviq-logo-compact-light.png";

  const heightClass = showTagline
    ? size === "sm"
      ? "h-8 sm:h-9"
      : size === "lg"
        ? "h-11 sm:h-13"
        : "h-10 sm:h-11"
    : size === "sm"
      ? "h-7 sm:h-8"
      : size === "lg"
        ? "h-10 sm:h-12"
        : "h-9 sm:h-10";

  return (
    <span className={`inline-flex shrink-0 items-center ${className}`}>
      <img
        src={src}
        alt="SERVIQ — Akıllı Servis, Güvenli Yolculuk"
        draggable={false}
        className={`${heightClass} w-auto shrink-0 object-contain select-none`}
      />
    </span>
  );
}
