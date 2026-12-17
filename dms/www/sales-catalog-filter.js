// Filters button next to the catalog search (New Order / New Quotation).
// Opens and closes the dropdown. The page script still handles the checkboxes.
(function () {
  // Clear (x) button inside the search box.
  const search = document.getElementById('item-search');
  if (search) {
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'search-clear';
    clear.title = 'Clear search';
    clear.setAttribute('aria-label', 'Clear search');
    clear.innerHTML = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"/></svg>';
    search.insertAdjacentElement('afterend', clear);
    clear.addEventListener('click', () => {
      // The page's clearItemSearch also restores the catalog scroll position.
      if (typeof window.clearItemSearch === 'function') window.clearItemSearch();
      else { search.value = ''; search.dispatchEvent(new Event('input', { bubbles: true })); }
      search.focus();
    });
  }

  // One toggle for the warehouse, category and search rows. On PC, only the search row:
  // warehouse and category are in the sidebar there.
  // The choice is kept in localStorage, so it persists across pages and reloads.
  const panel = document.getElementById('catalog-panel');
  if (panel) {
    const TOOLS_KEY = 'dms_catalog_tools_collapsed';
    const warehouse = document.getElementById('mob-warehouse-select');
    const category = document.getElementById('mob-cat-select');
    const count = document.getElementById('item-count');

    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'tools-head';
    head.setAttribute('aria-controls', panel.id);
    head.innerHTML = '<span class="tools-chevron"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd"/></svg></span>'
      + '<span class="tools-title">Search</span><span class="tools-summary"></span>';
    panel.insertBefore(head, panel.firstChild);
    const summary = head.querySelector('.tools-summary');

    const selectedText = (select) => (select?.value ? select.selectedOptions[0]?.textContent.trim() : '');
    const updateSummary = () => {
      const term = search?.value.trim();
      const parts = [
        { text: term && '“' + term + '”' },
        { text: count?.textContent.trim() },
        // The PC layout shows these two in the sidebar, so CSS hides them there.
        { text: selectedText(warehouse), cls: 'tools-context' },
        { text: selectedText(category), cls: 'tools-context' },
      ];
      summary.replaceChildren(...parts.filter((part) => part.text).map((part) => {
        const el = document.createElement('span');
        el.className = 'tools-part ' + (part.cls || '');
        el.textContent = part.text;
        return el;
      }));
    };

    const setCollapsed = (collapsed) => {
      panel.classList.toggle('tools-collapsed', collapsed);
      head.setAttribute('aria-expanded', String(!collapsed));
      head.title = collapsed ? 'Show search' : 'Hide search';
    };
    head.addEventListener('click', () => {
      const collapsed = !panel.classList.contains('tools-collapsed');
      setCollapsed(collapsed);
      try { localStorage.setItem(TOOLS_KEY, collapsed ? '1' : '0'); } catch (e) { /* storage blocked */ }
    });

    let saved = false;
    try { saved = localStorage.getItem(TOOLS_KEY) === '1'; } catch (e) { /* storage blocked */ }
    setCollapsed(saved);

    // The page rewrites the item count after every load, search and filter change.
    if (count) new MutationObserver(updateSummary).observe(count, { childList: true, characterData: true, subtree: true });
    panel.addEventListener('change', updateSummary);
    updateSummary();
  }

  const btn = document.getElementById('filter-btn');
  const menu = document.getElementById('filter-menu');
  if (!btn || !menu) return;

  const setOpen = (open) => {
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  };

  // Show a dot on the button while any filter is on.
  // Rows that the page hides (for example, In stock only) do not count.
  const syncActive = () => {
    const on = [...menu.querySelectorAll('input[type=checkbox]')]
      .some((cb) => cb.checked && cb.closest('label')?.style.display !== 'none');
    btn.classList.toggle('has-active', on);
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(menu.hidden);
  });
  menu.addEventListener('change', syncActive);
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !menu.contains(e.target) && e.target !== btn) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); }
  });

  // The page restores the saved checkbox states during its own start-up.
  syncActive();
  window.addEventListener('load', syncActive);
  setTimeout(syncActive, 1500);
})();
