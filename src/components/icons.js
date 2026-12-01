// Inline SVG icons (stroke = currentColor).
const svg = (body, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icons = {
  menu: svg('<path d="M4 7h16M4 12h16M4 17h10"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  chevronDown: svg('<path d="M6 9l6 6 6-6"/>'),
  chevronLeft: svg('<path d="M15 6l-6 6 6 6"/>', 18),
  chevronRight: svg('<path d="M9 6l6 6-6 6"/>', 18),
  ar: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>'),
  camera: svg('<path d="M4 8.5A1.5 1.5 0 015.5 7h2l1.5-2h6L16.5 7h2A1.5 1.5 0 0120 8.5v9a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 17.5z"/><circle cx="12" cy="13" r="3.5"/>'),
  cube: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>'),
  rotate: svg('<path d="M20 12a8 8 0 11-2.3-5.6"/><path d="M20 4v4.5h-4.5"/>', 18),
  hand: svg('<path d="M8 13V6.5a1.5 1.5 0 013 0V12m0-1.5v-6a1.5 1.5 0 013 0V12m0-4.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-.6a6 6 0 01-4.8-2.4L4.3 15.6a1.6 1.6 0 012.4-2.1L8 15"/>', 18),
  lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>', 18),
  refresh: svg('<path d="M20 12a8 8 0 11-2.3-5.6"/><path d="M20 4v4.5h-4.5"/>', 18),
};

/** The Creamy Bites mark: a soft-serve swirl in a pink circle. */
export const logoMark = (size = 34) => `
<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
  <circle cx="24" cy="24" r="24" fill="#F6B9C9"/>
  <path d="M15 27c0-3 2.4-4.6 4.6-4.6-.6-3.4 2-6.4 5.4-6.4 0-2 1.6-3.5 3.6-3.5-.6 1.4-.2 2.8.8 3.6 2.6.6 4.2 3.2 3.6 5.8 2.2.4 3.8 2.4 3.8 4.8 0 .1 0 .2-.1.3H15.1c0-.1-.1 0-.1 0z" fill="#FFF7EE"/>
  <path d="M16 28.5h18l-3.2 9.2a2 2 0 01-1.9 1.3h-7.8a2 2 0 01-1.9-1.3z" fill="#4A2B21"/>
  <path d="M19.6 31h11M20.6 34h8.8" stroke="#F6B9C9" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;
