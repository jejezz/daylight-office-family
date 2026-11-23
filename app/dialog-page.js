'use strict';
// Page script of the themed dialog (dialog.html). Options come from the main process (dialog-window.js):
// {title, message, detail, notes, notesTitle, buttons:[{label, kind}], defaultId, cancelId, dark, lang}; the answer is the index of the chosen button.
(async () => {
  const o = await window.dlg.ready();
  if (!o) return;
  const $ = (id) => document.getElementById(id);
  document.documentElement.setAttribute('data-bs-theme', o.dark ? 'dark' : 'light');
  if (o.lang) document.documentElement.lang = o.lang;
  // interface font of the settings (CSS font-family value built by the shell) + the @font-face of the bundled Seoul Namsan
  if (o.fontCss) { const st = document.createElement('style'); st.textContent = o.fontCss; document.head.appendChild(st); }
  if (o.uiFont) document.documentElement.style.setProperty('--tblr-font-sans-serif', o.uiFont);
  $('dlg-title').textContent = o.title || '';
  $('dlg-message').textContent = o.message || '';
  $('dlg-detail').textContent = o.detail || '';
  if (!o.detail) $('dlg-detail').remove();
  // optional scrolling box (o.notes: plain text, o.notesTitle: its heading)
  if (o.notes) { $('dlg-notes').textContent = o.notes; $('dlg-notes-title').textContent = o.notesTitle || ''; } else { $('dlg-notes').remove(); }
  if (!o.notes || !o.notesTitle) $('dlg-notes-title').remove();
  const CLASS = { primary: 'btn btn-primary', danger: 'btn btn-outline-danger', secondary: 'btn btn-outline-secondary', link: 'btn btn-link link-secondary' };
  const foot = $('dlg-footer');
  const btns = (o.buttons || []).map((b, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = CLASS[b.kind] || CLASS.secondary;
    el.textContent = b.label;
    el.addEventListener('click', () => window.dlg.choose(i));
    return el;
  });
  // a "link" button is the quiet one on the left; the others stay on the right in the given order
  btns.forEach((el, i) => { if (o.buttons[i].kind === 'link') el.classList.add('me-auto'); foot.appendChild(el); });
  $('dlg-x').addEventListener('click', () => window.dlg.choose(o.cancelId));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); window.dlg.choose(o.cancelId); } });
  const def = btns[o.defaultId] || btns[0];
  if (def) def.focus();
  // tell the main process how tall the card is (the card fills the window), then it shows the window
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const h = document.querySelector('.modal-content').getBoundingClientRect().height;
    window.dlg.size(Math.ceil(h));
  }));
})();
