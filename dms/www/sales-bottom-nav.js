// Collapsible bottom bar (phone and tablet layout) of every Sales page.
// A small arrow tab on the bar hides it and brings it back.
// The choice is kept in localStorage, so it persists across pages and reloads.
(function () {
  const nav = document.querySelector('.bottom-nav');
  if (!nav) return;

  const STORAGE_KEY = 'dms_bottom_nav_collapsed';
  const root = document.documentElement;
  if (!nav.id) nav.id = 'bottom-nav';

  // Outside the bar, because the bar scrolls sideways and would cut the tab off.
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'bottom-nav-toggle';
  btn.setAttribute('aria-controls', nav.id);
  btn.innerHTML = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd"/></svg>';
  nav.insertAdjacentElement('afterend', btn);

  const setCollapsed = (collapsed) => {
    root.classList.toggle('bottom-nav-collapsed', collapsed);
    const label = collapsed ? 'Show menu' : 'Hide menu';
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-expanded', String(!collapsed));
  };

  btn.addEventListener('click', () => {
    const collapsed = !root.classList.contains('bottom-nav-collapsed');
    setCollapsed(collapsed);
    try { localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0'); } catch (e) { /* storage blocked */ }
  });

  // Each page switches to the sidebar at its own width, so ask the bar itself.
  const syncLayout = () => {
    root.classList.toggle('has-bottom-nav', getComputedStyle(nav).display !== 'none');
    root.style.setProperty('--bottom-nav-height', nav.offsetHeight + 'px');
  };

  let saved = false;
  try { saved = localStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { /* storage blocked */ }
  setCollapsed(saved);
  syncLayout();
  window.addEventListener('resize', syncLayout);
  window.addEventListener('load', syncLayout);
})();
