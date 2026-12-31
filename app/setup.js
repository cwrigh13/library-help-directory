// The form staff use to write settings.js. It never sends anything anywhere: the button
// saves a file, and a person puts that file on the website.
(function () {
  'use strict';
  const { h } = App;
  const start = App.checkSettings(window.DIRECTORY_SETTINGS);
  const draft = start.settings || App.checkSettings({ sample: true, topics: App.TOPICS.map((id) => ({ id, safety: id === 'violence' })) }).settings;
  App.paint(draft);
  document.title = 'Set up - ' + App.product.name;
  let changed = false;
  let serial = 0;
  const touch = () => (changed = true);
  const nameOf = (value) => App.pick(value || '', draft.languages[0], draft.languages).text;

  function field(spec, holder) {
    const id = 'f' + ++serial;
    const value = holder[spec.key];
    const set = (next) => {
      holder[spec.key] = next;
      touch();
    };
    const describe = spec.help ? id + '-help' : null;
    const help = spec.help && h('p', { class: 'help', id: describe }, spec.help);
    const label = spec.label + (spec.required ? ' (needed)' : '');
    const wrap = (...input) => h('div', { class: 'field' }, h('label', { for: id }, label), help, input);
    const simple = (props) => wrap(h('input', { id, value: value === null ? '' : value, 'aria-describedby': describe, autocomplete: 'off', oninput: (event) => set(event.target.value.trim()), ...props }));

    switch (spec.type) {
      case 'words': {
        const texts = typeof value === 'object' && value ? { ...value } : value ? { [draft.languages[0]]: value } : {};
        const filled = (code) => Boolean((texts[code] || '').trim());
        return h('fieldset', { class: 'field' }, h('legend', {}, label), help, App.languageBoxes(draft.languages, filled, (code) => {
          const props = { id: id + code, lang: App.languages[code].tag, dir: App.languages[code].dir, maxlength: spec.max, 'aria-describedby': describe, oninput: (event) => {
            texts[code] = event.target.value;
            // The sample's translations name the sample library, so they go when its name does.
            if (code === draft.languages[0]) for (const other of Object.keys(texts)) {
              if (other === code || !App.fromSample(texts[other])) continue;
              delete texts[other];
              const box = document.getElementById(id + other);
              if (box) box.value = '';
            }
            set(Object.fromEntries(Object.entries(texts).filter(([, text]) => text.trim())));
          } };
          return [draft.languages.length > 1 && h('label', { for: id + code }, App.languages[code].name), spec.long ? h('textarea', { ...props, rows: 2, 'aria-label': draft.languages.length > 1 ? null : spec.label }, texts[code] || '') : h('input', { ...props, value: texts[code] || '', 'aria-label': draft.languages.length > 1 ? null : spec.label })];
        }));
      }
      case 'colour': return simple({ type: 'color', oninput: (event) => {
        set(event.target.value);
        App.paint(draft);
      } });
      case 'number': return simple({ type: 'number', min: spec.min, max: spec.max, oninput: (event) => set(event.target.value === '' ? '' : Number(event.target.value)) });
      case 'yesno': return h('div', { class: 'field' }, h('label', { class: 'tick' }, h('input', { type: 'checkbox', id, checked: value, 'aria-describedby': describe, onchange: (event) => set(event.target.checked) }), h('span', {}, spec.label)), help);
      case 'choice': return wrap(h('select', { id, 'aria-describedby': describe, onchange: (event) => {
        set(event.target.value);
        // The made-up town is in the open ocean, so its position is no use on a real map.
        if (spec.key === 'map' && event.target.value !== 'sample' && String(App.readPosition(draft.centre)) === '0,0') draft.centre = '';
        if (spec.key === 'map') draw();
      } }, spec.options.map(([key, name]) => h('option', { value: key, selected: key === value }, name))));
      case 'position': {
        const text = Array.isArray(value) ? value.join(', ') : value || '';
        const holderBox = h('div', { class: 'map-holder' });
        const usable = App.mapSource(draft);
        if (usable) setTimeout(() => holderBox.isConnected && App.pickOnMap(holderBox, { ...draft, centre: App.readPosition(text) || [0, 0], zoom: App.readPosition(text) ? draft.zoom : 2 }, App.readPosition(text), (spot) => {
          document.getElementById(id).value = spot.join(', ');
          set(spot.join(', '));
        }));
        return wrap(h('input', { id, value: text, 'aria-describedby': describe, autocomplete: 'off', oninput: (event) => set(event.target.value.trim()), onchange: draw }), usable && holderBox);
      }
      case 'languages': return h('fieldset', { class: 'field' }, h('legend', {}, label), help, h('div', { class: 'ticks' }, (spec.key === 'languages' ? Object.keys(App.languages) : draft.languages.filter((code) => !App.languages[code].checked)).map((code) =>
        h('label', { class: 'tick' }, h('input', { type: 'checkbox', id: id + code, checked: value.includes(code), onchange: (event) => {
          set(event.target.checked ? [...value, code] : value.filter((c) => c !== code));
          draw();
        } }), h('span', {}, h('span', { lang: App.languages[code].tag }, App.languages[code].name), ' ', code !== 'en' && App.languages[code].english)))),
      spec.key === 'languages' && value.length > 1 && h('div', { class: 'field' }, h('label', { for: id + '-first' }, 'Main language'), h('select', { id: id + '-first', onchange: (event) => {
        set([event.target.value, ...value.filter((c) => c !== event.target.value)]);
        draw();
      } }, value.map((code, i) => h('option', { value: code, selected: !i }, App.languages[code].name)))));
      default: return simple({ maxlength: spec.max || 500 });
    }
  }

  const openEntries = new WeakSet();
  function list(spec) {
    const items = draft[spec.key];
    const name = (item) => (spec.key === 'topics' && item.id ? App.topicName(item, draft.languages[0], draft) : nameOf(item.name)) || 'New ' + spec.one;
    const move = (from, to) => {
      items.splice(to, 0, items.splice(from, 1)[0]);
      touch();
      draw();
    };
    return h('div', { class: 'pair' }, spec.help && h('p', { class: 'help' }, spec.help),
      items.map((item, i) => h('details', { open: openEntries.has(item), ontoggle: (event) => (event.target.open ? openEntries.add(item) : openEntries.delete(item)) },
        h('summary', {}, name(item), item.safety && ' (safety panel)'),
        spec.fields.map((part) => field(part, item)),
        h('div', { class: 'actions' },
          i > 0 && h('button', { type: 'button', id: spec.key + '-up-' + i, 'aria-label': 'Move ' + name(item) + ' up', onclick: () => move(i, i - 1) }, 'Move up'),
          i < items.length - 1 && h('button', { type: 'button', id: spec.key + '-down-' + i, 'aria-label': 'Move ' + name(item) + ' down', onclick: () => move(i, i + 1) }, 'Move down'),
          h('button', { type: 'button', class: 'danger', id: spec.key + '-remove-' + i, 'aria-label': 'Remove ' + name(item), onclick: () => {
            items.splice(i, 1);
            touch();
            draw();
            document.getElementById(spec.key + '-add').focus();
          } }, 'Remove')))),
      items.length < spec.max && h('p', {}, h('button', { type: 'button', id: spec.key + '-add', onclick: () => {
        const item = Object.fromEntries(spec.fields.map((part) => [part.key, part.type === 'yesno' ? false : '']));
        items.push(item);
        openEntries.add(item);
        touch();
        draw();
        [...document.querySelectorAll('#section-' + spec.key + ' details')].pop().querySelector('input').focus();
      } }, 'Add a ' + spec.one)));
  }

  function save() {
    const result = App.checkSettings(JSON.parse(JSON.stringify(draft)));
    const box = document.getElementById('problems');
    const show = (warn, title, ...body) => {
      App.replace(box, h('div', { class: 'notice' + (warn ? ' warn' : '') }, h('h2', { tabindex: '-1', id: 'problems-title' }, title), body));
      document.getElementById('problems-title').focus();
    };
    if (result.problems.length) return show(true, 'Fix these first', h('ul', { class: 'problems' }, result.problems.map((problem) => h('li', {}, problem))));
    App.saveFile('settings.js', 'text/javascript', App.settingsFile(result.settings));
    changed = false;
    show(false, 'settings.js is in your downloads', h('p', {}, 'Put it in your copy of the folder, in place of the settings.js that is there. The name must be exactly settings.js. If the browser called it settings (1).js, rename it. Then open index.html, or reload it.'));
  }

  function draw() {
    const groups = [];
    for (const spec of App.SCHEMA) {
      if (spec.group) groups.push({ name: spec.group, specs: [] });
      else if (/^tiles/.test(spec.key) && draft.map !== 'custom') continue;
      else if (['centre', 'zoom', 'radiusKm'].includes(spec.key) && (draft.map === 'none' || draft.map === 'sample')) continue;
      else if (spec.key === 'checkedLanguages' && draft.languages.every((code) => App.languages[code].checked)) continue;
      else groups[groups.length - 1].specs.push(spec);
    }
    serial = 0;
    App.replace(document.getElementById('app'),
      h('header', { class: 'top' }, h('div', { class: 'wrap' }, h('p', { class: 'library' }, App.product.name, h('span', { class: 'what-it-is' }, App.product.what)), h('a', { href: 'listings.html' }, 'Listings'), h('a', { href: 'index.html' }, 'Public page'))),
      h('main', { id: 'main', class: 'page' },
        h('h1', { tabindex: '-1' }, 'Set up your directory'),
        h('p', { class: 'lead' }, 'Change the sample library into yours, save the settings file, and put that file in the folder. Nothing changes for the public until you do.'),
        h('p', {}, 'Nothing you type here is sent anywhere. Closing the page loses changes you haven\'t saved.'),
        !start.settings && h('p', { class: 'notice warn' }, 'The settings.js file here can\'t be read, so this form starts empty.'),
        start.settings && start.problems.length > 0 && h('div', { class: 'notice warn' }, h('p', {}, 'The settings.js here has mistakes:'), h('ul', { class: 'problems' }, start.problems.map((problem) => h('li', {}, problem)))),
        location.protocol === 'file:' && draft.map === 'osm' && h('p', { class: 'notice' }, 'OpenStreetMap won\'t show its map until this page is on a website, so the map below may say it is blocked. You can type the position instead.'),
        groups.map((group) => h('section', { class: 'panel', id: 'section-' + group.specs[0].key }, h('h2', {}, group.name), group.specs.map((spec) => (spec.type === 'list' ? list(spec) : field(spec, draft))))),
        h('div', { id: 'problems' }),
        h('p', {}, h('button', { type: 'button', class: 'main', id: 'save-settings', onclick: save }, 'Save settings file'))));
  }

  window.addEventListener('beforeunload', (event) => {
    if (changed) event.preventDefault();
  });
  draw();
})();
