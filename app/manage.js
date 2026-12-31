// The page staff use to keep listings right: what is due for a check, what is wrong, and
// the form and spreadsheet that change it. It saves listings.js for a person to put on the site.
(function () {
  'use strict';
  const { h } = App;
  const start = App.checkSettings(window.DIRECTORY_SETTINGS);
  const settings = start.settings || App.checkSettings({ sample: true }).settings;
  const first = App.checkListings(window.DIRECTORY_LISTINGS, settings);
  const app = document.getElementById('app');
  App.paint(settings);
  document.title = 'Listings - ' + App.product.name;
  let services = first.services;
  let changes = 0;
  let undo = [];
  let show = 'attention';
  let query = '';

  const stop = (service) => service.problems.some((problem) => problem.level === 'stop');
  const STATES = {
    attention: ['Need attention', (s) => stop(s) || s.age !== 'ok' || s.problems.length > 0],
    fix: ['Can\'t show until fixed', stop],
    hidden: ['Hidden: too old', (s) => !stop(s) && s.age === 'hidden'],
    old: ['Showing with a warning', (s) => !stop(s) && s.age === 'old'],
    due: ['Due for a check soon', (s) => !stop(s) && s.age === 'due'],
    all: ['All listings', () => true],
  };
  const order = (s) => (stop(s) ? 0 : { hidden: 1, old: 2, due: 3 }[s.age] || (s.problems.length ? 4 : 5));
  const day = (date) => new Intl.DateTimeFormat('en-AU', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

  // Checks everything again after a change, and keeps what the form or spreadsheet held.
  function keep(list, count) {
    undo.push([services, changes]);
    services = App.checkListings({ savedOn: App.today(), services: list }, settings).services;
    changes += count;
  }

  const raw = (service) => ({ ...App.plainListing(service), notes: service.notes });
  function change(id, next) {
    keep(services.map((service) => (service.id === id ? next : raw(service))).filter(Boolean), 1);
  }

  function state(service) {
    if (stop(service)) return ['Not showing. Fix the problem below.', true];
    if (service.off) return ['Hidden by staff.', false];
    if (service.age === 'hidden') return ['Hidden from the public. Last checked ' + day(service.checked) + '.', true];
    if (service.age === 'old') return ['Showing with a warning. Last checked ' + day(service.checked) + '.', true];
    if (service.age === 'due') return ['Due soon. Last checked ' + day(service.checked) + '.', false];
    return ['Up to date. Last checked ' + day(service.checked) + '.', false];
  }

  function entry(service) {
    const [words, bad] = state(service);
    const name = service.name || 'A listing with no name';
    return h('li', { class: 'entry' },
      h('h3', {}, name, ' ', service.sample && h('span', { class: 'made-up' }, 'Sample')),
      h('p', { class: 'state' + (bad ? ' bad' : '') }, words),
      h('p', {}, [service.phone, service.address, service.website && new URL(service.website).host].filter(Boolean).join(' · ')),
      service.problems.length > 0 && h('ul', { class: 'problems' }, service.problems.map((problem) => h('li', {}, problem.words))),
      h('div', { class: 'actions' },
        h('button', { type: 'button', id: 'ok-' + service.id, 'aria-label': 'Everything is right as of today: ' + name, onclick: () => {
          change(service.id, { ...App.plainListing(service), checked: App.today() });
          // The entry can drop off this view, so the keyboard goes to the one that takes its place.
          const place = [...document.querySelectorAll('.entry')].findIndex((item) => item.contains(document.getElementById('ok-' + service.id)));
          draw();
          const entries = document.querySelectorAll('.entry');
          const next = document.getElementById('ok-' + service.id) || (entries.length ? entries[Math.min(place, entries.length - 1)].querySelector('button') : document.getElementById('list-title'));
          next.focus();
          App.say(name + ' is marked as checked today.');
        } }, 'Checked today'),
        h('button', { type: 'button', id: 'edit-' + service.id, 'aria-label': 'Edit ' + name, onclick: () => edit(service) }, 'Edit')));
  }

  // ---------- The list ----------

  function draw() {
    const listed = services.filter(STATES[show][1]).filter((s) => !query || App.matches((s.name + ' ' + s.address).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), query)).sort((a, b) => order(a) - order(b) || (a.checked < b.checked ? -1 : a.checked > b.checked ? 1 : 0) || a.name.localeCompare(b.name));
    const samples = services.filter((s) => s.sample).length;
    App.replace(app,
      header(),
      h('main', { id: 'main', class: 'page' },
        h('h1', { tabindex: '-1' }, 'Listings'),
        first.broken ? h('p', { class: 'notice warn' }, 'The listings.js file here is missing or damaged, so this starts empty. If you have an older copy, put it back and reload.')
          : h('p', { class: 'lead' }, plural(services.length, 'listing') + '. ' + services.filter((s) => s.shown).length + (changes ? ' will show to the public once you save the listings file and put it on your website.' : ' showing to the public.') + (first.savedOn && !changes ? ' This list was saved on ' + day(first.savedOn) + '.' : '')),
        h('div', { class: 'tally' }, Object.entries(STATES).map(([key, [name, test]]) => h('button', { type: 'button', id: 'show-' + key, 'aria-pressed': String(show === key), onclick: () => {
          show = key;
          draw();
        } }, h('strong', {}, services.filter(test).length), name))),
        h('div', { class: 'actions' },
          h('button', { type: 'button', id: 'add', onclick: () => edit(null) }, 'Add a service'),
          h('button', { type: 'button', id: 'open-sheet', onclick: () => App.openFile('.xlsx,.csv', openSheet) }, 'Open a spreadsheet'),
          h('button', { type: 'button', id: 'save-sheet', onclick: saveSheet }, 'Save as a spreadsheet'),
          h('button', { type: 'button', id: 'print-sheet', onclick: () => {
            if (listed.length) window.print();
            else App.say('There is nothing in this view to print.');
          } }, 'Print a call sheet'),
          samples > 0 && h('button', { type: 'button', class: 'danger', id: 'remove-samples', onclick: () => {
            keep(services.filter((s) => !s.sample).map(raw), samples);
            show = 'all';
            draw();
            App.say(plural(samples, 'sample') + ' removed.');
          } }, 'Remove the ' + plural(samples, 'sample'))),
        h('section', { class: 'panel' }, h('h2', { id: 'list-title', tabindex: '-1' }, STATES[show][0]),
          h('div', { class: 'field' }, h('label', { for: 'find' }, 'Find by name or address'), h('input', { id: 'find', type: 'search', value: query, autocomplete: 'off', oninput: (event) => {
            query = event.target.value;
            draw();
            const box = document.getElementById('find');
            box.setSelectionRange(query.length, query.length);
          } })),
          listed.length ? h('ul', {}, listed.map(entry)) : h('p', {}, show === 'attention' && !query && services.length ? 'Nothing needs attention.' : services.length ? 'Nothing here.' : 'The list is empty. Add a service, or open a spreadsheet of them.')),
        changes > 0 && h('div', { class: 'save-bar' }, h('p', {}, plural(changes, 'change') + ' not saved yet.'), h('button', { type: 'button', id: 'undo', onclick: () => {
          [services, changes] = undo.pop();
          draw();
          (document.getElementById('undo') || document.getElementById('list-title')).focus();
          App.say('The last change is undone.');
        } }, 'Undo the last change'), h('button', { type: 'button', class: 'main', id: 'save', onclick: save }, 'Save listings file')),
        callSheet(listed)));
  }

  const header = () => h('header', { class: 'top' }, h('div', { class: 'wrap' }, h('p', { class: 'library' }, App.product.name, h('span', { class: 'what-it-is' }, App.product.what)), h('a', { href: 'setup.html' }, 'Set up'), h('a', { href: 'index.html' }, 'Public page')));

  // Printed only. One block per service, with the details to read out and room to write.
  function callSheet(listed) {
    return h('section', { class: 'call-sheet' }, h('h2', {}, 'Call sheet: ' + STATES[show][0].toLowerCase() + ', ' + day(App.today())),
      h('ol', {}, listed.map((s) => h('li', {}, h('h3', {}, s.name), h('p', {}, 'Phone: ' + ([s.phone, s.phone2].filter(Boolean).join(' or ') || 'none')),
        h('p', {}, [s.address, s.hours, s.howto, s.website].filter(Boolean).join(' | ')),
        h('p', {}, App.pick(s.description, settings.languages[0], settings.languages).text),
        h('p', {}, 'Last checked: ' + (s.checked ? day(s.checked) : 'never')),
        h('p', { class: 'write' }, '☐ All correct   ☐ Changes: ______________________________________   Checked by ________   Date ________')))));
  }

  function save() {
    App.saveFile('listings.js', 'text/javascript', App.listingsFile(services));
    changes = 0;
    undo = [];
    draw();
    App.dialog('listings.js is in your downloads', [
      h('p', {}, 'Put it on your website, in place of the listings.js that is there. The name must be exactly listings.js. If the browser called it listings (1).js, rename it.'),
      h('p', {}, 'People see the change the next time they open the page. Until then, nothing has changed for them.')],
    (close) => h('button', { type: 'button', class: 'main', id: 'close-saved', onclick: close }, 'Close'));
  }

  // ---------- The spreadsheet ----------

  function saveSheet() {
    App.saveFile('listings ' + App.today() + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', App.toSheet(services, settings));
    App.say('The spreadsheet is in your downloads.');
  }

  const TROUBLE = {
    tooBig: 'That file is too big to be a list of services.',
    oldExcel: 'That is an old Excel file. Open it in Excel and save it as an Excel Workbook (.xlsx).',
    oldBrowser: 'This browser is too old to open Excel files. Update it, or save the spreadsheet as CSV UTF-8 and open that.',
    noHeadings: 'No column headings were found. The first row needs headings such as Name, Topics and Phone. "Save as a spreadsheet" gives you a file with the right ones.',
    notSheet: 'That file couldn\'t be read as a spreadsheet. Use an Excel Workbook (.xlsx) or a CSV file.',
  };

  async function openSheet(file) {
    let read;
    try {
      read = App.toListings(await App.readSheet(file), settings, services);
    } catch (error) {
      App.dialog('That didn\'t work', h('p', {}, TROUBLE[error.message] || TROUBLE.notSheet), (close) => h('button', { type: 'button', class: 'main', id: 'close-trouble', onclick: close }, 'Close'));
      return;
    }
    const next = App.checkListings({ savedOn: App.today(), services: read.items }, settings).services;
    const { added, removed, changed, older } = App.compare(services, next);
    const names = (list) => h('ul', { class: 'problems' }, list.slice(0, 12).map((s) => h('li', {}, s.name || 'No name')), list.length > 12 && h('li', {}, 'and ' + (list.length - 12) + ' more'));
    const part = (list, words) => list.length > 0 && h('div', {}, h('p', {}, h('strong', {}, plural(list.length, 'service') + ' ' + words)), names(list));
    App.dialog('Use this spreadsheet?', [
      h('p', {}, 'It holds ' + plural(next.length, 'service') + ' and replaces the whole list.' + (next.some((s) => s.problems.length) ? ' ' + plural(next.filter((s) => s.problems.length).length, 'has', 'have') + ' something to look at.' : '')),
      older.length > 0 && h('p', { class: 'notice warn' }, plural(older.length, 'service') + ' ' + (older.length === 1 ? 'has' : 'have') + ' an older Last checked date here than in the list you have now. This may be an old copy of the spreadsheet.'),
      part(added, 'added'), part(removed, 'removed'), part(changed, 'changed'),
      !added.length && !removed.length && !changed.length && h('p', {}, 'Nothing is different from the list you have now.'),
      read.ignored.length > 0 && h('p', {}, 'These columns aren\'t used: ' + read.ignored.map((name) => App.cleanText(name, 40)).join(', ') + '.'),
    ], (close) => [
      h('button', { type: 'button', class: 'main', id: 'use-sheet', onclick: () => {
        keep(read.items, added.length + removed.length + changed.length);
        show = services.some(STATES.attention[1]) ? 'attention' : 'all';
        close();
        draw();
      } }, 'Use it'),
      h('button', { type: 'button', id: 'skip-sheet', onclick: close }, 'Cancel')]);
  }

  // ---------- The form for one service ----------

  function edit(service) {
    const draft = service ? App.plainListing(service) : { spoken: ['en'], topics: [] };
    const input = (field, id) => {
      const value = draft[field.key];
      const set = (next) => (draft[field.key] = next);
      const text = (props) => h('input', { id, value: value || '', maxlength: field.max || 200, autocomplete: 'off', 'aria-describedby': field.hint && id + '-hint', oninput: (event) => set(event.target.value), ...props });
      switch (field.type) {
        case 'topics': return h('div', { class: 'ticks' }, settings.topics.map((topic) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', id: id + '-' + topic.id, checked: draft.topics.includes(topic.id), onchange: (event) => set(event.target.checked ? [...draft.topics, topic.id] : draft.topics.filter((t) => t !== topic.id)) }), h('span', {}, App.topicName(topic, settings.languages[0], settings)))));
        case 'words': {
          const texts = typeof value === 'object' && value ? { ...value } : value ? { [settings.languages[0]]: value } : {};
          return App.languageBoxes(settings.languages, (code) => Boolean(texts[code]), (code) => [settings.languages.length > 1 && h('label', { for: id + code }, App.languages[code].name), h('textarea', { id: id + code, rows: 2, maxlength: field.max, lang: App.languages[code].tag, dir: App.languages[code].dir, 'aria-label': settings.languages.length > 1 ? null : field.label, oninput: (event) => {
            texts[code] = event.target.value;
            set({ ...texts });
          } }, texts[code] || '')]);
        }
        case 'cost': return h('select', { id, onchange: (event) => set(event.target.value) }, App.COSTS.map(([key, name]) => h('option', { value: key, selected: key === (value || '') }, name)));
        case 'date': return text({ type: 'date', max: App.today() });
        case 'spoken': return text({ value: draft.spoken ? draft.spoken.map((code) => App.spokenName(code, 'en')).join('; ') : '' });
        case 'email': return text({ inputmode: 'email' });
        case 'link': return text({ inputmode: 'url' });
        case 'phone': return text({ inputmode: 'tel' });
        case 'position': {
          const holder = h('div', { class: 'map-holder' });
          const box = text({ value: Array.isArray(value) ? value.join(', ') : value || '' });
          const place = () => App.pickOnMap(holder, settings, App.readPosition(box.value), (spot) => {
            box.value = spot.join(', ');
            set(box.value);
          });
          if (App.mapSource(settings)) {
            box.addEventListener('change', place);
            setTimeout(() => holder.isConnected && place());
          }
          return [box, App.mapSource(settings) && h('p', { class: 'help' }, 'Press the map to put the pin in the right place.'), App.mapSource(settings) && holder];
        }
        default: return field.max > 250 ? h('textarea', { id, rows: 2, maxlength: field.max, 'aria-describedby': field.hint && id + '-hint', oninput: (event) => set(event.target.value) }, value || '') : text({});
      }
    };
    const back = (id) => {
      draw();
      const button = document.getElementById(id) || document.querySelector('main h1');
      button.focus();
      button.scrollIntoView({ block: 'center' });
    };
    const done = () => {
      const [checked] = App.checkListings({ services: [draft] }, settings).services;
      const stops = checked.problems.filter((problem) => problem.level === 'stop' || /left out/.test(problem.words));
      const box = document.getElementById('form-problems');
      // A listing can be kept unfinished, but it says plainly that it won't show.
      const said = stops.map((problem) => problem.words).join('|');
      if (stops.length && box.dataset.shown !== said) {
        box.dataset.shown = said;
        App.replace(box, h('div', { class: 'notice warn' }, h('h2', { tabindex: '-1', id: 'form-problems-title' }, 'Have a look at these'), h('ul', { class: 'problems' }, stops.map((problem) => h('li', {}, problem.words))), h('p', {}, 'Fix them, or press the button again to keep it as it is.')));
        document.getElementById('form-problems-title').focus();
        return;
      }
      // A made-up listing typed over with a real one stops being a sample.
      if (service && service.sample && App.plainKey(draft.name || '') !== App.plainKey(service.name)) delete draft.id;
      const was = new Set(services.map((s) => s.id));
      if (service) change(service.id, draft);
      else keep([...services.map(raw), draft], 1);
      const now = services.find((s) => !was.has(s.id)) || (service && services.find((s) => s.id === service.id)) || services[services.length - 1];
      if (!STATES[show][1](now)) show = 'all';
      back('edit-' + now.id);
      App.say((now.name || 'The listing') + ' is ' + (service ? 'changed' : 'added') + '. Save the listings file when you are finished.');
    };
    const hiddenField = (field) => field.key === 'id' || (field.key === 'position' && settings.map === 'none');
    App.replace(app, header(), h('main', { id: 'main', class: 'page' },
      h('h1', { tabindex: '-1' }, service ? 'Edit ' + (service.name || 'listing') : 'Add a service'),
      App.LISTING.filter((field) => !hiddenField(field)).map((field, i) => {
        const id = 'e' + i;
        if (field.type === 'yes') return h('div', { class: 'field' }, h('label', { class: 'tick' }, h('input', { type: 'checkbox', id, checked: Boolean(draft[field.key]), onchange: (event) => (draft[field.key] = event.target.checked) }), h('span', {}, field.key === 'off' ? 'Hide this from the public for now' : 'They can arrange an interpreter')));
        const group = field.type === 'topics' || field.type === 'words';
        const label = field.label + (field.required || field.key === 'checked' ? ' (needed)' : '');
        return h(group ? 'fieldset' : 'div', { class: 'field' }, group ? h('legend', {}, label) : h('label', { for: id }, label), field.hint && field.type !== 'topics' && h('p', { class: 'help', id: id + '-hint' }, field.hint + '.'), input(field, id));
      }),
      h('div', { id: 'form-problems' }),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'main', id: 'done', onclick: done }, service ? 'Keep these changes' : 'Add this service'),
        h('button', { type: 'button', id: 'cancel', onclick: () => back(service ? 'edit-' + service.id : 'add') }, 'Cancel'),
        service && h('button', { type: 'button', class: 'danger', id: 'remove', onclick: () => {
          change(service.id, null);
          back('add');
          App.say(service.name + ' is removed. Save the listings file when you are finished.');
        } }, 'Remove this service'))));
    document.querySelector('main h1').focus();
    scrollTo(0, 0);
  }

  window.addEventListener('beforeunload', (event) => {
    if (changes) event.preventDefault();
  });
  draw();
})();
