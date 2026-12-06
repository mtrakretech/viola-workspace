/* Shared progressive enhancement for React, Inertia, Blade and embedded tools.
 * Native inputs remain in place: names, validation and framework ownership stay intact. */
(() => {
  'use strict';
  if (window.ViolaDatePicker) return;
  const assetRoot = new URL('.', document.currentScript?.src || location.href);
  const selector = 'input:is([type="date"],[type="month"],[type="datetime-local"]):not([data-native-picker])';
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${String(d.getFullYear()).padStart(4, '0')}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const date = value => {
    const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(value || '');
    const d = new Date(0);
    if (!match) return null;
    d.setHours(12, 0, 0, 0);
    d.setFullYear(+match[1], +match[2] - 1, +(match[3] || 1));
    return d;
  };
  const today = () => {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const part = name => parts.find(p => p.type === name).value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  };
  const shiftMonth = (d, amount) => {
    const result = new Date(d), day = result.getDate();
    result.setDate(1); result.setMonth(result.getMonth() + amount);
    const end = new Date(result); end.setMonth(end.getMonth() + 1, 0);
    result.setDate(Math.min(day, end.getDate()));
    return result;
  };

  function install(doc) {
    const win = doc.defaultView;
    if (!win || doc.__violaDatePickerInstalled || !doc.head) return;
    doc.__violaDatePickerInstalled = true;
    const style = doc.createElement('link');
    style.rel = 'stylesheet'; style.href = new URL('workspace-date-picker.css?v=1', assetRoot).href;
    doc.head.append(style);
    let state = null, scheduled = false;
    const locale = doc.documentElement.lang || 'en';
    const format = (d, options) => new Intl.DateTimeFormat(locale, options).format(d);
    const months = Array.from({ length: 12 }, (_, m) => format(new Date(2024, m, 1), { month: 'short' }));
    const element = (tag, cls, text) => {
      const el = doc.createElement(tag); if (cls) el.className = cls;
      if (text !== undefined) el.textContent = text;
      return el;
    };
    function close(restore = false) {
      if (!state) return;
      const { input, panel } = state;
      state = null;
      input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-controls');
      panel.remove();
      if (restore && input.isConnected) input.focus({ preventScroll: true });
    }
    const allowed = (input, value) => {
      const probe = input.cloneNode(false); probe.disabled = false; probe.value = value;
      return probe.value === value && !probe.validity.rangeUnderflow && !probe.validity.rangeOverflow && !probe.validity.stepMismatch;
    };
    function commit(value) {
      if (!state || (value && !allowed(state.input, value))) return false;
      const input = state.input;
      close(true);
      // Bypass React's value tracker so controlled onChange fires exactly once.
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new win.Event('input', { bubbles: true }));
      input.dispatchEvent(new win.Event('change', { bubbles: true }));
      return true;
    }
    function position() {
      if (!state) return;
      if (!state.input.isConnected || state.input.disabled || state.input.readOnly) return close();
      const { input, panel } = state, rect = input.getBoundingClientRect();
      const viewport = win.visualViewport;
      const width = viewport?.width || win.innerWidth, height = viewport?.height || win.innerHeight;
      const x = viewport?.offsetLeft || 0, y = viewport?.offsetTop || 0;
      let safeTop = y + 12, safeBottom = y + height - 12;
      // Embedded tools sit behind the shell's floating header and navigation.
      // Keep the entire picker in the usable part of that viewport on small screens.
      try {
        const frame = win.frameElement, shell = frame ? frame.ownerDocument : doc;
        const offset = frame?.getBoundingClientRect().top || 0;
        const header = shell.querySelector('[data-appearance-shell="header"]');
        const navigation = shell.querySelector('nav[data-appearance-shell="navigation"]');
        const h = header?.getBoundingClientRect(), n = navigation?.getBoundingClientRect();
        if (h?.height && h.bottom - offset < height * .4) safeTop = Math.max(safeTop, h.bottom - offset + 10);
        if (n?.height && n.top - offset > height * .5) safeBottom = Math.min(safeBottom, n.top - offset - 10);
      } catch { /* A cross-origin embedding page owns its own chrome. */ }
      panel.style.maxHeight = `${Math.max(120, safeBottom - safeTop)}px`;
      const bounds = panel.getBoundingClientRect();
      const left = Math.max(x + 12, Math.min(rect.left, x + width - bounds.width - 12));
      const below = rect.bottom + 8;
      const top = below + bounds.height <= safeBottom ? Math.max(safeTop, below) : Math.max(safeTop, rect.top - bounds.height - 8);
      panel.style.left = `${left}px`; panel.style.top = `${top}px`;
    }
    const dayEnabled = (input, d) => {
      const key = iso(d);
      if (d.getFullYear() < 1 || d.getFullYear() > 9999) return false;
      if (input.type === 'date') return allowed(input, key);
      return (!input.min || key >= input.min.slice(0, 10)) && (!input.max || key <= input.max.slice(0, 10));
    };
    function button(text, label, action, cls = '') {
      const b = element('button', `vdp-button ${cls}`, text);
      b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = action;
      return b;
    }
    function render(focusKey) {
      if (!state) return;
      const { input, panel, cursor, view } = state;
      panel.replaceChildren();
      const heading = element('div', 'vdp-heading');
      heading.append(element('span', 'vdp-eyebrow', input.type === 'month' ? 'Choose month' : 'Choose date'));
      heading.append(button('\u00d7', 'Close date picker', () => close(true), 'vdp-close'));
      panel.append(heading);
      const nav = element('div', 'vdp-navigation');
      const navigate = amount => {
        state.cursor = shiftMonth(cursor, amount * (view === 'days' ? 1 : view === 'months' ? 12 : 144)); render();
      };
      nav.append(button('\u2039', 'Previous ' + (view === 'days' ? 'month' : view === 'months' ? 'year' : 'years'), () => navigate(-1), 'vdp-arrow'));
      const title = element('div', 'vdp-titles');
      if (view === 'days') title.append(button(format(cursor, { month: 'long' }), 'Choose month', () => { state.view = 'months'; render(); }, 'vdp-title'));
      const startYear = Math.floor(cursor.getFullYear() / 12) * 12;
      title.append(button(view === 'years' ? `${Math.max(1, startYear)} \u2013 ${Math.min(9999, startYear + 11)}` : String(cursor.getFullYear()), 'Choose year', () => { state.view = 'years'; render(); }, 'vdp-title'));
      nav.append(title, button('\u203a', 'Next ' + (view === 'days' ? 'month' : view === 'months' ? 'year' : 'years'), () => navigate(1), 'vdp-arrow'));
      panel.append(nav);
      const grid = element('div', `vdp-grid vdp-${view}`);
      grid.setAttribute('role', 'grid'); grid.setAttribute('aria-label', view === 'days' ? format(cursor, { month: 'long', year: 'numeric' }) : view === 'months' ? 'Months' : 'Years');
      if (view === 'days') {
        const weekdays = element('div', 'vdp-weekdays'); weekdays.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 7; i++) weekdays.append(element('span', '', format(new Date(2024, 0, 1 + i), { weekday: 'short' }).slice(0, 2)));
        panel.append(weekdays);
        const first = new Date(cursor); first.setDate(1); first.setDate(1 - (first.getDay() + 6) % 7);
        for (let i = 0; i < 42; i++) {
          const d = new Date(first); d.setDate(first.getDate() + i);
          const key = iso(d), selected = input.value.slice(0, 10) === key;
          const b = button(String(d.getDate()), format(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), () => {
            if (input.type === 'datetime-local') { state.cursor = d; state.draftDate = key; render(key); }
            else commit(key);
          }, 'vdp-cell' + (d.getMonth() !== cursor.getMonth() ? ' vdp-outside' : ''));
          b.dataset.date = key; b.setAttribute('role', 'gridcell'); b.setAttribute('aria-selected', String(input.type === 'datetime-local' ? state.draftDate === key : selected));
          if (key === today()) b.setAttribute('aria-current', 'date');
          b.disabled = !dayEnabled(input, d); b.tabIndex = -1;
          grid.append(b);
        }
      } else {
        const values = view === 'months' ? months : Array.from({ length: 12 }, (_, i) => startYear + i);
        values.forEach((value, i) => {
          const d = new Date(cursor); d.setDate(1);
          if (view === 'months') d.setMonth(i); else d.setFullYear(+value);
          const key = iso(d).slice(0, 7);
          const b = button(String(value), String(value), () => {
            state.cursor = d;
            if (view === 'months' && input.type === 'month') commit(key);
            else { state.view = view === 'years' ? 'months' : 'days'; render(); }
          }, 'vdp-cell');
          b.setAttribute('role', 'gridcell');
          b.setAttribute('aria-selected', String(view === 'months' ? input.value.slice(0, 7) === key : date(input.value)?.getFullYear() === +value));
          b.disabled = d.getFullYear() < 1 || d.getFullYear() > 9999 || (view === 'months' && input.type === 'month' && !allowed(input, key));
          b.tabIndex = -1; grid.append(b);
        });
      }
      const cells = [...grid.children], columns = view === 'days' ? 7 : 3;
      grid.replaceChildren();
      for (let i = 0; i < cells.length; i += columns) {
        const row = element('div', 'vdp-row'); row.setAttribute('role', 'row');
        row.append(...cells.slice(i, i + columns)); grid.append(row);
      }
      panel.append(grid);
      const enabled = [...grid.querySelectorAll('button:not(:disabled)')];
      const focused = (focusKey && enabled.find(b => b.dataset.date === focusKey)) || enabled.find(b => b.getAttribute('aria-selected') === 'true') || enabled.find(b => b.dataset.date === iso(cursor)) || enabled[0];
      if (focused) focused.tabIndex = 0;
      if (input.type === 'datetime-local' && view === 'days') {
        const time = element('div', 'vdp-time');
        const label = element('span', '', 'Time'); label.id = 'vdp-time-label';
        time.append(label);
        for (const [name, count, index] of [['Hour', 24, 0], ['Minute', 60, 1]]) {
          const select = element('select', 'vdp-time-select'); select.setAttribute('aria-label', name);
          for (let n = 0; n < count; n++) { const option = element('option', '', pad(n)); option.value = pad(n); select.append(option); }
          select.value = state.time.split(':')[index];
          select.onchange = () => { const parts = state.time.split(':'); parts[index] = select.value; state.time = parts.join(':'); updateApply(); };
          time.append(select);
        }
        panel.append(time);
      }
      const footer = element('div', 'vdp-footer');
      footer.append(button('Today', 'Choose today', () => {
        if (input.type === 'datetime-local') { state.cursor = date(today()); state.draftDate = today(); render(); }
        else commit(input.type === 'month' ? today().slice(0, 7) : today());
      }, 'vdp-today'));
      footer.firstChild.disabled = input.type === 'datetime-local' ? !dayEnabled(input, date(today())) : !allowed(input, input.type === 'month' ? today().slice(0, 7) : today());
      if (!input.required) footer.append(button('Clear', 'Clear date', () => commit(''), 'vdp-clear'));
      if (input.type === 'datetime-local') {
        footer.append(button('Apply', 'Apply date and time', () => commit(state.draftDate + 'T' + state.time), 'vdp-apply'));
      }
      panel.append(footer);
      updateApply(); position();
      (focused || panel.querySelector('button')).focus({ preventScroll: true });
    }
    function updateApply() {
      const apply = state?.panel.querySelector('.vdp-apply');
      if (apply) apply.disabled = !allowed(state.input, state.draftDate + 'T' + state.time);
    }
    function open(input) {
      if (input.disabled || input.readOnly) return;
      if (state?.input === input) return;
      close();
      let cursor = date(input.value) || date(today());
      if (input.min && iso(cursor) < input.min.slice(0, 10)) cursor = date(input.min);
      if (input.max && iso(cursor) > input.max.slice(0, 10)) cursor = date(input.max);
      const panel = element('div', 'viola-date-picker');
      panel.id = 'viola-date-picker'; panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'Date picker'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('popover', 'manual');
      const owner = input.closest('dialog[open]') || doc.body;
      owner.append(panel);
      if (panel.showPopover) panel.showPopover();
      state = { input, panel, cursor, draftDate: iso(cursor), time: input.value.split('T')[1]?.slice(0, 5) || '09:00', view: input.type === 'month' ? 'months' : 'days' };
      input.setAttribute('aria-expanded', 'true'); input.setAttribute('aria-controls', panel.id);
      render();
    }
    doc.addEventListener('pointerdown', event => {
      const target = event.target;
      if (target.matches?.(selector) && !target.disabled && !target.readOnly) { event.preventDefault(); open(target); }
      else if (state && !state.panel.contains(target)) close();
    }, true);
    doc.addEventListener('click', event => {
      if (event.target.matches?.(selector) && !event.target.disabled && !event.target.readOnly) { event.preventDefault(); open(event.target); }
    }, true);
    doc.addEventListener('keydown', event => {
      if (!state) {
        if (event.target.matches?.(selector) && (event.key === 'Enter' || event.key === ' ' || (event.altKey && event.key === 'ArrowDown'))) { event.preventDefault(); event.stopPropagation(); open(event.target); }
        return;
      }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return; }
      if (!state.panel.contains(event.target)) return;
      if (event.key === 'Tab') {
        const buttons = [...state.panel.querySelectorAll('button:not(:disabled),select')].filter(el => el.tabIndex >= 0);
        const first = buttons[0], last = buttons.at(-1);
        if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus(); }
      }
      if (!event.target.matches('.vdp-cell')) return;
      const key = event.key, current = event.target;
      if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(key)) return;
      event.preventDefault(); event.stopPropagation();
      if (state.view === 'days') {
        let d = date(current.dataset.date);
        if (key.startsWith('Page')) d = shiftMonth(d, (key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1));
        else {
          const day = (d.getDay() + 6) % 7;
          d.setDate(d.getDate() + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -day, End: 6 - day }[key] || 0));
        }
        if (dayEnabled(state.input, d)) { state.cursor = d; render(iso(d)); }
      } else {
        const cells = [...current.closest('.vdp-grid').querySelectorAll('.vdp-cell')], i = cells.indexOf(current);
        const next = key === 'Home' ? 0 : key === 'End' ? 11 : i + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[key] || 0);
        if (cells[next] && !cells[next].disabled) { current.tabIndex = -1; cells[next].tabIndex = 0; cells[next].focus(); }
      }
    }, true);
    doc.addEventListener('focusin', event => { if (state && event.target !== state.input && !state.panel.contains(event.target)) close(); });
    doc.addEventListener('scroll', position, true);
    win.addEventListener('resize', position);
    win.addEventListener('pagehide', () => close());
    win.visualViewport?.addEventListener('resize', position);
    win.visualViewport?.addEventListener('scroll', position);
    function enhance() {
      scheduled = false;
      doc.querySelectorAll('[data-vdp-enhanced]').forEach(input => {
        if (input.matches(selector)) return;
        delete input.dataset.vdpEnhanced;
        for (const name of ['aria-haspopup', 'aria-expanded', 'aria-controls', 'aria-keyshortcuts']) input.removeAttribute(name);
        if (state?.input === input) close();
      });
      doc.querySelectorAll(selector).forEach(input => {
        if (input.dataset.vdpEnhanced) return;
        input.dataset.vdpEnhanced = 'true'; input.setAttribute('aria-haspopup', 'dialog'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-keyshortcuts', 'Alt+ArrowDown');
      });
      doc.querySelectorAll('iframe').forEach(frame => {
        if (!frame.dataset.vdpFrame) {
          frame.dataset.vdpFrame = 'true';
          frame.addEventListener('load', () => { try { install(frame.contentDocument); } catch { /* External embeds retain their own controls. */ } });
        }
        try { if (frame.contentDocument?.head) install(frame.contentDocument); } catch { /* Cross-origin frame. */ }
      });
      if (state && (!state.input.isConnected || state.input.disabled || state.input.readOnly)) close();
    }
    const observer = new win.MutationObserver(records => {
      if (state && records.some(r => r.target === state.input && ['min','max','step','value'].includes(r.attributeName))) render();
      if (!scheduled) { scheduled = true; win.queueMicrotask(enhance); }
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['type', 'disabled', 'readonly', 'min', 'max', 'step', 'value'] });
    enhance();
  }
  window.ViolaDatePicker = { install, version: 1 };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => install(document), { once: true });
  else install(document);
})();
