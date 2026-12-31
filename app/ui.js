// Shared page-building helpers. Text always goes in as text, never as HTML, so nothing in a
// spreadsheet or a settings file can become part of the page's code.
(function (root) {
  'use strict';
  const App = (root.App = root.App || {});
  const SVG = 'http://www.w3.org/2000/svg';
  const ALLOWED = /^(?:id|class|type|name|for|role|lang|dir|tabindex|value|max|min|step|maxlength|rows|placeholder|autocomplete|inputmode|enterkeyhint|accept|src|alt|open|selected|target|rel|download|spellcheck|scope|aria-[a-z]+|data-[a-z-]+)$/;

  function add(parent, children) {
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false || child === '') continue;
      parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return parent;
  }

  // Within this site, an ordinary web link, a phone number or an email address. Anything
  // else, such as javascript:, is dropped.
  function safeAddress(value) {
    if (/^(?:#[\w-]*|[a-z]+\.html)$/.test(value)) return value;
    if (/^tel:\+?\d{2,15}$/.test(value)) return value;
    if (value.startsWith('mailto:')) return App.cleanEmail(value.slice(7)) ? value : '';
    return App.cleanLink(value);
  }

  // h('button', { class: 'main', onclick: save }, 'Save')
  function h(tag, props, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (/^on[a-z]+$/.test(key) && typeof value === 'function') element.addEventListener(key.slice(2), value);
      else if (key === 'href') {
        const link = safeAddress(value);
        if (link) element.setAttribute('href', link);
      } else if (key === 'checked' || key === 'disabled' || key === 'required' || key === 'hidden') element[key] = true;
      else if (ALLOWED.test(key)) element.setAttribute(key, value === true ? '' : value);
      else throw new Error('Not an allowed attribute: ' + key);
    }
    return add(element, children);
  }

  const outsideLink = (props, ...children) => h('a', { target: '_blank', rel: 'noopener noreferrer', ...props }, ...children);

  // Swap what's on the page without losing the keyboard's place.
  function replace(target, ...children) {
    const active = document.activeElement;
    const focused = active && target.contains(active) ? active.id : '';
    target.replaceChildren();
    add(target, children);
    if (focused) {
      const again = document.getElementById(focused);
      if (again) again.focus({ preventScroll: true });
    }
  }

  // A short message at the bottom of the screen, also read out by screen readers.
  function say(message) {
    const region = document.getElementById('status');
    region.textContent = '';
    setTimeout(() => {
      region.textContent = message;
      clearTimeout(say.timer);
      say.timer = setTimeout(() => (region.textContent = ''), 6000);
    }, 50);
  }

  // Which button was last used, so the keyboard can go back to it. Safari doesn't focus a
  // button when it is clicked, so document.activeElement isn't enough.
  let pressed = '';
  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element && event.target.closest('button');
    if (button && !button.closest('dialog')) pressed = button.id;
  }, true);

  // The browser's own dialog keeps the keyboard inside it and closes on Escape.
  function dialog(title, body, actions) {
    const opener = pressed;
    const box = h('dialog', {
      'aria-labelledby': 'dialog-title',
      onclose: () => {
        box.remove();
        const back = opener && document.getElementById(opener);
        if (back) back.focus();
      },
    }, h('h2', { id: 'dialog-title', tabindex: '-1' }, title), body, h('div', { class: 'actions no-print' }, actions(() => box.close())));
    document.body.append(box);
    box.showModal();
    document.getElementById('dialog-title').focus();
    return box;
  }

  function saveFile(name, type, content) {
    const address = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a');
    link.setAttribute('href', address);
    link.setAttribute('download', name);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(address), 10000);
  }

  function openFile(accept, onfile) {
    const input = h('input', { type: 'file', accept, class: 'hidden', 'aria-hidden': 'true', tabindex: '-1' });
    input.addEventListener('cancel', () => input.remove());
    input.addEventListener('change', () => {
      const file = input.files[0];
      input.remove();
      if (file) onfile(file);
    });
    document.body.append(input);
    input.click();
  }

  function qrPicture(text, label) {
    const grid = App.qr(text);
    const size = grid.length + 8;
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
    svg.setAttribute('class', 'qr');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    const path = document.createElementNS(SVG, 'path');
    let d = '';
    grid.forEach((row, y) => row.forEach((dark, x) => dark && (d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z')));
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  }

  function paint(settings) {
    const colours = App.palette(settings.colour, settings.highlight);
    const style = document.documentElement.style;
    style.setProperty('--main', colours.main);
    style.setProperty('--deep', colours.deep);
    style.setProperty('--tint', colours.tint);
    style.setProperty('--line', colours.line);
    style.setProperty('--highlight', colours.highlight);
    style.setProperty('--on-highlight', colours.onHighlight);
  }

  // One box for the library's main language, and the rest folded away so that a form with
  // seven languages doesn't look like seven forms. make(code) builds one box.
  function languageBoxes(codes, filled, make) {
    const [first, ...rest] = codes;
    const box = (code) => h('div', {}, make(code));
    if (!rest.length) return box(first);
    const n = rest.filter(filled).length;
    return h('div', { class: 'pair' }, box(first), h('details', {}, h('summary', {}, 'In your other languages (' + n + ' of ' + rest.length + ' filled in)'),
      h('p', { class: 'help' }, 'A language left empty shows the ' + App.languages[first].name + ' words instead.'), rest.map(box)));
  }

  Object.assign(App, { languageBoxes, h, outsideLink, safeAddress, replace, say, dialog, saveFile, openFile, qrPicture, paint });
})(globalThis);

// "Skip to content" moves the keyboard without changing the address.
document.getElementById('skip').addEventListener('click', (event) => {
  event.preventDefault();
  const heading = document.querySelector('main h1');
  if (heading) heading.focus();
});
