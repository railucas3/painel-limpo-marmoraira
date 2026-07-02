import React from 'react';

/** Logo-marca "zetto": um Z estilizado dentro de um bloco de pedra. */
export default function ZettoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect
        x="3"
        y="3"
        width="26"
        height="26"
        rx="7"
        stroke="currentColor"
        strokeOpacity="0.18"
        strokeWidth="1.25"
      />
      <path
        d="M11 11 L21 11 L11 21 L21 21"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.5" cy="11" r="1.4" fill="oklch(var(--accent))" />
    </svg>
  );
}
