// Simple line icons drawn for ClassCue. Emoji render differently on every phone and are read
// out oddly by screen readers; these are consistent, and always shown next to a word.

const P = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none"/>',
  lost: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  rest: '<path d="M3 11c2.6 3.1 5.6 4.6 9 4.6s6.4-1.5 9-4.6"/><path d="m6.6 14.3-1.5 2.4M12 15.6v2.8M17.4 14.3l1.5 2.4"/>',
  notes: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5V5.5M9 8h6M9 11.5h4"/>',
  homework: '<path d="M10 6.5h10M10 12h10M10 17.5h10"/><path d="m4 6.5 1.3 1.3L7.8 5.2M4 12l1.3 1.3 2.5-2.6M4 17.5l1.3 1.3 2.5-2.6"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4.5v4.2h4.2"/><path d="M12 7.5V12l3 2"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.9-1.1 1.6v.5"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  name: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.8 2H4.2z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  question: '<path d="M20.5 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.5a8 8 0 1 1 15.1-4z"/><path d="M10.4 9.3a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.9.7-.9 1.2v.4"/><circle cx="12" cy="15.2" r=".6" fill="currentColor"/>',
  task: '<path d="M4 20h4.2L19.4 8.8a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0L4 15.8z"/><path d="m13.8 6 4.2 4.2"/>',
  key: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  definition: '<path d="M3 5h6a3 3 0 0 1 3 3v12a2.2 2.2 0 0 0-2.2-2.2H3z"/><path d="M21 5h-6a3 3 0 0 0-3 3v12a2.2 2.2 0 0 1 2.2-2.2H21z"/>',
  screen: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/><path d="M10 8.5v4M12.5 7.5v6M15 9.5v2"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
};

/** SVG markup for an icon. Only our own constant strings are ever used here. */
export function iconSvg(name, size = 22) {
  const body = P[name] || "";
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

/** A DOM node holding the icon. */
export function icon(name, size) {
  const span = document.createElement("span");
  span.className = "icon-wrap";
  span.innerHTML = iconSvg(name, size);
  return span;
}

/** Replace every <i data-icon="name"></i> placeholder in the page with its SVG. */
export function hydrateIcons(root = document) {
  for (const node of root.querySelectorAll("i[data-icon]")) {
    node.outerHTML = iconSvg(node.dataset.icon, Number(node.dataset.size) || 22);
  }
}

export const ICON_NAMES = Object.keys(P);
