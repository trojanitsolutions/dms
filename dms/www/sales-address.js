// Billing / Shipping address section (New Order / New Quotation).
// One toggle collapses both addresses, and each address list is searchable.
// The page's own <select> stays the source of truth: a choice here sets its
// value and fires "change", so the page script works as before.
(function () {
  const section = document.getElementById('addr-section');
  const head = document.getElementById('addr-toggle');
  const summary = document.getElementById('addr-summary');
  if (!section || !head || !summary) return;

  /* ── Collapse ─────────────────────────────────────────── */
  const STORAGE_KEY = 'dms_addr_collapsed';

  const setCollapsed = (collapsed) => {
    section.classList.toggle('addr-collapsed', collapsed);
    head.setAttribute('aria-expanded', String(!collapsed));
    head.title = collapsed ? 'Show addresses' : 'Hide addresses';
  };

  head.addEventListener('click', () => {
    const collapsed = !section.classList.contains('addr-collapsed');
    setCollapsed(collapsed);
    try { localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0'); } catch (e) { /* storage blocked */ }
  });

  // Collapsed unless the user left it open last time.
  let saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* storage blocked */ }
  setCollapsed(saved !== '0');

  /* ── Searchable address list ──────────────────────────── */
  const CLEAR_ICON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"/></svg>';

  const selectedLabel = (select) => (select.value ? select.selectedOptions[0].textContent : '');

  // Every typed word must be in the address, in any order.
  const matchingOptions = (select, term) => {
    const words = term.toLowerCase().split(/[\s,]+/).filter(Boolean);
    return [...select.options].filter((option) => {
      const text = option.textContent.toLowerCase();
      return option.value && words.every((word) => text.includes(word));
    });
  };

  function makePicker(kind) {
    const select = document.getElementById(kind + '-address-select');
    if (!select) return null;

    const wrap = document.createElement('div');
    wrap.className = 'addr-picker';
    select.parentNode.insertBefore(wrap, select);

    const input = document.createElement('input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.placeholder = 'Search address…';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-label', 'Search ' + kind + ' address');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');

    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'addr-clear';
    clear.title = 'Clear address';
    clear.setAttribute('aria-label', 'Clear ' + kind + ' address');
    clear.innerHTML = CLEAR_ICON;

    const list = document.createElement('div');
    list.className = 'addr-results';
    list.id = kind + '-address-results';
    list.hidden = true;
    list.setAttribute('role', 'listbox');
    input.setAttribute('aria-controls', list.id);

    wrap.append(select, input, clear, list);

    let matches = [];
    let active = -1;

    const close = () => {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      section.classList.toggle('addr-searching', !!section.querySelector('.addr-results:not([hidden])'));
    };

    const setActive = (index) => {
      active = index;
      [...list.children].forEach((row, i) => {
        row.classList.toggle('active', i === active);
        if (i === active) {
          row.scrollIntoView({ block: 'nearest' });
          input.setAttribute('aria-activedescendant', row.id);
        }
      });
    };

    const open = (term) => {
      if (input.disabled) return;
      matches = matchingOptions(select, term);
      active = -1;
      input.removeAttribute('aria-activedescendant');
      list.replaceChildren(...matches.map((option, i) => {
        const row = document.createElement('div');
        row.className = 'addr-result';
        row.id = list.id + '-' + i;
        row.dataset.idx = i;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', String(option.value === select.value));
        row.textContent = option.textContent;
        return row;
      }));
      if (!matches.length) {
        const empty = document.createElement('div');
        empty.className = 'addr-empty';
        empty.textContent = 'No matching addresses.';
        list.appendChild(empty);
      }
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      section.classList.add('addr-searching');
    };

    const choose = (value) => {
      close();
      if (select.value !== value) {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      input.value = selectedLabel(select);
    };

    input.addEventListener('focus', () => { input.select(); open(''); });
    input.addEventListener('click', () => { if (list.hidden) open(''); });
    input.addEventListener('input', () => open(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) open('');
        else if (matches.length) {
          setActive(e.key === 'ArrowDown' ? Math.min(active + 1, matches.length - 1) : Math.max(active - 1, 0));
        }
      } else if (e.key === 'Enter' && !list.hidden) {
        e.preventDefault();
        // Without an arrow-key choice, Enter takes the first match of a typed search only.
        const typed = input.value.trim() && input.value !== selectedLabel(select);
        const option = matches[active >= 0 ? active : 0];
        if (option && (active >= 0 || typed)) choose(option.value);
      } else if (e.key === 'Escape' && !list.hidden) {
        close();
        input.value = selectedLabel(select);
      }
    });
    // Leaving the box without a choice puts the selected address back.
    input.addEventListener('blur', () => { close(); input.value = selectedLabel(select); });

    // Keep focus in the box, so that blur does not close the list before the click.
    list.addEventListener('mousedown', (e) => e.preventDefault());
    list.addEventListener('click', (e) => {
      const row = e.target.closest('.addr-result');
      if (!row) return;
      choose(matches[Number(row.dataset.idx)].value);
      input.blur(); // also hides the phone keyboard
    });
    clear.addEventListener('mousedown', (e) => e.preventDefault());
    clear.addEventListener('click', () => choose(''));

    const sync = () => {
      wrap.hidden = select.style.display === 'none';
      input.disabled = select.disabled;
      clear.hidden = select.disabled || !select.value;
      if (wrap.hidden || input.disabled) close();
      // Do not overwrite text while the user is typing.
      if (list.hidden) input.value = selectedLabel(select);
    };

    return { select, sync };
  }

  const billing = makePicker('billing');
  const shipping = makePicker('shipping');
  const sameCheckbox = document.getElementById('shipping-same-checkbox');

  /* ── Summary line ─────────────────────────────────────── */
  const isShown = (id) => {
    const el = document.getElementById(id);
    return !!el && el.style.display !== 'none';
  };

  const addSummaryPart = (name, text, missing) => {
    const part = document.createElement('span');
    part.className = 'addr-summary-part' + (missing ? ' addr-missing' : '');
    part.textContent = name ? name + ': ' + text : text;
    summary.appendChild(part);
  };

  const updateSummary = () => {
    summary.replaceChildren();
    if (section.classList.contains('addr-no-party')) return addSummaryPart('', 'Select a customer or lead first');
    if (isShown('billing-address-loading')) return addSummaryPart('', 'Loading…');
    if (isShown('billing-address-none-msg')) return addSummaryPart('', 'No addresses found');

    const billingText = billing ? selectedLabel(billing.select) : '';
    addSummaryPart('Billing', billingText || 'Not selected', !billingText);
    if (sameCheckbox?.checked) return addSummaryPart('Shipping', 'Same as billing');
    const shippingText = shipping ? selectedLabel(shipping.select) : '';
    addSummaryPart('Shipping', shippingText || 'Not selected', !shippingText);
  };

  // The page calls this after it changes an address from script,
  // because setting select.value fires no event.
  window.syncAddressPickers = () => {
    billing?.sync();
    shipping?.sync();
    updateSummary();
  };

  // Wait for the page's own change handlers to finish first.
  section.addEventListener('change', (e) => {
    if (e.target.matches('select, #shipping-same-checkbox')) setTimeout(window.syncAddressPickers);
  });
  window.syncAddressPickers();
})();
