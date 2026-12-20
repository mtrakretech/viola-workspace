/* Native browser/device date controls, shared with same-origin embedded tools.
 * Do not intercept input events: React, validation and OS accessibility remain native. */
(() => {
  'use strict';
  if (window.ViolaDatePicker) return;
  const assetRoot = new URL('.', document.currentScript?.src || location.href);
  function install(doc) {
    const win = doc?.defaultView;
    if (!win || !doc.head || doc.__violaDatePickerInstalled) return;
    doc.__violaDatePickerInstalled = true;
    const style = doc.createElement('link');
    style.rel = 'stylesheet';
    style.href = new URL('workspace-date-picker.css?v=native-3', assetRoot).href;
    doc.head.append(style);
    const frames = new WeakSet();
    function connect() {
      doc.querySelectorAll('iframe').forEach(frame => {
        const attach = () => {
          try { install(frame.contentDocument); } catch { /* Cross-origin tools own their controls. */ }
        };
        if (!frames.has(frame)) {
          frames.add(frame);
          frame.addEventListener('load', attach);
        }
        attach();
      });
    }
    new win.MutationObserver(connect).observe(doc.documentElement, { childList: true, subtree: true });
    connect();
  }
  window.ViolaDatePicker = { install, version: 2, native: true };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => install(document), { once: true });
  else install(document);
})();
