import React from 'react';

/** Ícone de "avaliação" (balão + estrela) para o item Reviews. */
export default function ReviewIcon(props) {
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
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9A1.5 1.5 0 0 1 18.5 16H13l-4 4v-4H5.5A1.5 1.5 0 0 1 4 14.5v-9Z" />
      <path
        d="m12 7.6 1.2 2.4 2.6.4-1.9 1.8.4 2.6L12 13.6l-2.3 1.2.4-2.6L8.2 10.4l2.6-.4L12 7.6Z"
        fill="currentColor"
        stroke="none"
        opacity="0.85"
      />
    </svg>
  );
}
