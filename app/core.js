// Everything here is plain logic with no page access, so it can be tested on its own.
// Every setting and every listing passes through this file before it is shown.
(function (root) {
  'use strict';
  const App = (root.App = root.App || {});

  // ---------- Cleaning single values ----------

  // Control characters, and the invisible characters that reverse text direction.
  const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u200b\u2028\u2029\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]/g;
  const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
  const ID = /^[a-z0-9](?:[a-z0-9-]{0,59})$/;

  function cleanText(value, max) {
    if (typeof value !== 'string') return '';
    const text = value.slice(0, max * 20).replace(LONE_SURROGATE, '').replace(UNSAFE, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(text).slice(0, max).join('').trim();
  }

  const cleanId = (value) => (typeof value === 'string' && ID.test(value) ? value : '');

  function makeId(name) {
    const id = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '');
    return id || 'service';
  }

  function cleanDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
    const date = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : '';
  }

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const two = (n) => String(n).padStart(2, '0');

  // Dates as people type them: 2026-11-03, 3/11/2026, 3 Nov 2026, Nov 3, 2026.
  function readDate(value, order) {
    const text = cleanText(String(value === undefined || value === null ? '' : value), 40);
    let m = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/);
    if (m) return cleanDate(m[1] + '-' + two(m[2]) + '-' + two(m[3]));
    m = text.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/);
    if (m) return cleanDate(m[3] + '-' + (order === 'mdy' ? two(m[1]) + '-' + two(m[2]) : two(m[2]) + '-' + two(m[1])));
    const month = (word) => two(MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1);
    m = text.match(/^(\d{1,2})(?:st|nd|rd|th)?[- ]([a-z]{3,9})\.?,?[- ](\d{4})$/i);
    if (m) return cleanDate(m[3] + '-' + month(m[2]) + '-' + two(m[1]));
    m = text.match(/^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/i);
    if (m) return cleanDate(m[3] + '-' + month(m[1]) + '-' + two(m[2]));
    return '';
  }

  function today() {
    const now = new Date();
    return now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
  }

  function addMonths(day, months) {
    const [y, m, d] = day.split('-').map(Number);
    const last = new Date(Date.UTC(y, m - 1 + months + 1, 0));
    return last.toISOString().slice(0, 8) + two(Math.min(d, last.getUTCDate()));
  }

  // Web links only. This is what stops "javascript:" and "data:" addresses.
  function cleanLink(value) {
    if (typeof value !== 'string' || value.length > 1000) return '';
    let url;
    try {
      url = new URL(value.trim());
    } catch {
      return '';
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    if (url.username || url.password) return '';
    return url.href;
  }

  // People type www.example.org without the https:// part.
  function readLink(value) {
    const text = cleanText(value, 1000);
    if (/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[\w.-]+\.[a-z]{2,}:\d+(?:\/|$)/i.test(text)) return cleanLink(text);
    return /^[^\s/@]+\.[a-z]{2,}(?:[:/?#]|$)/i.test(text) ? cleanLink('https://' + text) : '';
  }

  function cleanEmail(value) {
    const text = cleanText(value, 200);
    return /^[A-Za-z0-9._+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(text) ? text : '';
  }

  // A picture that sits in this folder, such as images/logo.svg. Never another website.
  function cleanPicture(value) {
    if (typeof value !== 'string' || value.length > 200) return '';
    if (!/^[A-Za-z0-9_-][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/.test(value)) return '';
    return /\.(?:svg|png|jpe?g|webp|gif)$/i.test(value) ? value : '';
  }

  // What a phone should dial. Handles +44 (0)20..., extensions, and words such as 1800 EXAMPLE.
  function dial(text) {
    let number = String(text).replace(/[,;]?\s*\b(?:ext\.?|extn\.?|extension|x|option|then)\s*\d.*$/i, '').trim();
    if (number.startsWith('+')) number = number.replace(/\(0\)/g, '');
    if (/^[+\d\s().-]*\d[+\d\s().-]*[A-Za-z][A-Za-z\d\s().-]*$/.test(number)) {
      number = number.replace(/[A-Za-z]/g, (letter) => '22233344455566677778889999'['abcdefghijklmnopqrstuvwxyz'.indexOf(letter.toLowerCase())]);
    }
    if (!/^\+?[\d\s()./-]+$/.test(number)) return '';
    const digits = number.replace(/\D/g, '');
    return digits.length >= 2 && digits.length <= 15 ? (number.startsWith('+') ? '+' : '') + digits : '';
  }

  // "-33.96, 151.10", as maps show it.
  function readPosition(value) {
    if (Array.isArray(value)) value = value.join(',');
    const m = cleanText(value, 60).replace(/[\u2212\u2013]/g, '-').match(/^\(?(-?\d{1,3}(?:\.\d+)?)[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\)?$/);
    if (!m) return null;
    const position = [Number(m[1]), Number(m[2])].map((n) => Math.round(n * 1e6) / 1e6);
    return Math.abs(position[0]) <= 85 && Math.abs(position[1]) <= 180 ? position : null;
  }

  function distance(a, b) {
    const rad = Math.PI / 180;
    const h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const own = (object, key) => (Object.prototype.hasOwnProperty.call(object, key) ? object[key] : undefined);
  const plainKey = (text) => String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');

  // ---------- Topics ----------
  // Each has its name in every language file, so a library only types names for its own.

  const TOPICS = ['food', 'housing', 'money', 'health', 'mental-health', 'violence', 'alcohol-drugs', 'legal', 'work', 'migrants', 'first-nations', 'families', 'young-people', 'older-people', 'disability', 'carers', 'lgbtiqa', 'transport', 'community'];

  // ---------- Languages a service works in ----------
  // Browsers already know most language names, in every language. These are the ones to
  // offer, plus names browsers miss and other names people use.

  const SPOKEN = ['en', 'am', 'ar', 'hy', 'aii', 'bn', 'bs', 'my', 'yue', 'hr', 'prs', 'din', 'nl', 'dz', 'fj', 'fil', 'fr', 'de', 'el', 'gu', 'hak', 'haz', 'he', 'hi', 'hu', 'id', 'it', 'ja', 'ksw', 'km', 'rw', 'ko', 'ku', 'lo', 'mk', 'ml', 'mt', 'cmn', 'mi', 'mr', 'mn', 'nan', 'ne', 'om', 'ps', 'fa', 'pl', 'pt', 'pa', 'ro', 'rhg', 'ru', 'sm', 'sr', 'si', 'sk', 'sl', 'so', 'es', 'sw', 'ta', 'te', 'tet', 'th', 'ti', 'tpi', 'to', 'tr', 'uk', 'ur', 'vi', 'cy', 'asf', 'ase', 'bfi', 'nzs'];
  const SPOKEN_NAMES = { cmn: 'Mandarin', aii: 'Assyrian', haz: 'Hazaragi', ksw: 'Karen', nan: 'Hokkien', hak: 'Hakka', rhg: 'Rohingya', fil: 'Filipino', asf: 'Auslan', ase: 'American Sign Language', bfi: 'British Sign Language', nzs: 'New Zealand Sign Language', prs: 'Dari', fa: 'Farsi (Persian)' };
  const SPOKEN_ALSO = { mandarin: 'cmn', chinese: 'cmn', putonghua: 'cmn', zh: 'cmn', zhhans: 'cmn', zhhant: 'yue', persian: 'fa', farsi: 'fa', tagalog: 'fil', tl: 'fil', bengali: 'bn', bangla: 'bn', burmese: 'my', khmer: 'km', cambodian: 'km', bsl: 'bfi', asl: 'ase', nzsl: 'nzs', australiansignlanguage: 'asf', kurmanji: 'ku', sorani: 'ku', maori: 'mi', hokkien: 'nan', oromo: 'om', sinhalese: 'si', pushto: 'ps', assyrianneoaramaic: 'aii' };
  // Which spoken languages someone reading the site in this language is likely to want.
  const READERS_SPEAK = { 'zh-Hans': ['cmn'], 'zh-Hant': ['yue', 'cmn'] };

  const nameLists = {};
  function spokenName(code, tag) {
    if (!SPOKEN.includes(code)) return code; // a name typed by staff that isn't on the list
    tag = tag || 'en';
    const words = App.languages && App.languages[tag];
    if (words && words.spoken && words.spoken[code]) return words.spoken[code];
    if (tag.startsWith('en') && SPOKEN_NAMES[code]) return SPOKEN_NAMES[code];
    nameLists[tag] = nameLists[tag] || new Intl.DisplayNames([tag, 'en'], { type: 'language', fallback: 'none' });
    return nameLists[tag].of(code) || SPOKEN_NAMES[code] || code;
  }

  let spokenIndex;
  function readSpoken(text) {
    if (!spokenIndex) {
      spokenIndex = { ...SPOKEN_ALSO };
      for (const code of SPOKEN) {
        spokenIndex[plainKey(code)] = code;
        spokenIndex[plainKey(spokenName(code, 'en'))] = code;
      }
    }
    return own(spokenIndex, plainKey(text)) || '';
  }

  // ---------- Settings ----------
  // One description drives both the checking and the form on setup.html.

  const SCHEMA = [
    { group: 'Your library' },
    { key: 'libraryName', type: 'words', max: 80, label: 'Library name', required: true },
    { key: 'sample', type: 'yesno', label: 'This is still a test. Show a banner saying everything is made up', fallback: false, help: 'Untick this when your own details are in and you are ready to go public. You will need an emergency number first.' },
    { key: 'siteName', type: 'words', max: 80, label: 'Name of the page', help: 'Leave empty to use "Find a community service", already translated.' },
    { key: 'intro', type: 'words', max: 300, long: true, label: 'Introduction', help: 'Leave empty to use the standard line, already translated.' },
    { key: 'help', type: 'words', max: 300, long: true, label: 'Where people can ask for help or report a mistake', help: 'For example: Ask at any library desk, or call the library.' },
    { key: 'logo', type: 'picture', label: 'Logo file', help: 'Put the file in the images folder, then type its path, such as images/our-logo.svg. Leave empty for no logo.' },
    { key: 'colour', type: 'colour', label: 'Main colour', fallback: '#0f4c5c', help: 'Darkened automatically if white text on it would be hard to read.' },
    { key: 'highlight', type: 'colour', label: 'Highlight colour', fallback: '#ff9b71' },
    { group: 'Languages' },
    { key: 'languages', type: 'languages', label: 'Languages to offer', required: true, help: 'People see their own language first if it is on this list and their phone is set to it.' },
    { key: 'checkedLanguages', type: 'languages', label: 'Languages a native speaker has checked for you', help: 'Until you tick a language here, the page says its translation has not been checked.' },
    { group: 'Urgent help' },
    { key: 'emergencyNumber', type: 'plain', max: 30, label: 'Emergency number', help: 'Police, fire and ambulance in your country. Needed before you go public.' },
    { key: 'interpreterNumber', type: 'plain', max: 40, label: 'Interpreter service number', help: 'Leave empty if there isn\'t one.' },
    { key: 'helplines', type: 'list', max: 12, label: 'Crisis and help lines', one: 'help line', help: 'Shown at the top of every page. Ring each number yourself before you publish it.', fields: [
      { key: 'name', type: 'words', max: 80, label: 'Name', required: true },
      { key: 'number', type: 'plain', max: 40, label: 'Phone number', required: true },
      { key: 'note', type: 'words', max: 160, label: 'What it is for, and when it is open' },
    ] },
    { key: 'leaveLink', type: 'link', label: 'Where "Leave this site" goes', fallback: 'https://www.wikipedia.org/', help: 'An ordinary page that gives nothing away, such as a weather or news site.' },
    { group: 'Topics' },
    { key: 'topics', type: 'list', max: 40, label: 'Topics', one: 'topic', required: true, help: 'The topics here already have names in every language. Remove the ones you don\'t need, change the order, or add your own.', fields: [
      { key: 'id', type: 'id', label: 'Short code', required: true, help: 'Lower-case letters, numbers and hyphens.' },
      { key: 'name', type: 'words', max: 60, label: 'Name', help: 'Leave empty to use the name already translated for this short code.' },
      { key: 'safety', type: 'yesno', label: 'People looking at this topic may be in danger at home. Show the safety panel', fallback: false },
    ] },
    { group: 'Map' },
    { key: 'map', type: 'choice', label: 'Map background', options: [['osm', 'OpenStreetMap (free, for smaller sites)'], ['custom', 'Another map provider'], ['none', 'No map'], ['sample', 'The made-up sample town']], fallback: 'none' },
    { key: 'centre', type: 'position', label: 'Middle of your area', help: 'Latitude, a comma, then longitude. Or press the map.' },
    { key: 'zoom', type: 'number', min: 3, max: 18, fallback: 13, label: 'Zoom', help: '10 shows a large city, 13 a suburb or small town, 16 a few streets.' },
    { key: 'radiusKm', type: 'number', min: 1, max: 2000, fallback: 30, label: 'How far from the middle a pin should be, in kilometres', help: 'The listings page warns you about pins further away than this. They are usually mistakes.' },
    { key: 'tiles', type: 'template', needs: ['{z}', '{x}', '{y}'], label: 'Map provider: picture address', help: 'Only for "Another map provider". It looks like https://maps.example.org/{z}/{x}/{y}.png' },
    { key: 'tilesCredit', type: 'plain', max: 160, label: 'Map provider: credit line' },
    { key: 'tilesCreditLink', type: 'link', label: 'Map provider: link for the credit line' },
    { key: 'directions', type: 'template', needs: ['{address}'], label: 'Directions link', help: 'Opens only when someone presses Directions. Leave empty to hide the button.' },
    { group: 'Keeping listings current' },
    { key: 'warnMonths', type: 'number', min: 1, max: 60, fallback: 12, label: 'Months before a listing carries a warning' },
    { key: 'hideMonths', type: 'number', min: 2, max: 120, fallback: 18, label: 'Months before a listing is hidden' },
    { key: 'dateOrder', type: 'choice', label: 'How dates are typed in your spreadsheet', options: [['dmy', 'Day first: 3/11/2026 is 3 November'], ['mdy', 'Month first: 11/3/2026 is November 3']], fallback: 'dmy' },
    { group: 'Somewhere else to look' },
    { key: 'elsewhereName', type: 'plain', max: 80, label: 'Name of a larger directory', help: 'Your list will never have everything. Point people to a state or national directory at the bottom of the page.' },
    { key: 'elsewhereLink', type: 'link', label: 'Its web address' },
  ];

  // What came with the made-up sample. A library must never go public with any of it, least
  // of all the made-up crisis line.
  const fromSample = (value) => /sampleton|样例镇|樣例鎮|سامبلتون|साम्पलटन|σάμπλτον|\/\/example\.org|your library chooses one/i.test(typeof value === 'string' ? value : JSON.stringify(value || ''));
  const sampleNumber = (value) => /^(?:0|\+?61)2555001\d\d$/.test(dial(value || ''));

  function dropSample(settings, problems) {
    const left = (label, where) => problems.push(label + ': this is still the made-up sample' + (where ? ' in ' + where : '') + '. Put in your own, or clear it.');
    for (const field of SCHEMA) {
      const value = settings[field.key];
      if (field.type === 'words' && isObject(value)) {
        const codes = Object.keys(value).filter((code) => fromSample(value[code]));
        if (codes.length) left(field.label, codes.map((code) => (App.languages && App.languages[code] ? App.languages[code].english : code)).join(', '));
      } else if (field.type !== 'list' && typeof value === 'string' && fromSample(value)) left(field.label);
    }
    if (sampleNumber(settings.interpreterNumber)) {
      left('Interpreter service number');
      settings.interpreterNumber = '';
    }
    settings.helplines = settings.helplines.filter((line) => {
      const made = fromSample(line.name) || sampleNumber(line.number);
      if (made) left('Help line ' + line.number);
      return !made;
    });
    if (fromSample(settings.elsewhereLink)) settings.elsewhereLink = '';
  }

  function checkTemplate(value, needs) {
    if (typeof value !== 'string' || needs.some((part) => value.split(part).length !== 2)) return '';
    let probe = value;
    needs.forEach((part, i) => (probe = probe.replace(part, '7' + i + '7')));
    const link = cleanLink(probe);
    // The parts in curly brackets must come after the website's name, not be part of it.
    return link && new URL(link).protocol === 'https:' && !/[{}]/.test(value.split('/')[2] || '{') ? value.trim() : '';
  }

  function checkSettings(raw, knownLanguages) {
    const known = knownLanguages || Object.keys(App.languages || { en: 1 });
    const problems = [];
    if (!isObject(raw)) return { settings: null, problems: ['The settings file is missing or has a typing mistake in it, so none of it could be read.'] };

    function check(field, value, where) {
      const empty = value === undefined || value === null || value === '';
      const bad = (why) => problems.push(where + ': ' + why);
      switch (field.type) {
        case 'id': {
          const id = cleanId(value);
          if (!empty && !id) bad('use lower-case letters, numbers and hyphens only.');
          return id;
        }
        case 'plain':
          if (!empty && typeof value !== 'string') bad('this should be words in quotation marks.');
          return cleanText(value, field.max) || field.fallback || '';
        case 'words':
          if (typeof value === 'string' || empty) return cleanText(value, field.max);
          if (!isObject(value)) {
            bad('this should be words in quotation marks.');
            return '';
          }
          return cleanWords(value, field.max, known);
        case 'colour':
          if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
          if (!empty) bad('use a colour like #0f4c5c.');
          return field.fallback;
        case 'picture': {
          const path = cleanPicture(value);
          if (!empty && !path) bad('use a picture inside this folder, such as images/logo.svg. Pictures on other websites are not allowed.');
          return path;
        }
        case 'link': {
          const link = empty ? '' : readLink(value);
          if (!empty && !link) bad('use a full web address starting with https://');
          return link || field.fallback || '';
        }
        case 'template': {
          const link = checkTemplate(value, field.needs);
          if (!empty && !link) bad('use a full https:// address with ' + field.needs.join(', ') + ' in it, once each.');
          return link;
        }
        case 'position': {
          const position = empty ? null : readPosition(value);
          if (!empty && !position) bad('use latitude, a comma, then longitude, such as 51.5, -0.12.');
          return position;
        }
        case 'number':
          if (Number.isInteger(value) && value >= field.min && value <= field.max) return value;
          if (!empty) bad('use a whole number from ' + field.min + ' to ' + field.max + '.');
          return field.fallback;
        case 'yesno':
          if (typeof value === 'boolean') return value;
          if (!empty) bad('use true or false.');
          return field.fallback;
        case 'choice':
          if (field.options.some((option) => option[0] === value)) return value;
          if (!empty) bad('use one of: ' + field.options.map((option) => option[0]).join(', ') + '.');
          return field.fallback;
        case 'languages': {
          const list = Array.isArray(value) ? value.filter((code, i) => known.includes(code) && value.indexOf(code) === i) : [];
          if (Array.isArray(value) && list.length !== value.length) bad('one of these languages has no language file, or is listed twice.');
          return list;
        }
        case 'list': {
          if (empty) return [];
          if (!Array.isArray(value)) {
            bad('this should be a list.');
            return [];
          }
          if (value.length > field.max) bad('only the first ' + field.max + ' are used.');
          const seen = new Set();
          const out = [];
          value.slice(0, field.max).forEach((entry, i) => {
            const place = field.label + ' ' + (i + 1);
            if (!isObject(entry)) return void problems.push(place + ': could not be read.');
            const item = {};
            let complete = true;
            for (const part of field.fields) {
              item[part.key] = check(part, own(entry, part.key), place + ', ' + part.label);
              if (part.required && !item[part.key]) {
                problems.push(place + ', ' + part.label + ': this is needed, so the whole entry is left out.');
                complete = false;
              }
            }
            if (complete && item.id) {
              if (seen.has(item.id)) {
                problems.push(place + ': the short code ' + item.id + ' is used twice, so this one is left out.');
                complete = false;
              }
              seen.add(item.id);
            }
            if (complete) out.push(item);
          });
          return out;
        }
        default:
          throw new Error('Unknown field type ' + field.type);
      }
    }

    const settings = {};
    for (const field of SCHEMA) {
      if (field.group) continue;
      settings[field.key] = check(field, own(raw, field.key), field.label);
      if (field.required && (settings[field.key] === '' || (Array.isArray(settings[field.key]) && !settings[field.key].length))) problems.push(field.label + ': this is needed.');
    }
    for (const topic of settings.topics) {
      if (!topic.name && !TOPICS.includes(topic.id)) problems.push('Topic ' + topic.id + ': type a name, because this short code isn\'t one of the built-in topics.');
    }
    if (settings.hideMonths <= settings.warnMonths) {
      problems.push('Months before a listing is hidden: use a bigger number than the months before a warning.');
      settings.hideMonths = settings.warnMonths + 6;
    }
    if (settings.emergencyNumber && !dial(settings.emergencyNumber)) problems.push('Emergency number: this isn\'t a number a phone can call.');
    if (settings.interpreterNumber && !dial(settings.interpreterNumber)) problems.push('Interpreter service number: this isn\'t a number a phone can call.');
    settings.helplines.forEach((line) => {
      if (!dial(line.number)) problems.push('Help line ' + line.number + ': this isn\'t a number a phone can call.');
    });
    if (!settings.sample) {
      if (!settings.emergencyNumber) problems.push('Emergency number: this is needed before you go public. Or tick "This is still a test".');
      if (settings.map === 'sample') problems.push('Map background: the made-up sample town only works while "This is still a test" is ticked. Choose another.');
      dropSample(settings, problems);
    }
    if (settings.map === 'custom' && !settings.tiles) problems.push('Map provider: picture address: this is needed for "Another map provider".');
    if (settings.map === 'custom' && !settings.tilesCredit) problems.push('Map provider: credit line: this is needed. Map providers require it.');
    if ((settings.map === 'osm' || settings.map === 'custom') && !settings.centre) problems.push('Middle of your area: this is needed for the map.');
    settings.libraryName = settings.libraryName || 'Library';
    if (!settings.languages.length) settings.languages = [known.includes('en') ? 'en' : known[0]];
    settings.checkedLanguages = settings.checkedLanguages.filter((code) => settings.languages.includes(code));
    if (settings.map === 'sample') Object.assign(settings, { centre: [0, 0] });
    return { settings, problems };
  }

  function cleanWords(value, max, known) {
    const out = {};
    for (const code of known) {
      const text = cleanText(own(value, code), max);
      if (text) out[code] = text;
    }
    return Object.keys(out).length ? out : '';
  }

  // The words to show, and which language they turned out to be in.
  function pick(value, wanted, languages) {
    if (typeof value === 'string') return { text: value, lang: languages[0] };
    for (const code of [wanted, ...languages, ...Object.keys(value || {})]) {
      if (value && own(value, code)) return { text: value[code], lang: code };
    }
    return { text: '', lang: languages[0] };
  }

  function settingsFile(settings) {
    return '// Settings for your community directory.\n' +
      '// The easy way to change this file is to open setup.html, fill in the form and\n' +
      '// replace this file with the one it gives you. docs/SETTINGS.md explains each line.\n' +
      'window.DIRECTORY_SETTINGS = ' + JSON.stringify(settings, null, 2) + ';\n';
  }

  // ---------- Listings ----------
  // One description drives the checking, the form on listings.html and the spreadsheet.
  // "also" holds other headings that are understood, including the names used by the Human
  // Services Data Specification (docs/SPREADSHEET.md).

  const COSTS = [['', 'Not known'], ['free', 'Free'], ['low', 'Low cost'], ['fee', 'Fees apply']];
  const LISTING = [
    { key: 'name', type: 'plain', max: 120, label: 'Name', required: true, also: ['service', 'servicename', 'organisation', 'organization'], hint: 'The name on the door' },
    { key: 'topics', type: 'topics', label: 'Topics', required: true, also: ['topic', 'category', 'categories', 'taxonomyterm'], hint: 'One or more, with a semicolon between them' },
    { key: 'description', type: 'words', max: 400, long: true, label: 'Description', also: [], hint: 'One or two plain sentences on what they do' },
    { key: 'phone', type: 'phone', max: 60, label: 'Phone', also: ['number', 'telephone', 'phonenumber'], hint: '' },
    { key: 'phone2', type: 'phone', max: 60, label: 'Other phone', also: ['phone2', 'mobile', 'afterhours'], hint: 'A free call or after-hours number' },
    { key: 'email', type: 'email', max: 200, label: 'Email', also: ['emailaddress'], hint: '' },
    { key: 'website', type: 'link', max: 1000, label: 'Website', also: ['url', 'web', 'webaddress'], hint: '' },
    { key: 'address', type: 'plain', max: 200, label: 'Address', also: ['address1', 'streetaddress', 'location'], hint: 'Street, suburb and postcode. Leave empty if people can\'t visit' },
    { key: 'position', type: 'position', label: 'Map position', also: ['latlong', 'latlng', 'coordinates', 'pin'], hint: 'Latitude, a comma, then longitude' },
    { key: 'hours', type: 'plain', max: 200, label: 'Opening hours', also: ['hours', 'schedule', 'openinghours'], hint: 'For example: Monday to Friday, 9 am to 4 pm' },
    { key: 'howto', type: 'plain', max: 300, label: 'How to get help', also: ['applicationprocess', 'access', 'referral'], hint: 'For example: Drop in, or call first to book' },
    { key: 'cost', type: 'cost', label: 'Cost', also: ['fees', 'feesdescription'], hint: 'Free, Low cost or Fees apply' },
    { key: 'who', type: 'plain', max: 200, label: 'Who it is for', also: ['eligibility', 'eligibilitydescription', 'whoitsfor', 'whocanuseit'], hint: 'For example: People aged 12 to 25' },
    { key: 'spoken', type: 'spoken', label: 'Languages spoken', also: ['languages', 'language', 'servicelanguages'], hint: 'Languages staff speak, with a semicolon between them' },
    { key: 'interpreter', type: 'yes', label: 'Interpreter', also: ['interpretationservices', 'interpreters'], hint: 'Yes if they can arrange one' },
    { key: 'checked', type: 'date', label: 'Last checked', also: ['assureddate', 'datechecked', 'lastcheckeddate', 'checked'], hint: 'The day someone confirmed all of this' },
    { key: 'checkedBy', type: 'plain', max: 40, label: 'Checked by', also: ['assureremail'], hint: 'Initials or a team, not a full name. Anyone can read this file' },
    { key: 'off', type: 'yes', label: 'Hidden', also: ['hide', 'off'], hint: 'Yes to take it off the public page for now' },
    { key: 'id', type: 'id', label: 'ID', also: ['identifier'], hint: 'Leave this alone. It is filled in for you' },
  ];
  const MAX_LISTINGS = 3000;

  const readYes = (value) => value === true || /^(?:yes|y|true|1|x)$/i.test(String(value === undefined || value === null ? '' : value).trim());
  const splitList = (value) => (Array.isArray(value) ? value : String(value || '').split(/[;\n|]/)).map((part) => cleanText(String(part), 80)).filter(Boolean);

  function readCost(value) {
    const key = plainKey(value || '');
    if (!key || key === 'notknown' || key === 'unknown') return '';
    const found = COSTS.find(([code, name]) => code && (code === key || plainKey(name) === key));
    if (found) return found[0];
    if (/^(?:free|nocost|nocharge|nil|0+)/.test(key)) return 'free';
    if (/lowcost|golddonation|donation|subsidised/.test(key)) return 'low';
    return 'fee';
  }

  // Turns one raw entry into a clean one. note(level, words) records what was wrong.
  // "stop" keeps the listing off the public page. "look" is something for staff to check.
  function checkListing(raw, settings, note, topicIndex) {
    const known = Object.keys(App.languages || { en: 1 });
    const out = {};
    for (const field of LISTING) {
      const value = own(raw, field.key);
      const empty = value === undefined || value === null || value === '';
      switch (field.type) {
        case 'id': out.id = cleanId(value); break;
        case 'plain': out[field.key] = cleanText(typeof value === 'number' ? String(value) : value, field.max); break;
        case 'words': out[field.key] = isObject(value) ? cleanWords(value, field.max, known) : cleanText(value, field.max); break;
        case 'phone': {
          const text = cleanText(typeof value === 'number' ? String(value) : value, field.max);
          out[field.key] = text;
          if (text && !dial(text)) note('look', field.label + ' "' + text + '" isn\'t a number a phone can call, so it shows as plain text.');
          break;
        }
        case 'email':
          out.email = empty ? '' : cleanEmail(value);
          if (!empty && !out.email) note('look', 'The email address "' + cleanText(String(value), 60) + '" isn\'t right, so it is left out.');
          break;
        case 'link':
          out[field.key] = empty ? '' : readLink(String(value));
          if (!empty && !out[field.key]) note('look', 'The website "' + cleanText(String(value), 60) + '" isn\'t a web address, so it is left out.');
          break;
        case 'position': {
          out.position = empty ? null : readPosition(value);
          if (!empty && !out.position) note('look', 'The map position "' + cleanText(String(value), 40) + '" couldn\'t be read. Use latitude, a comma, then longitude.');
          if (out.position && settings.centre && settings.map !== 'none') {
            const km = Math.round(distance(settings.centre, out.position));
            if (km > settings.radiusKm) note('look', 'The pin is ' + km + ' km from the middle of your area. Is that right?');
          }
          break;
        }
        case 'topics': {
          out.topics = [];
          for (const part of splitList(value)) {
            const id = own(topicIndex, plainKey(part));
            if (id && !out.topics.includes(id)) out.topics.push(id);
            if (!id) note('look', '"' + part + '" isn\'t one of your topics, so it is left out.');
          }
          break;
        }
        case 'spoken': {
          out.spoken = [];
          for (const part of splitList(Array.isArray(value) ? value : String(value || '').replace(/,/g, ';'))) {
            const code = readSpoken(part) || part;
            if (!out.spoken.includes(code)) out.spoken.push(code);
            if (!SPOKEN.includes(code)) note('look', '"' + part + '" isn\'t a language name this app knows. It shows as you typed it.');
          }
          break;
        }
        case 'cost': out.cost = readCost(value); break;
        case 'yes': out[field.key] = readYes(value); break;
        case 'date':
          out.checked = empty ? '' : readDate(value, settings.dateOrder);
          if (!empty && !out.checked) note('stop', 'The date "' + cleanText(String(value), 40) + '" in Last checked couldn\'t be read.');
          break;
        default: throw new Error('Unknown field type ' + field.type);
      }
    }
    return out;
  }

  function topicNames(settings) {
    const index = {};
    for (const topic of settings.topics) {
      index[plainKey(topic.id)] = topic.id;
      for (const code of Object.keys(App.languages || {})) {
        const name = topicName(topic, code, settings);
        if (name) index[plainKey(name)] = topic.id;
      }
    }
    return index;
  }

  function topicName(topic, code, settings) {
    if (topic.name) return pick(topic.name, code, settings.languages).text;
    const words = App.languages && App.languages[code];
    return (words && words.text['topic-' + topic.id]) || topic.id;
  }

  // raw is what listings.js or a spreadsheet holds. day is today, or a chosen day in tests.
  function checkListings(raw, settings, day) {
    day = day || today();
    const source = Array.isArray(raw) ? raw : isObject(raw) && Array.isArray(own(raw, 'services')) ? raw.services : null;
    if (!source) return { services: [], savedOn: '', broken: true };
    const savedOn = isObject(raw) ? cleanDate(own(raw, 'savedOn')) : '';
    const topics = topicNames(settings);
    const safety = settings.topics.filter((topic) => topic.safety).map((topic) => topic.id);
    const services = [];
    const ids = new Set();
    const seen = new Map();
    for (const entry of source.slice(0, MAX_LISTINGS)) {
      if (!isObject(entry)) continue;
      const problems = [];
      const note = (level, words) => problems.push({ level, words });
      // What the spreadsheet reader noticed. Kept until the listing is edited, never saved.
      const notes = Array.isArray(entry.notes) ? entry.notes : [];
      for (const [level, words] of notes) note(level, words);
      const service = checkListing(entry, settings, note, topics);
      const wanted = service.id || makeId(service.name);
      let id = wanted;
      for (let n = 2; ids.has(id); n++) id = wanted + '-' + n;
      ids.add(id);
      service.id = id;
      service.sample = id.startsWith('sample-');
      if (service.sample && !settings.sample) note('stop', 'This is a made-up sample. Remove it, or type your own service over it.');
      if (!service.name) note('stop', 'There is no name.');
      if (!service.topics.length) note('stop', 'There is no topic.');
      if (!service.phone && !service.phone2 && !service.email && !service.website && !service.address) note('stop', 'There is no phone, email, website or address, so nobody could use it.');
      else if (!service.phone && !service.phone2) note('look', 'There is no phone number.');
      if (service.checked > day) {
        note('stop', 'Last checked is in the future.');
        service.checked = '';
      } else if (!service.checked && !problems.some((p) => p.words.startsWith('The date'))) note('stop', 'There is no Last checked date.');
      if (service.address && !service.position && settings.map !== 'none') note('look', 'There is an address but no pin on the map.');
      if (service.topics.some((topic) => safety.includes(topic)) && (service.address || service.position)) note('look', 'This topic is for people who may be in danger. Make sure the service wants its address made public.');
      const key = plainKey(service.name);
      if (key && seen.has(key)) note('look', 'Another listing has the same name.');
      seen.set(key, true);
      // The sample's own dates count from the day it was saved, so it doesn't go stale on the shelf.
      const now = service.sample && savedOn && savedOn < day ? savedOn : day;
      service.age = !service.checked ? 'none' : addMonths(service.checked, settings.hideMonths) <= now ? 'hidden' : addMonths(service.checked, settings.warnMonths) <= now ? 'old' : addMonths(service.checked, Math.max(settings.warnMonths - 2, 0)) <= now ? 'due' : 'ok';
      service.notes = notes;
      service.problems = problems;
      service.shown = !service.off && service.age !== 'hidden' && !problems.some((p) => p.level === 'stop');
      services.push(service);
    }
    return { services, savedOn, broken: false };
  }

  // Only the fields above, and only the ones that hold something.
  function plainListing(service) {
    const out = {};
    for (const { key } of LISTING) {
      const value = service[key];
      if (value === '' || value === null || value === undefined || value === false || (Array.isArray(value) && !value.length)) continue;
      out[key] = value;
    }
    return out;
  }

  function listingsFile(services, day) {
    return '// Your listings. Don\'t edit this by hand: open listings.html, make the change there,\n' +
      '// and replace this file with the one it gives you. Anyone can read this file.\n' +
      'window.DIRECTORY_LISTINGS = ' + JSON.stringify({ savedOn: day || today(), services: services.map(plainListing) }, null, 1) + ';\n';
  }

  // What changes if this new list replaces the old one.
  function compare(before, after) {
    const old = new Map(before.map((service) => [service.id, service]));
    const same = (a, b) => JSON.stringify(plainListing(a)) === JSON.stringify(plainListing(b));
    const added = after.filter((service) => !old.has(service.id));
    const removed = before.filter((service) => !after.some((s) => s.id === service.id));
    const changed = after.filter((service) => old.has(service.id) && !same(old.get(service.id), service));
    // The sign that someone has opened an out-of-date copy of the spreadsheet.
    const older = changed.filter((service) => old.get(service.id).checked > service.checked);
    return { added, removed, changed, older };
  }

  // ---------- Finding services ----------

  const fold = (text) => text.normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').toLowerCase();

  // Everything about a service that someone might type, in the reader's language and the
  // library's own.
  function searchText(service, settings, code) {
    const codes = [...new Set([code, settings.languages[0], 'en'])];
    const parts = [service.name, service.address, service.who, service.howto];
    parts.push(...(typeof service.description === 'string' ? [service.description] : Object.values(service.description || {})));
    for (const topic of settings.topics) {
      if (!service.topics.includes(topic.id)) continue;
      for (const c of codes) {
        parts.push(topicName(topic, c, settings));
        const words = App.languages && App.languages[c];
        if (words && words.find && words.find[topic.id]) parts.push(words.find[topic.id]);
      }
    }
    for (const spoken of service.spoken) for (const c of codes) parts.push(spokenName(spoken, c));
    return fold(parts.filter(Boolean).join(' \n '));
  }

  // Every word typed has to start a word in the listing. Chinese has no spaces, so there
  // it only has to appear.
  function matches(text, query) {
    return fold(cleanText(query, 100)).split(/[\s,.;]+/).filter(Boolean).every((word) => {
      if (/[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0eff]/.test(word)) return text.includes(word);
      for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) if (at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])) return true;
      return false;
    });
  }

  // ---------- Colours ----------

  const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const toHex = (rgb) => '#' + rgb.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
  const mix = (hex, other, amount) => {
    const b = parts(other);
    return toHex(parts(hex).map((n, i) => n + (b[i] - n) * amount));
  };
  function luminance(hex) {
    const [r, g, b] = parts(hex).map((n) => {
      const c = n / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a, b) {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  }
  // Any colour a library picks ends up readable (WCAG 2.2 AA is 4.5 to 1).
  function palette(colour, highlight) {
    const tint = mix(colour, '#ffffff', 0.92);
    let main = colour;
    for (let i = 0; i < 40 && contrast(main, tint) < 5; i++) main = mix(main, '#000000', 0.08);
    return { main, deep: mix(main, '#000000', 0.3), tint, line: mix(main, '#ffffff', 0.72), highlight, onHighlight: contrast(highlight, '#000000') >= 4.5 ? '#000000' : '#ffffff' };
  }

  Object.assign(App, { fromSample, SCHEMA, LISTING, COSTS, TOPICS, SPOKEN, READERS_SPEAK, cleanText, cleanId, makeId, cleanDate, readDate, today, addMonths, cleanLink, readLink, cleanEmail, cleanPicture, dial, readPosition, distance, plainKey, spokenName, readSpoken, checkSettings, pick, settingsFile, checkListings, plainListing, listingsFile, compare, topicName, searchText, matches, palette, contrast });
})(globalThis);
