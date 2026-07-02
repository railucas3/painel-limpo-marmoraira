import React from 'react';

/** Ícone refinado de "pedra/chapa" para o item Pedras da sidebar. */
export default function StoneIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M5 10.5 12 4l7 6.5-3 8.5H8l-3-8.5Z" />
      <path d="M5 10.5h14" opacity="0.6" />
      <path d="M12 4v6.5l-4 8.5" opacity="0.6" />
      <path d="M12 10.5l4 8.5" opacity="0.6" />
    </svg>
  );
}
