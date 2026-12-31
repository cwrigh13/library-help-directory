// The page customers use: search, topics, the list and the map.
(function () {
  'use strict';
  const { h, outsideLink } = App;
  const app = document.getElementById('app');
  const start = App.checkSettings(window.DIRECTORY_SETTINGS);
  const settings = start.settings || App.checkSettings({ sample: true }).settings;
  const list = App.checkListings(window.DIRECTORY_LISTINGS, settings);
  const services = list.services.filter((service) => service.shown).sort((a, b) => a.name.localeCompare(b.name));
  const safety = new Set(settings.topics.filter((topic) => topic.safety).map((topic) => topic.id));
  const wide = matchMedia('(min-width: 48rem)');
  const online = /^https?:$/.test(location.protocol);
  // Library computers use the address with ?shared on the end, and start again when left alone.
  const shared = new URLSearchParams(location.search).has('shared');
  const SHARED_MINUTES = 3;
  const search = new Map();
  let language = firstLanguage();
  let state;
  let map = null;
  let typing = 0;
  App.paint(settings);
  reset();

  // ---------- Words ----------

  function firstLanguage() {
    if (!shared) {
      for (const wanted of navigator.languages || [navigator.language || 'en']) {
        const tag = wanted.toLowerCase();
        const code = /^(?:yue|zh-(?:hant|tw|hk|mo))/.test(tag) ? 'zh-Hant' : tag.startsWith('zh') ? 'zh-Hans' : settings.languages.find((c) => c.toLowerCase() === tag) || tag.split('-')[0];
        if (settings.languages.includes(code)) return code;
      }
    }
    return settings.languages[0];
  }
  const words = () => App.languages[language];
  function fill(text, blanks) {
    return text.replace(/\{([a-z]+)\}/g, (all, key) => (blanks && key in blanks ? blanks[key] : all));
  }
  const t = (key, blanks) => fill(words().text[key] || App.languages.en.text[key], blanks);
  function count(key, n) {
    const form = words().text[key + '_' + new Intl.PluralRules(words().tag).select(n)] || words().text[key + '_other'];
    return fill(form, { n: n.toLocaleString(words().tag) });
  }
  // The library's own words, marked with the language they are really in.
  function own(value, tag, props) {
    const found = App.pick(value, language, settings.languages);
    const said = App.languages[found.lang];
    return found.text ? h(tag, { ...props, lang: found.lang === language ? null : said.tag, dir: found.lang === language ? null : said.dir }, found.text) : null;
  }
  const local = (text, tag, props) => own(text, tag || 'span', props);
  const topicName = (topic) => App.topicName(topic, language, settings);
  function day(date) {
    const mine = (navigator.languages || []).find((tag) => tag.split('-')[0] === words().tag.split('-')[0]);
    return new Intl.DateTimeFormat(mine || words().tag, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
  }
  // "Call {number}" with the number as a link that dials it.
  function sentence(key, blank, filler) {
    const [before, after] = t(key).split('{' + blank + '}');
    return [before, filler, after];
  }
  function phoneLink(text, props) {
    const number = App.dial(text);
    return number ? h('a', { href: 'tel:' + number, dir: 'ltr', class: 'phone', ...props }, text) : h('span', { dir: 'ltr' }, text);
  }

  // ---------- What to show ----------

  function reset() {
    state = { query: '', topic: '', spoken: '', one: '', topicsOpen: true, mapOpen: wide.matches };
  }

  function found() {
    if (state.one) return services.filter((service) => service.id === state.one);
    return services.filter((service) => {
      if (state.topic && !service.topics.includes(state.topic)) return false;
      if (state.spoken && !service.spoken.includes(state.spoken)) return false;
      if (!state.query) return true;
      const key = language + ' ' + service.id;
      if (!search.has(key)) search.set(key, App.searchText(service, settings, language));
      return App.matches(search.get(key), state.query);
    });
  }

  // ---------- Leaving in a hurry ----------

  function leave() {
    // Blank the page at once, in case the other one is slow to load. replace() means the
    // Back button doesn't return here.
    document.title = ' ';
    document.documentElement.classList.add('gone');
    location.replace(settings.leaveLink);
  }
  const leaveButton = (id) => h('button', { type: 'button', class: 'leave', id, onclick: leave }, t('leave'));

  // ---------- One listing ----------

  // Joins a list the way the reader's language does: "، " in Arabic, "、" in Chinese.
  const listed = (items) => items.join({ ar: '، ', 'zh-Hans': '、', 'zh-Hant': '、' }[language] || ', ');

  // "button" is the number already on the card's call button, so on screen it isn't said twice.
  function facts(service, button) {
    const row = (key, ...value) => h('div', {}, h('dt', {}, t(key)), h('dd', {}, value));
    const phone = (key) => service[key] && h('div', { class: service[key] === button ? 'only-print' : null }, h('dt', {}, t(key)), h('dd', {}, phoneLink(service[key])));
    const tags = [{ free: t('free'), low: t('low'), fee: t('fee') }[service.cost], service.interpreter && t('interpreterYes')].filter(Boolean);
    return [tags.length > 0 && h('p', { class: 'tags' }, tags.map((tag) => h('span', {}, tag))), h('dl', {},
      phone('phone'),
      phone('phone2'),
      service.address && row('address', local(service.address)),
      service.hours && row('hours', local(service.hours)),
      service.howto && row('howto', local(service.howto)),
      service.who && row('who', local(service.who)),
      service.spoken.length > 0 && row('spoken', listed(service.spoken.map((code) => App.spokenName(code, language)))),
      service.email && row('email', h('a', { href: 'mailto:' + service.email, dir: 'ltr' }, service.email)),
      service.website && row('website', outsideLink({ href: service.website, dir: 'ltr' }, new URL(service.website).host.replace(/^www\./, ''))))];
  }

  function checkedLine(service) {
    const old = service.age === 'old';
    return h('p', { class: old ? 'old' : 'checked' }, t(old ? 'old' : 'checkedOn', { date: day(service.checked) }));
  }

  const directions = (service) => (settings.directions && service.address && !service.sample ? settings.directions.replace('{address}', encodeURIComponent(service.address)) : '');

  function card(service, number) {
    const call = [service.phone, service.phone2].find((phone) => App.dial(phone));
    const hidden = () => h('span', { class: 'hidden-text' }, ': ' + service.name);
    return h('li', { class: 'service', id: 'service-' + service.id },
      h('h3', {}, number && h('span', { class: 'number' }, number), local(service.name), service.sample && h('span', { class: 'made-up' }, t('sampleTag'))),
      own(service.description, 'p', { class: 'what' }),
      facts(service, call),
      h('div', { class: 'actions no-print' },
        call && h('a', { class: 'button main', href: 'tel:' + App.dial(call), 'aria-label': t('phone') + ': ' + call + ', ' + service.name, dir: 'ltr' }, call),
        directions(service) && outsideLink({ class: 'button', href: directions(service) }, t('directions'), hidden()),
        number && h('button', { type: 'button', id: 'map-' + service.id, onclick: () => showOnMap(service) }, t('onMap'), hidden()),
        h('button', { type: 'button', id: 'take-' + service.id, onclick: () => take(service) }, t('take'), hidden())),
      checkedLine(service));
  }

  function take(service) {
    const address = location.href.split(/[?#]/)[0] + '#' + service.id;
    let code = null;
    if (online && address.length < 400) code = [App.qrPicture(address, t('takeHelp')), h('p', { class: 'small no-print' }, t('takeHelp'))];
    App.dialog(service.name, [service.sample && h('p', { class: 'sample' }, t('sample')), own(service.description, 'p'), facts(service), checkedLine(service), code, h('p', { class: 'only-print' }, own(settings.libraryName, 'strong'), ' ', own(settings.help, 'span'))],
      (close) => [h('button', { type: 'button', class: 'main', id: 'print-one', onclick: () => window.print() }, t('print')), h('button', { type: 'button', id: 'close-one', onclick: close }, t('close'))]);
  }

  // ---------- The map ----------

  function showOnMap(service) {
    if (!state.mapOpen) toggleMap();
    document.getElementById('map-holder').scrollIntoView({ block: 'nearest' });
    map.focus(service.id);
  }

  function toggleMap() {
    state.mapOpen = !state.mapOpen;
    update();
  }

  function drawMap(items) {
    const holder = document.getElementById('map-holder');
    holder.hidden = !state.mapOpen;
    if (!state.mapOpen) return;
    if (!map) map = App.makeMap(holder, settings, { label: t('map'), zoomIn: t('zoomIn'), zoomOut: t('zoomOut') });
    map.show(items);
  }

  // ---------- The page ----------

  function pickTopic(id) {
    state.topic = id;
    state.one = '';
    state.topicsOpen = false;
    update();
    if (!wide.matches) document.getElementById('results').scrollIntoView();
  }

  function urgent() {
    const emergency = settings.emergencyNumber ? sentence('emergency', 'number', phoneLink(settings.emergencyNumber)) : t('emergencyNone');
    return h('section', { class: 'urgent', 'aria-label': t('urgent') }, h('div', { class: 'wrap' },
      h('p', { class: 'danger-line' }, emergency),
      settings.interpreterNumber && h('p', {}, sentence('interpreter', 'number', phoneLink(settings.interpreterNumber))),
      settings.helplines.length > 0 && h('ul', {}, settings.helplines.map((line) => h('li', {}, own(line.name, 'strong'), ' ', phoneLink(line.number), ' ', own(line.note, 'span'))))));
  }

  const elsewhere = () => settings.elsewhereName && settings.elsewhereLink && h('p', { class: 'elsewhere' }, sentence('elsewhere', 'name', outsideLink({ href: settings.elsewhereLink }, settings.elsewhereName)));

  function foot() {
    const source = settings.map !== 'none' && App.mapSource(settings);
    const checked = words().checked || settings.checkedLanguages.includes(language);
    return h('footer', {}, h('div', { class: 'wrap' },
      elsewhere(),
      own(settings.help, 'span') && h('p', {}, h('strong', {}, t('wrong')), ' ', own(settings.help, 'span')),
      h('p', {}, t('privacy'), source && source.name && [' ', t('mapPrivacy', { name: source.name })]),
      !checked && h('p', { class: 'unchecked' }, t('unchecked'), language !== 'en' && h('span', { lang: 'en', dir: 'ltr' }, App.languages.en.text.unchecked)),
      h('p', { class: 'small', lang: 'en', dir: 'ltr' }, outsideLink({ href: App.product.source }, App.product.name), ': ' + App.product.what.toLowerCase() + '. Free software by ', outsideLink({ href: App.product.authorLink }, App.product.author), '.')));
  }

  function draw() {
    if (map) map.map.remove();
    map = null;
    document.documentElement.lang = words().tag;
    document.documentElement.dir = words().dir;
    document.getElementById('skip').textContent = t('skip');
    const siteName = App.pick(settings.siteName, language, settings.languages).text || t('siteName');
    document.title = siteName;
    const speaking = {};
    for (const service of services) for (const code of service.spoken) speaking[code] = (speaking[code] || 0) + 1;
    const mine = App.READERS_SPEAK[language] || [language];
    const spoken = Object.keys(speaking).sort((a, b) => mine.includes(b) - mine.includes(a) || App.spokenName(a, language).localeCompare(App.spokenName(b, language), words().tag));
    App.replace(app,
      settings.sample && h('p', { class: 'sample' }, t('sample')),
      h('header', { class: 'top' }, h('div', { class: 'wrap' },
        settings.logo && h('img', { class: 'logo', src: settings.logo, alt: '' }),
        own(settings.libraryName, 'p', { class: 'library' }),
        settings.languages.length > 1 && h('label', { class: 'language' }, h('span', { class: 'hidden-text' }, t('language')),
          h('select', { id: 'language', autocomplete: 'off', onchange: (event) => {
            language = event.target.value;
            draw();
          } }, settings.languages.map((code) => h('option', { value: code, lang: App.languages[code].tag, selected: code === language }, App.languages[code].name)))),
        leaveButton('leave'))),
      h('main', { id: 'main' },
        h('section', { class: 'hero' }, h('div', { class: 'wrap' },
          h('h1', { tabindex: '-1' }, siteName),
          own(settings.intro, 'p') || h('p', {}, t('intro')),
          h('label', { for: 'search' }, t('search')),
          h('input', { id: 'search', type: 'search', value: state.query, maxlength: 100, placeholder: t('searchHint'), autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', oninput: (event) => {
            state.query = event.target.value;
            state.one = '';
            clearTimeout(typing);
            typing = setTimeout(update, 200);
          }, onkeydown: (event) => {
            if (event.key === 'Enter') document.getElementById('results').scrollIntoView();
          } }))),
        urgent(),
        h('div', { class: 'body wrap' },
          h('nav', { class: 'topics no-print', id: 'topics', 'aria-label': t('topics') }),
          h('div', { id: 'map-holder', class: 'map-holder no-print', hidden: true }),
          h('section', { id: 'results', 'aria-labelledby': 'results-title' },
            h('div', { class: 'results-head' },
              h('h2', { id: 'results-title' }),
              h('p', { id: 'count', role: 'status' }),
              h('div', { class: 'filters no-print' },
                spoken.length > 0 && h('label', {}, t('speaks'), h('select', { id: 'spoken', autocomplete: 'off', onchange: (event) => {
                  state.spoken = event.target.value;
                  state.one = '';
                  update();
                } }, h('option', { value: '' }, t('anyLanguage')), spoken.map((code) => h('option', { value: code, selected: code === state.spoken }, App.spokenName(code, language) + ' (' + speaking[code] + ')')))),
                h('button', { type: 'button', id: 'toggle-map', class: 'toggle-map', hidden: true, onclick: toggleMap }),
                h('button', { type: 'button', id: 'print-list', onclick: () => window.print() }, t('printList')),
                h('button', { type: 'button', id: 'clear', hidden: true, onclick: clear }, t('clear')))),
            h('div', { id: 'list' })))),
      foot());
    update();
  }

  function clear() {
    const { mapOpen } = state;
    reset();
    state.mapOpen = mapOpen;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    draw();
    document.getElementById('search').focus({ preventScroll: true });
    scrollTo(0, 0);
  }

  function topicButtons() {
    const counts = {};
    for (const service of services) for (const id of service.topics) counts[id] = (counts[id] || 0) + 1;
    const button = (id, name, n) => h('li', {}, h('button', { type: 'button', id: 'topic-' + (id || 'all'), 'aria-pressed': String(state.topic === id && !state.one), onclick: () => pickTopic(id) }, h('span', {}, name), h('span', { class: 'n' }, n.toLocaleString(words().tag))));
    const topics = settings.topics.filter((topic) => counts[topic.id]);
    const current = topics.find((topic) => topic.id === state.topic);
    return [
      h('h2', {}, t('topics')),
      h('p', { class: 'chosen' + (state.topicsOpen ? ' hidden' : '') }, h('strong', {}, current ? topicName(current) : t('allTopics')), h('button', { type: 'button', id: 'change-topic', onclick: () => {
        state.topicsOpen = true;
        update();
        document.getElementById('topics').scrollIntoView();
      } }, t('change'))),
      h('ul', { class: state.topicsOpen ? null : 'closed' }, button('', t('allTopics'), services.length), topics.map((topic) => button(topic.id, topicName(topic), counts[topic.id]))),
    ];
  }

  function update() {
    const shown = found();
    const topic = settings.topics.find((entry) => entry.id === state.topic);
    const danger = (state.one ? shown.some((service) => service.topics.some((id) => safety.has(id))) : topic && topic.safety);
    const pinned = App.mapSource(settings) ? shown.filter((service) => service.position) : [];
    const numbers = new Map(pinned.map((service, i) => [service.id, i + 1]));
    App.replace(document.getElementById('topics'), services.length > 0 && topicButtons());
    document.getElementById('results-title').textContent = state.one ? t('one') : topic ? topicName(topic) : t('allTopics');
    document.getElementById('count').textContent = list.broken || !services.length || state.one ? '' : count('count', shown.length);
    document.getElementById('clear').hidden = !(state.query || state.topic || state.spoken || state.one);
    document.getElementById('clear').textContent = state.one ? t('seeAll') : t('clear');
    document.getElementById('print-list').hidden = !shown.length;
    const toggle = document.getElementById('toggle-map');
    toggle.hidden = !services.some((service) => service.position) || settings.map === 'none';
    toggle.textContent = t(state.mapOpen ? 'hideMap' : 'showMap');
    toggle.setAttribute('aria-expanded', String(state.mapOpen));
    document.querySelector('.body').classList.toggle('with-map', !toggle.hidden && state.mapOpen);
    App.replace(document.getElementById('list'),
      danger && h('div', { class: 'safety no-print' }, leaveButton('leave-now'), h('p', {}, t('leaveNote'))),
      list.broken || !start.settings ? h('p', { class: 'notice' }, t('broken'))
        : !services.length ? h('p', { class: 'notice' }, t('empty'))
          : !shown.length ? [h('p', { class: 'notice' }, t('none')), elsewhere()]
            : h('ol', { class: 'services' }, shown.map((service) => card(service, numbers.get(service.id)))));
    if (!toggle.hidden) {
      drawMap(pinned.map((service) => ({ id: service.id, position: service.position, number: numbers.get(service.id), name: service.name, body: () => h('div', {}, h('strong', {}, local(service.name)), service.phone && h('p', {}, phoneLink(service.phone)), h('p', {}, h('a', { href: '#service-' + service.id, onclick: (event) => {
        event.preventDefault();
        document.getElementById('service-' + service.id).scrollIntoView();
      } }, t('seeDetails')))) })));
    }
  }

  // A link or QR code can open one service: the page's address, then # and the service's ID.
  // A link to a topic works the same way: #topic-food.
  function fromAddress() {
    const hash = location.hash.slice(1);
    const topic = hash.startsWith('topic-') && settings.topics.find((entry) => 'topic-' + entry.id === hash);
    if (services.some((service) => service.id === hash)) state.one = hash;
    else if (topic) state.topic = topic.id;
    else return false;
    state.topicsOpen = false;
    return true;
  }

  fromAddress();
  draw();
  window.addEventListener('hashchange', () => fromAddress() && draw());

  if (shared) {
    let timer;
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const box = document.querySelector('dialog');
        if (box) box.close();
        language = firstLanguage();
        clear();
      }, SHARED_MINUTES * 60000);
    };
    for (const kind of ['pointerdown', 'keydown', 'scroll', 'pointermove']) window.addEventListener(kind, wait, { passive: true });
    wait();
  }

  if ('serviceWorker' in navigator && online) {
    let script = 'sw.js';
    if (window.trustedTypes && trustedTypes.createPolicy) script = trustedTypes.createPolicy('offline-worker', { createScriptURL: () => 'sw.js' }).createScriptURL('');
    navigator.serviceWorker.register(script).catch(() => {});
  }
})();
