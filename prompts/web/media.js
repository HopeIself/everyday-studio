(() => {
  const paths = {
    home: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    book: '<path d="M12 6c-2.5-2.3-6-2.4-9-1v14c3-1.4 6.5-1.3 9 1 2.5-2.3 6-2.4 9-1V5c-3-1.4-6.5-1.3-9 1z"/><path d="M12 6v14"/>',
    library: '<path d="M4 4v16M8 4v16M12 4v16M15 5l4-1 3 15-4 1z"/>',
    flask:
      '<path d="M9 3h6m-5 0v6l-6 9a2 2 0 0 0 1.7 3h12.6a2 2 0 0 0 1.7-3l-6-9V3"/><path d="M7.3 15h9.4"/><path d="M10 18h.1"/>',
    notebook:
      '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 7h4m-4 5h4m-4 5h4m5-9h5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5m-18 4 9 5 9-5"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    play: '<path d="m8 4 12 8-12 8z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pie: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12h8.5"/>',
    calendar:
      '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M7.5 3v4M16.5 3v4m-13 3.5h17"/>',
    tip: '<path d="M9 17c0-3-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 4-3 7zM9 20h6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.5 1.5c-.8.9-2 1.2-2 3M12 17h.01"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m7.5 12 3 3 6-7"/>',
    pen: '<path d="m14 5 5 5M4 20l4.5-.8L20 7.5a2.1 2.1 0 0 0 0-3l-.5-.5a2.1 2.1 0 0 0-3 0L5 15.5z"/>',
    file: '<path d="M5 3h9l5 5v13H5z"/><path d="M14 3v6h5M8.5 13h7m-7 4h5"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
    flag: '<path d="M5 21V4c4-3 8 2 14-.5v11c-6 3-10-2-14 .5"/>',
    spark: '<path d="m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16.5 7.5-2.8 6.2-6.2 2.8 2.8-6.2z"/>',
    copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v14h5"/>',
    external: '<path d="M13 4h7v7m0-7-9 9M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    save: '<path d="m3.5 12 5.2 5.2L20.5 5.5"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    globe:
      '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    mail: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="m3 6 9 6 9-6"/>',
    map: '<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15"/>',
    chat: '<path d="M20.5 12.5a8.5 8.5 0 0 1-9 7.5 10 10 0 0 1-3.5-.6L3 21l1.1-4.7a7.8 7.8 0 0 1-1.3-4.5 8.5 8.5 0 0 1 8.8-8.2c5 0 8.9 3.7 8.9 8.9z"/><path d="M8 11.5h.01M12 11.5h.01M16 11.5h.01"/>',
    clip: '<path d="m9 13 6-6a2 2 0 0 1 3 3l-8 8a4 4 0 0 1-6-6l9-9"/>',
    target:
      '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    rotate: '<path d="M3 10a9 9 0 1 1 1 7m-1-13v6h6"/>',
    search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
    screen:
      '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M12 17v4m-5 0h10M6 9l2 2-2 2m5 .2h3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
    inbox: '<path d="m3 14 3-10h12l3 10v6H3z"/><path d="M3 14h5l1.5 3h5l1.5-3h5"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    sliders:
      '<path d="M3 7h6m4 0h8M3 17h10m4 0h4"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  };
  window.studioIcon = (name, size = 20) =>
    '<svg class="icon" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (paths[name] || "") +
    "</svg>";
})();
