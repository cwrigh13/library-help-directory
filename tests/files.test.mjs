// Checks on the files themselves, so a later change can't quietly undo a promise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, access } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const languages = (await readdir(new URL('app/lang/', root))).map((f) => 'app/lang/' + f);
const scripts = [...(await readdir(new URL('app/', root))).filter((f) => f.endsWith('.js')).map((f) => 'app/' + f), 'sw.js'];
const pages = ['index.html', 'setup.html', 'listings.html'];
for (const file of [...languages, 'app/product.js', 'app/core.js']) await import('../' + file);
const App = globalThis.App;

test('no code can turn text into HTML, run text as code, or send anything out', async () => {
  for (const file of [...scripts, ...languages]) {
    const code = await read(file);
    for (const banned of [/innerHTML|outerHTML|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser|srcdoc/, /\beval\b|new Function|setTimeout\(['"`]/, /XMLHttpRequest|WebSocket|sendBeacon|EventSource|document\.cookie|indexedDB|localStorage|sessionStorage/]) assert.doesNotMatch(code, banned, file);
    if (file !== 'sw.js') assert.doesNotMatch(code, /\bfetch\(/, file);
  }
});

test('no page loads code or styles from another website', async () => {
  for (const page of pages) for (const [, address] of (await read(page)).matchAll(/(?:src|href)="([^"]+)"/g)) assert.doesNotMatch(address, /^(?:[a-z]+:|\/)/i, page + ' ' + address);
  assert.doesNotMatch(await read('app/style.css'), /url\(|@import/);
  for (const icon of JSON.parse(await read('manifest.webmanifest')).icons) await access(new URL(icon.src, root));
});

test('every page has the same strict security policy, the guard comes first, and its files exist', async () => {
  const policy = (html) => html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  const expected = policy(await read('index.html'));
  assert.match(expected, /^default-src 'none'; script-src 'self' file:; style-src 'self' file:; img-src 'self' file: https: data:; connect-src 'self';/);
  assert.match(expected, /require-trusted-types-for 'script'/);
  assert.doesNotMatch(expected, /unsafe|\*|blob:/);
  for (const page of pages) {
    const html = await read(page);
    assert.equal(policy(html), expected, page);
    assert.ok(html.indexOf('Content-Security-Policy') < html.search(/<script|<link/), page);
    assert.equal(html.match(/<script src="([^"]+)"/)[1], 'app/guard.js', page);
    assert.doesNotMatch(html, /<script(?! src=)|<style|\sstyle=|\son[a-z]+=/, page);
    for (const [, path] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) await access(new URL(path, root));
    for (const file of languages) assert.ok(html.includes(file), page + ' ' + file);
  }
});

test('the map library is the official Leaflet 1.9.4, unchanged', async () => {
  const hash = async (path) => createHash('sha256').update(await readFile(new URL(path, root))).digest('base64');
  assert.equal(await hash('lib/leaflet/leaflet.js'), '20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=');
  assert.equal(await hash('lib/leaflet/leaflet.css'), 'p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=');
});

test('every language has the same words, with the same blanks', async () => {
  const { en, ...others } = App.languages;
  const blanks = (text) => (text.match(/\{[a-z]+\}/g) || []).sort().join();
  for (const [code, words] of Object.entries(others)) {
    const forms = new Intl.PluralRules(words.tag).resolvedOptions().pluralCategories;
    for (const form of forms) assert.ok(words.text['count_' + form], code + ' count_' + form);
    for (const [key, text] of Object.entries(en.text)) {
      if (key.startsWith('count_')) continue;
      assert.ok(words.text[key], code + ' is missing ' + key);
      assert.equal(blanks(words.text[key]), blanks(text), code + ' ' + key);
    }
    for (const key of Object.keys(words.text)) assert.ok(en.text[key] || key.startsWith('count_'), code + ' has an extra ' + key);
  }
  for (const id of App.TOPICS) assert.ok(en.text['topic-' + id], id);
  for (const [, key] of (await read('app/public.js')).matchAll(/\b(?:t|sentence|row)\('([a-zA-Z0-9]+)'/g)) assert.ok(en.text[key], 'no English for ' + key);
});

test('a translation nobody has checked says so', () => {
  for (const [code, words] of Object.entries(App.languages)) assert.equal(typeof words.checked, 'boolean', code);
});

test('the sample opens with no mistakes, is marked as made up, and has no real contact details', async () => {
  const window = {};
  for (const file of ['settings.js', 'listings.js']) new Function('window', await read(file))(window);
  const { settings, problems } = App.checkSettings(window.DIRECTORY_SETTINGS);
  assert.deepEqual(problems, []);
  assert.equal(settings.sample, true);
  assert.equal(settings.emergencyNumber, '');
  const { services } = App.checkListings(window.DIRECTORY_LISTINGS, settings, '2027-01-01');
  assert.ok(services.length >= 15);
  for (const topic of settings.topics) assert.ok(services.some((s) => s.shown && s.topics.includes(topic.id)), topic.id);
  // (02) 5550 numbers are listed as kept for fiction in Australia. example.org is set aside for examples.
  const numbers = [...services.flatMap((s) => [s.phone, s.phone2]), ...settings.helplines.map((line) => line.number), settings.interpreterNumber].filter(Boolean);
  for (const number of numbers) assert.match(number, /^\(02\) 5550 0\d{3}$/);
  for (const service of services) {
    assert.match(service.id, /^sample-/);
    assert.match(service.name, /^Sampleton /);
    if (service.website) assert.equal(new URL(service.website).host, 'example.org');
    if (service.email) assert.match(service.email, /@example\.org$/);
  }
});

test('the guides cover every setting and every column', async () => {
  const [settings, columns] = [await read('docs/SETTINGS.md'), await read('docs/SPREADSHEET.md')];
  for (const field of App.SCHEMA) if (field.key) assert.ok(settings.includes('| `' + field.key + '` |'), field.key);
  for (const field of App.LISTING) assert.ok(columns.includes('\n| ' + field.label), field.label);
  for (const file of ['README.md', 'SECURITY.md', 'CONTRIBUTING.md', 'docs/HOSTING.md', 'docs/PRIVACY.md', 'docs/TRANSLATING.md', 'docs/SETTINGS.md', 'docs/SPREADSHEET.md']) {
    const text = await read(file);
    assert.doesNotMatch(text, /\u2014/, file);
    for (const [, path] of text.matchAll(/\]\((?!https?:)([^)#]+)\)/g)) await access(new URL(path, new URL(file, root)));
  }
});

test('the software\'s name is set in one place', async () => {
  for (const file of [...scripts, ...languages, ...pages, 'settings.js', 'listings.js', 'manifest.webmanifest']) if (file !== 'app/product.js') assert.ok(!(await read(file)).includes(App.product.name), file);
});

test('the name is the same everywhere, and always says it lists community services', async () => {
  const { name, what } = App.product;
  const readme = (await read('README.md')).split('\n');
  assert.equal(readme[0], '# ' + name);
  assert.match(readme[2], /directory of local community services/);
  assert.match(what, /local community services/);
  assert.equal(JSON.parse(await read('package.json')).name, name.toLowerCase().replaceAll(' ', '-'));
  for (const file of ['app/public.js', 'app/setup.js', 'app/manage.js']) assert.match(await read(file), /App\.product\.what/, file);
});
