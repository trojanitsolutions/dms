/*
 * Sales portal — Sales Return page.
 *
 *   /sales-return                        find a submitted invoice (customer, item, date), then return items
 *   /sales-return?invoice=<name>         return items of a known invoice
 *   /sales-return?invoice=<name>&item=<code>   only that item (set when the invoice was found by item)
 *
 * The return is saved as a draft credit note by dms.api.sales_invoice.create_sales_return;
 * the server decides which invoices the user may return.
 */
(function () {
  const API = 'dms.api.sales_invoice.';
  const SEARCH_DELAY = 300;
  const PAGE_SIZE = 20;
  const ret = { invoice: '', item: '', items: [], data: null, confirmReturns: false, busy: false };
  let searchTimer, searchSeq = 0, openSeq = 0, listLoaded = false;

  const $ = (id) => document.getElementById(id);
  const body = $('ret-body');
  const list = $('ret-list');
  const submitBtn = $('ret-submit');

  /* ── HTTP ─────────────────────────────────────────────── */
  function csrf() {
    const m = document.cookie.match(/X-Frappe-CSRF-Token=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : (window.csrf_token || 'fetch');
  }

  async function call(method, args, post) {
    const params = new URLSearchParams(args);
    const headers = { 'X-Frappe-CSRF-Token': csrf(), Accept: 'application/json' };
    const r = post
      ? await fetch(`/api/method/${API}${method}`, {
          method: 'POST', body: params,
          headers: { ...headers, 'Content-Type': 'application/x-www-form-urlencoded' },
        })
      : await fetch(`/api/method/${API}${method}?${params}`, { headers });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(serverError(data));
    return data.message;
  }

  // Frappe puts user-facing errors in _server_messages (JSON list of JSON objects).
  function serverError(data) {
    try {
      const all = JSON.parse(data._server_messages || '[]')
        .map((m) => { try { return JSON.parse(m); } catch (e) { return { message: m }; } });
      // Information notes can come along with the error; show only the error when it is marked.
      const errors = all.filter((m) => m.raise_exception);
      const msgs = errors.length ? errors : all;
      if (msgs.length) return msgs.map((m) => stripHtml(m.message)).join(' ');
    } catch (e) { /* fall through */ }
    if (data.exception) return String(data.exception).split(':').slice(1).join(':').trim() || data.exception;
    return 'Something went wrong.';
  }

  /* ── Formatting ───────────────────────────────────────── */
  function stripHtml(html) { return new DOMParser().parseFromString(html, 'text/html').body.textContent; }
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  }
  function fmt(n) {
    return 'QAR ' + Number(n || 0).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtDate(s) {
    if (!s) return '';
    return new Date(String(s).replace(' ', 'T')).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function docTotal(d) { return d.disable_rounded_total || !d.rounded_total ? d.grand_total : d.rounded_total; }

  function showError(msg) { $('ret-error').textContent = msg; $('ret-error').hidden = !msg; }
  function setHeader(title, sub) { $('ret-title').textContent = title; $('ret-sub').textContent = sub; }

  /* ── Steps follow the URL, so Back and refresh work ───── */
  function showStep() {
    const params = new URLSearchParams(location.search);
    const invoice = (params.get('invoice') || '').trim();
    $('step-pick').hidden = !!invoice;
    $('step-items').hidden = !invoice;
    $('ret-back').hidden = !invoice;
    showError('');
    if (invoice) openItems(invoice, (params.get('item') || '').trim());
    else showPicker();
  }

  function goBack() {
    if (history.state?.fromPicker) history.back();
    else location.href = '/sales-invoice';
  }

  /* ── Step 1: choose an invoice ────────────────────────── */
  function showPicker() {
    openSeq++;
    ret.invoice = '';
    setHeader('Sales Return', 'Choose the invoice to return.');
    if (!listLoaded) searchInvoices();
  }

  function readFilters() {
    return {
      customer: customerPicker.value,
      item: itemPicker.value,
      from_date: $('ret-from').value,
      to_date: $('ret-to').value,
      search: $('ret-search').value.trim(),
    };
  }

  function clearFilters() {
    customerPicker.clear();
    itemPicker.clear();
    ['ret-from', 'ret-to', 'ret-search'].forEach((id) => { $(id).value = ''; });
    searchInvoices();
  }

  // offset > 0 adds the next page under the rows already shown.
  async function searchInvoices(offset = 0) {
    clearTimeout(searchTimer);
    const seq = ++searchSeq;
    const filters = readFilters();
    const filtered = Object.values(filters).some(Boolean);
    $('ret-clear').hidden = !filtered;
    const more = list.querySelector('[data-more]');
    if (offset && more) { more.disabled = true; more.textContent = 'Loading…'; }
    else list.innerHTML = '<div class="ret-empty">Loading invoices…</div>';
    let res;
    try {
      res = await call('get_sales_invoices', {
        ...filters, kind: 'invoices', submitted_only: 1, exact: 1, limit_start: offset, limit_page_length: PAGE_SIZE,
      });
    } catch (e) {
      if (seq !== searchSeq) return;
      if (offset && more) { more.disabled = false; more.textContent = 'Show more'; }
      else list.innerHTML = '';
      listLoaded = false;
      if (!ret.invoice) showError(e.message);
      return;
    }
    if (seq !== searchSeq) return;
    listLoaded = true;
    if (!ret.invoice) showError('');
    const rows = (res.invoices || []).map((inv) => pickRow(inv, filters.item)).join('');
    const moreBtn = res.has_more
      ? `<button type="button" class="ret-btn ret-more" data-more="${offset + PAGE_SIZE}">Show more</button>` : '';
    if (offset) {
      more?.remove();
      list.insertAdjacentHTML('beforeend', rows + moreBtn);
    } else {
      list.innerHTML = rows ? rows + moreBtn
        : `<div class="ret-empty">${filtered ? 'No submitted invoices match these filters.' : 'No submitted invoices to return.'}</div>`;
    }
  }

  // item: the chosen item code; its sold qty and rate are shown on the row.
  function pickRow(inv, item) {
    const sold = item ? (inv.items || []).filter((it) => it.item_code === item)
      .map((it) => `<span class="ret-pick-item">${esc(it.item_code)} · ${esc(it.qty)} ${esc(it.uom)} × ${fmt(it.rate)}</span>`).join('') : '';
    const tag = inv.has_returns ? '<span class="ret-tag">Has returns</span>' : '';
    return `<button type="button" class="ret-pick-row" data-pick="${esc(inv.name)}">
      <span class="ret-pick-main">
        <span class="ret-code">${esc(inv.name)}</span>
        <span class="ret-name">${fmtDate(inv.posting_date)} · ${esc(inv.customer_name || inv.customer)}</span>
        ${sold}
      </span>
      <span class="ret-pick-side">${tag}<span class="ret-amount">${fmt(docTotal(inv))}</span></span>
    </button>`;
  }

  function pickInvoice(invoice) {
    const params = new URLSearchParams({ invoice });
    if (itemPicker.value) params.set('item', itemPicker.value);
    history.pushState({ fromPicker: true }, '', `?${params}`);
    showStep();
    document.querySelector('.main').scrollTop = 0;
    window.scrollTo(0, 0);
  }

  /* Suggestion field. Only a picked row sets .value (an ID); editing the text unsets it.
   * load(text) returns [{id, name}]; onChange runs when the picked value changes. */
  function createPicker(inputId, { load, onChange }) {
    const input = $(inputId);
    const box = input.parentElement.querySelector('.suggest-list');
    const picker = { value: '', clear };
    let timer, seq = 0, active = -1;

    function hide() {
      clearTimeout(timer);
      seq++;
      active = -1;
      box.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }
    function clear() { picker.value = ''; input.value = ''; hide(); }

    async function suggest() {
      const mine = ++seq;
      let rows;
      try { rows = await load(picker.value ? '' : input.value.trim()); } catch (e) { rows = null; }
      if (mine !== seq || document.activeElement !== input) return;
      active = -1;
      if (!rows) box.innerHTML = '<div class="suggest-empty">Could not load the list</div>';
      else if (!rows.length) box.innerHTML = '<div class="suggest-empty">No matches</div>';
      else {
        box.innerHTML = rows.map((r, i) => `<button type="button" tabindex="-1" class="suggest-row" role="option"
          id="${box.id}-${i}" data-id="${esc(r.id)}" data-name="${esc(r.name)}">
          <span class="suggest-name">${esc(r.name)}</span><span class="suggest-id">${esc(r.id)}</span></button>`).join('');
      }
      box.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }

    function choose(row) {
      picker.value = row.dataset.id;
      input.value = row.dataset.name;
      hide();
      onChange();
    }

    function move(step) {
      const rows = [...box.querySelectorAll('.suggest-row')];
      if (!rows.length) return;
      active = active < 0 && step < 0 ? rows.length - 1 : (active + step + rows.length) % rows.length;
      rows.forEach((r, i) => r.classList.toggle('active', i === active));
      rows[active].scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', rows[active].id);
    }

    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(suggest, SEARCH_DELAY);
      if (picker.value) { picker.value = ''; onChange(); }
    });
    input.addEventListener('focus', suggest);
    // Text that was typed but not picked does not filter, so do not leave it there.
    input.addEventListener('blur', () => { hide(); if (!picker.value) input.value = ''; });
    input.addEventListener('keydown', (e) => {
      if (box.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(box.querySelectorAll('.suggest-row')[active]); }
      else if (e.key === 'Escape') { e.preventDefault(); hide(); }
    });
    // mousedown keeps focus on the input until the pick is made
    box.addEventListener('mousedown', (e) => e.preventDefault());
    box.addEventListener('click', (e) => {
      const row = e.target.closest('.suggest-row');
      if (row) choose(row);
    });
    return picker;
  }

  const customerPicker = createPicker('ret-customer', {
    load: async (txt) => (await call('search_invoice_customers', { txt, submitted_only: 1 }) || [])
      .map((c) => ({ id: c.customer, name: c.customer_name || c.customer })),
    // Item suggestions depend on the customer.
    onChange: () => { itemPicker.clear(); searchInvoices(); },
  });
  const itemPicker = createPicker('ret-item', {
    load: async (txt) => (await call('search_invoice_items', { txt, customer: customerPicker.value, submitted_only: 1 }) || [])
      .map((it) => ({ id: it.item_code, name: it.item_name || it.item_code })),
    onChange: () => searchInvoices(),
  });

  /* ── Step 2: items and quantities ─────────────────────── */
  // When the invoice was found by item, only that item is offered for return.
  async function openItems(invoice, item) {
    const seq = ++openSeq;
    Object.assign(ret, { invoice, item, items: [], data: null, confirmReturns: false });
    setHeader(`Return ${invoice}`, '');
    body.innerHTML = '<div class="ret-empty">Loading items…</div>';
    $('ret-foot').hidden = true;

    let data;
    try {
      data = await call('get_return_items', { invoice });
    } catch (e) {
      if (seq !== openSeq) return;
      body.innerHTML = '';
      showError(e.message);
      return;
    }
    if (seq !== openSeq) return;
    if (item) data.items = data.items.filter((it) => it.item_code === item);
    ret.data = data;
    $('ret-sub').textContent = data.customer || '';
    if ((data.returns || []).length) showExistingReturns(data);
    else if (!data.items.length) showNothingLeft(data);
    else renderItems(data);
  }

  function renderItems(data) {
    ret.confirmReturns = false;
    ret.items = data.items;
    body.innerHTML = `<div class="ret-card">${data.items.map(itemRow).join('')}</div>`;
    $('ret-foot').hidden = false;
    $('ret-total').hidden = false;
    submitBtn.textContent = 'Create Return';
    updateTotal();
  }

  function itemRow(it, i) {
    return `<div class="ret-row">
      <div>
        <div class="ret-code">${esc(it.item_code)}</div>
        <div class="ret-name">${esc(it.item_name)}</div>
        <div class="ret-meta">${fmt(it.rate)} × up to ${esc(it.returnable)} ${esc(it.uom)}</div>
      </div>
      <input type="number" inputmode="decimal" min="0" max="${esc(it.returnable)}" step="any" value="${esc(it.returnable)}"
        data-idx="${i}" aria-label="Return qty for ${esc(it.item_code)}">
      <div class="ret-amount" data-line="${i}"></div>
    </div>`;
  }

  // Returns already made against the invoice: show them and ask before making another.
  function showExistingReturns(data) {
    const n = data.returns.length;
    const canReturn = data.items.length > 0;
    const banner = canReturn
      ? `<div class="ret-warn">
          ${esc(data.invoice)} already has ${n === 1 ? 'a return' : `${n} returns`}.
          Items in ${n === 1 ? 'it' : 'them'} can't be returned again. Create another return?
        </div>`
      : `<div class="ret-info">${ret.item ? esc(ret.item) : 'Everything'} on ${esc(data.invoice)} has already been returned.</div>`;
    body.innerHTML = banner + data.returns.map(returnCard).join('');
    ret.confirmReturns = canReturn;
    $('ret-foot').hidden = !canReturn;
    $('ret-total').hidden = true;
    submitBtn.textContent = 'Continue';
    submitBtn.disabled = false;
  }

  // Safety case: nothing left and no return found (e.g. cancelled history).
  function showNothingLeft(data) {
    body.innerHTML = `<div class="ret-info">Nothing left to return ${ret.item ? `for ${esc(ret.item)} ` : ''}on ${esc(data.invoice)}.</div>`;
  }

  function returnCard(d) {
    const items = (d.items || []).map((it) => `
      <div class="ret-draft-item">
        <span><span class="ret-code">${esc(it.item_code)}</span>
          <span class="ret-name">${esc(it.item_name)}</span></span>
        <span class="ret-draft-qty">${esc(Math.abs(Number(it.qty) || 0))} ${esc(it.uom)}</span>
      </div>`).join('');
    const tag = d.docstatus === 1
      ? '<span class="ret-tag ret-tag-submitted">Submitted</span>'
      : '<span class="ret-tag">Draft</span>';
    return `<div class="ret-draft">
      <div class="ret-draft-head">
        <span><strong>${esc(d.name)}</strong> · ${fmtDate(d.posting_date)} ${tag}</span>
        <span class="ret-amount">${fmt(Math.abs(docTotal(d)))}</span>
      </div>
      ${items}
    </div>`;
  }

  function readQtys() {
    return [...body.querySelectorAll('input[data-idx]')].map((input) => {
      const it = ret.items[input.dataset.idx];
      const qty = Number(input.value) || 0;
      return { input, it, qty, bad: input.validity.badInput || qty < 0 || qty > it.returnable };
    });
  }

  function updateTotal() {
    const rows = readQtys();
    let total = 0;
    rows.forEach(({ input, it, qty, bad }) => {
      input.setCustomValidity(bad ? `Between 0 and ${it.returnable}` : '');
      const line = bad ? 0 : qty * it.rate;
      total += line;
      body.querySelector(`[data-line="${input.dataset.idx}"]`).textContent = fmt(line);
    });
    // Same share of the invoice discount as the server puts on the return.
    const discount = Math.round(total * (ret.data.discount_rate || 0) * 100) / 100;
    $('ret-discount').hidden = !discount;
    $('ret-discount').textContent = `Discount −${fmt(discount)}`;
    $('ret-total-value').textContent = fmt(total - discount);
    submitBtn.disabled = ret.busy || rows.some((r) => r.bad) || !rows.some((r) => r.qty > 0);
  }

  async function submit() {
    if (ret.busy || !ret.data) return;
    if (ret.confirmReturns) return renderItems(ret.data);
    const seq = openSeq;
    const items = {};
    readQtys().forEach(({ it, qty }) => { if (qty > 0) items[it.si_detail] = qty; });
    ret.busy = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating…';
    showError('');
    try {
      const res = await call('create_sales_return', { invoice: ret.invoice, items: JSON.stringify(items) }, true);
      // Replace this page, so Back does not reopen a form that was already used.
      location.replace(`/sales-invoice?invoice=${encodeURIComponent(res.name)}#returns`);
    } catch (e) {
      ret.busy = false;
      if (seq !== openSeq) return; // another invoice was opened meanwhile
      showError(e.message);
      $('ret-error').scrollIntoView({ block: 'center' });
      submitBtn.textContent = 'Create Return';
      updateTotal();
    }
  }

  /* ── Events ───────────────────────────────────────────── */
  $('ret-back').addEventListener('click', goBack);
  $('ret-clear').addEventListener('click', clearFilters);
  $('ret-search').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => searchInvoices(), SEARCH_DELAY);
  });
  ['ret-from', 'ret-to'].forEach((id) => $(id).addEventListener('change', () => searchInvoices()));
  list.addEventListener('click', (e) => {
    const more = e.target.closest('[data-more]');
    if (more) return searchInvoices(Number(more.dataset.more));
    const row = e.target.closest('[data-pick]');
    if (row) pickInvoice(row.dataset.pick);
  });
  body.addEventListener('input', updateTotal);
  submitBtn.addEventListener('click', submit);
  window.addEventListener('popstate', showStep);
  showStep();
})();
