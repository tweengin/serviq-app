import React from "react";

interface ServiqLogoProps {
  variant?: "light" | "dark";
  size?: "md" | "lg";
  showTagline?: boolean;
  className?: string;
}

export function ServiqLogo({
  variant = "light",
  size = "md",
  showTagline = false,
  className = "",
}: ServiqLogoProps) {
  const isDark = variant === "dark";
  const isLarge = size === "lg";
  const iconDim = isLarge ? 48 : 40;

  return (
    <div className={`inline-flex items-center gap-3.5 ${className}`}>
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-xs"
      >
        <path
          d="M32 6L54 14.5V31C54 44.5 44.6 54.8 32 59C19.4 54.8 10 44.5 10 31V14.5L32 6Z"
          fill={isDark ? "#172742" : "#FFFFFF"}
          stroke="#2457E6"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M20.5 31.5L23.5 23.5C24.2 21.8 25.8 20.8 27.6 20.8H36.4C38.2 20.8 39.8 21.8 40.5 23.5L43.5 31.5"
          stroke={isDark ? "#F8FAFC" : "#101A2B"}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="19" y="30" width="26" height="8.5" rx="3" fill="#2457E6" />
        <circle cx="24" cy="34.2" r="1.7" fill="#F8FAFC" />
        <circle cx="40" cy="34.2" r="1.7" fill="#F8FAFC" />
        <path
          d="M25.5 45.5L30.5 50.5L45.5 35.5"
          stroke="#13B88A"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="47.5" cy="33.5" r="2.8" fill="#13B88A" />
      </svg>

      <div className="flex flex-col leading-none">
        <span
          className={`font-extrabold tracking-tight ${
            isLarge ? "text-2xl" : "text-xl"
          } ${isDark ? "text-white" : "text-navy"}`}
        >
          SERV<span className={isDark ? "text-[#5C8DFF]" : "text-electric"}>IQ</span>
        </span>
        {showTagline && (
          <span
            className={`mt-1 font-semibold ${
              isLarge ? "text-xs" : "text-[11px]"
            } ${isDark ? "text-slate-300" : "text-slate-muted"}`}
          >
            Akıllı Servis, Güvenli Yolculuk
          </span>
        )}
      </div>
    </div>
  );
}
