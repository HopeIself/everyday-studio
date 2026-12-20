const paths = {
  radar:
    '<circle cx="12" cy="12" r="9"/><path d="M17.5 5 12 12m4 0a4 4 0 1 1-4-4"/><circle cx="8" cy="17" r="1"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  radio:
    '<circle cx="12" cy="12" r="2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9m9-9a6.4 6.4 0 0 1 0 9M5 4a10.6 10.6 0 0 0 0 16M19 4a10.6 10.6 0 0 1 0 16"/>',
  sliders:
    '<path d="M3 6h8m4 0h6M3 12h2m4 0h12M3 18h10m4 0h4"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6m-6 4h5"/>',
  chart: '<path d="M3 3v17h18M7 15v-4m5 4V6m5 9v-6"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  book: '<path d="M3 5c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2zM12 7v14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  spark:
    '<path d="m10 3 1.7 5.3L17 10l-5.3 1.7L10 17l-1.7-5.3L3 10l5.3-1.7zM18 14l.9 2.5 2.6 1-2.6.9L18 21l-.9-2.6-2.6-.9 2.6-1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  link: '<path d="M10 14l4-4m-5 0 2-2 2-2a4 4 0 0 1 6 6l-3 3m-1-1-4 4a4 4 0 1 1-6-6l3-3"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  trash: '<path d="M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  refresh: '<path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/>',
  key: '<circle cx="8" cy="9" r="5"/><path d="m12 12 8 8 2-2-2-2-2 1-1-2"/>',
};
export const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
  (paths[name] || "") +
  "</svg>";
export function hydrateIcons(root = document) {
  root.querySelectorAll("i[data-icon]").forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
  });
}
