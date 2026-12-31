// The rules, checked without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
for (const file of readdirSync(new URL('../app/lang/', import.meta.url))) await import('../app/lang/' + file);
await import('../app/core.js');
await import('../app/sheet.js');
const App = globalThis.App;

const base = { libraryName: 'Test', emergencyNumber: '999', languages: ['en', 'ar'], map: 'osm', centre: '10, 20', topics: [{ id: 'food' }, { id: 'violence', safety: true }, { id: 'pets', name: 'Pet care' }] };
const settings = App.checkSettings(base).settings;
const good = { name: 'Pantry', topics: ['food'], phone: '02 5550 0101', checked: '2026-12-01' };
const check = (entry, day = '2026-12-31', set = settings) => App.checkListings([{ ...good, ...entry }], set, day).services[0];
const words = (service) => service.problems.map((p) => p.words).join(' ');

test('good settings have no problems, and bad ones say what is wrong', () => {
  assert.deepEqual(App.checkSettings(base).problems, []);
  assert.equal(App.checkSettings(undefined).settings, null);
  const problems = App.checkSettings({ ...base, emergencyNumber: '', colour: 'red', logo: 'https://elsewhere.example/x.png', leaveLink: 'javascript:alert(1)', hideMonths: 3, topics: [{ id: 'food' }, { id: 'food' }, { id: 'mystery' }] }).problems.join(' ');
  for (const part of [/Emergency number/, /Main colour/, /Pictures on other websites/, /Leave this site/, /bigger number/, /used twice/, /mystery/]) assert.match(problems, part);
});

test('the sample can be tried without an emergency number, but going public needs one', () => {
  assert.deepEqual(App.checkSettings({ ...base, sample: true, emergencyNumber: '', map: 'sample' }).problems, []);
  assert.match(App.checkSettings({ ...base, map: 'sample' }).problems.join(), /only works while/);
});

test('nothing made up can go public, least of all the crisis line', () => {
  const left = { ...base, languages: ['en', 'ar'], libraryName: { en: 'Real Library', ar: 'مكتبة سامبلتون' }, interpreterNumber: '(02) 5550 0111', elsewhereName: 'Big list', elsewhereLink: 'https://example.org/', helplines: [{ name: 'Night line', number: '+61 2 5550 0100' }, { name: 'Real line', number: '1234 5678' }] };
  const { settings: safe, problems } = App.checkSettings(left);
  for (const part of [/Library name.*Arabic/, /Interpreter/, /Help line \+61/, /Its web address/]) assert.match(problems.join('\n'), part);
  assert.deepEqual([safe.helplines.length, safe.interpreterNumber, safe.elsewhereLink], [1, '', '']);
  assert.deepEqual(App.checkSettings({ ...left, sample: true }).problems, []);
  const listing = [{ ...good, id: 'sample-pantry' }];
  assert.equal(App.checkListings(listing, settings, '2026-12-31').services[0].shown, false);
  assert.equal(App.checkListings(listing, { ...settings, sample: true }, '2026-12-31').services[0].shown, true);
});

test('map and directions addresses must be https, with each blank once and after the site name', () => {
  const tiles = (value) => App.checkSettings({ ...base, map: 'custom', tilesCredit: 'x', tiles: value }).settings.tiles;
  assert.equal(tiles('https://maps.example.org/{z}/{x}/{y}.png'), 'https://maps.example.org/{z}/{x}/{y}.png');
  for (const bad of ['http://maps.example.org/{z}/{x}/{y}.png', 'https://{z}.example.org/{x}/{y}.png', 'https://maps.example.org/{z}/{x}.png', 'javascript:{z}{x}{y}']) assert.equal(tiles(bad), '', bad);
});

test('phone numbers dial properly', () => {
  for (const [typed, dialled] of [['(02) 5550 0101', '0255500101'], ['+44 (0)20 7946 0000', '+442079460000'], ['1800 EXAMPLE', '18003926753'], ['02 5550 0101 ext 12', '0255500101'], ['5550 0101 x4', '55500101'], ['000', '000'], ['13 99 99', '139999'], ['Call the desk', ''], ['', ''], ['555-0100 or 555-0101', '']]) assert.equal(App.dial(typed), dialled, typed);
});

test('dates are read the way the library types them, and impossible ones are refused', () => {
  for (const [typed, order, date] of [['3/11/2026', 'dmy', '2026-11-03'], ['3/11/2026', 'mdy', '2026-03-11'], ['2026-11-03', 'dmy', '2026-11-03'], ['3 Nov 2026', 'dmy', '2026-11-03'], ['Nov 3, 2026', 'mdy', '2026-11-03'], ['3rd November 2026', 'dmy', '2026-11-03'], ['31/2/2026', 'dmy', ''], ['11/2026', 'dmy', ''], ['3/11/26', 'dmy', '']]) assert.equal(App.readDate(typed, order), date, typed);
  assert.equal(App.addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(App.addMonths('2025-12-31', 12), '2026-12-31');
});

test('a listing ages: fine, due, warned about, hidden', () => {
  const age = (checked) => {
    const service = check({ checked });
    return [service.age, service.shown];
  };
  assert.deepEqual(age('2026-12-31'), ['ok', true]);
  assert.deepEqual(age('2026-02-15'), ['due', true]);
  assert.deepEqual(age('2026-01-01'), ['due', true]);
  assert.deepEqual(age('2025-12-31'), ['old', true]);
  assert.deepEqual(age('2025-07-01'), ['old', true]);
  assert.deepEqual(age('2025-06-30'), ['hidden', false]);
  assert.deepEqual(age(''), ['none', false]);
  assert.deepEqual(age('2027-01-01'), ['none', false]);
});

test('only the made-up sample stays fresh, so nobody downloads an empty page', () => {
  const list = { savedOn: '2026-12-31', services: [{ ...good, id: 'sample-pantry' }, { ...good, id: 'real', name: 'Real' }] };
  const [sample, real] = App.checkListings(list, { ...settings, sample: true }, '2029-01-01').services;
  assert.equal(sample.shown, true);
  assert.equal(real.shown, false);
});

test('a listing nobody could use, or nobody has checked, is not shown', () => {
  assert.equal(check({}).shown, true);
  assert.equal(check({ name: '' }).shown, false);
  assert.equal(check({ topics: ['nonsense'] }).shown, false);
  assert.equal(check({ phone: '' }).shown, false);
  assert.equal(check({ off: true }).shown, false);
  assert.equal(check({ checked: '31/31/2026' }).shown, false);
});

test('staff are told about likely mistakes', () => {
  assert.match(words(check({ position: '-10, 20' })), /km from the middle/);
  assert.match(words(check({ website: 'not a site' })), /isn't a web address/);
  assert.match(words(check({ topics: ['violence'], address: '1 Example Street', position: '10, 20' })), /address made public/);
  assert.match(words(check({ spoken: ['Klingon'] })), /Klingon/);
  assert.match(words(App.checkListings([good, good], settings, '2026-12-31').services[1]), /same name/);
});

test('website addresses can be typed without https, but nothing except a website is accepted', () => {
  assert.equal(App.readLink('www.example.org/help'), 'https://www.example.org/help');
  for (const bad of ['javascript:alert(1)', 'JavaScript:alert(1)//example.org', ' data:text/html,<script>1</script>', 'vbscript:x', 'file:///etc/passwd', 'https://user:pass@example.org/', '//example.org', 'me@example.org']) assert.equal(App.readLink(bad), '', bad);
});

test('languages are understood by name or code, and named in the reader\'s language', () => {
  assert.deepEqual(check({ spoken: 'Arabic; mandarin, Cantonese; Auslan; Dari; Farsi; NEPALI' }).spoken, ['ar', 'cmn', 'yue', 'asf', 'prs', 'fa', 'ne']);
  for (const code of App.SPOKEN) {
    assert.equal(App.readSpoken(App.spokenName(code, 'en')), code, code);
    for (const lang of Object.keys(App.languages)) assert.ok(App.spokenName(code, lang).length > 1, code + ' ' + lang);
  }
  assert.equal(App.spokenName('cmn', 'zh-Hans'), '普通话');
});

test('search finds the start of words, in any language on offer, whatever the accents', () => {
  const text = App.searchText(check({ description: { en: 'Free groceries', ar: 'مواد غذائية' }, spoken: ['el'] }), settings, 'ar');
  for (const query of ['groc', 'PANTRY', 'pan free', 'hungry', 'greek', 'غذائية', 'الطعام', '']) assert.ok(App.matches(text, query), query);
  for (const query of ['antry', 'pantry zebra']) assert.ok(!App.matches(text, query), query);
  assert.ok(App.matches(App.searchText(check({ description: { 'zh-Hans': '提供免费食品杂货' } }), settings, 'zh-Hans'), '食品'));
  assert.ok(App.matches(App.searchText(check({ name: 'Café Olé' }), settings, 'en'), 'cafe ole'));
});

test('every colour a library could pick ends up readable', () => {
  for (const colour of ['#ffffff', '#ffff00', '#000000', '#7fbfff', '#ff0000', '#0f4c5c']) {
    const colours = App.palette(colour, colour);
    assert.ok(App.contrast(colours.main, '#ffffff') >= 4.5 && App.contrast(colours.main, colours.tint) >= 4.5, colour);
    assert.ok(App.contrast(colours.highlight, colours.onHighlight) >= 4.5, colour);
  }
});

// ---------- Spreadsheets ----------

const load = async (bytes, set = settings, existing = []) => App.toListings(await App.readSheet(new Blob([bytes])), set, existing);

test('a spreadsheet saved here opens here with nothing lost', async () => {
  const services = App.checkListings([{ ...good, description: { en: 'Food & "drink" <b>', ar: 'طعام' }, spoken: ['ar', 'cmn'], position: '10.1, 20.1', cost: 'free', interpreter: true, checkedBy: 'AB', phone: '0491 570 006' }, { name: 'Pets', topics: ['pets'], email: 'a@example.org', checked: '2026-11-03' }], settings, '2026-12-31').services;
  const { items, ignored } = await load(App.toSheet(services, settings));
  const back = App.checkListings(items, settings, '2026-12-31').services;
  assert.deepEqual(back.map(App.plainListing), services.map(App.plainListing));
  assert.deepEqual(ignored, []);
});

test('numbers and dates that a spreadsheet program changed are noticed', async () => {
  const { items } = App.toListings([['Name', 'Topic', 'Phone', 'Last checked'], ['Pantry', 'Food', { number: 255500101 }, { number: 46329 }]], settings, []);
  assert.equal(items[0].checked, '2026-11-03');
  assert.match(items[0].notes[0][1], /0 at the start/);
  const damaged = App.toListings(App.readCsv(new TextEncoder().encode('Name,Topic,Phone\nPantry,Food,6.12956E+10')), settings, []).items[0];
  assert.equal(damaged.phone, undefined);
  assert.match(damaged.notes[0][1], /damaged/);
});

test('csv files: quotes, line breaks, semicolons between columns, and Excel\'s older alphabet', () => {
  const bytes = (text) => new TextEncoder().encode(text);
  assert.deepEqual(App.readCsv(bytes('\ufeffName,Phone\r\n"A ""B"", C","1\n2"\r\n')), [['Name', 'Phone'], ['A "B", C', '1\n2'], ['']]);
  assert.deepEqual(App.readCsv(bytes('Name;Phone\nA;1')), [['Name', 'Phone'], ['A', '1']]);
  assert.equal(App.readCsv(Uint8Array.from([0x4e, 0x2c, 0x43, 0x61, 0x66, 0xe9]))[0][1], 'Café');
});

test('headings used by the Human Services Data Specification are understood', () => {
  const rows = [['name', 'url', 'eligibility_description', 'fees_description', 'assured_date', 'latitude', 'longitude', 'taxonomy_term', 'Extra'], ['Pantry', 'example.org', 'Anyone', 'No cost', '2026-12-01', '10.1', '20.1', 'Food', 'x']];
  const { items, ignored } = App.toListings(rows, settings, []);
  const [service] = App.checkListings(items, settings, '2026-12-31').services;
  assert.deepEqual([service.website, service.who, service.cost, service.checked, service.position, service.topics, service.shown], ['https://example.org/', 'Anyone', 'free', '2026-12-01', [10.1, 20.1], ['food'], true]);
  assert.deepEqual(ignored, ['Extra']);
});

test('files that aren\'t lists of services are refused in plain words', async () => {
  const fail = (bytes, message) => assert.rejects(load(bytes), { message });
  await fail(new TextEncoder().encode('hello there'), 'noHeadings');
  await fail(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0]), 'oldExcel');
  await fail(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]), 'notSheet');
  await assert.rejects(load(Uint8Array.from([0x50, 0x4b, 3, 4, ...new Array(40).fill(0)])));
});

test('typing a real service over a sample one stops it being a sample', () => {
  const existing = [{ id: 'sample-pantry', name: 'Sampleton Pantry' }];
  const read = (name) => App.toListings([['Name', 'ID', 'Topic'], [name, 'sample-pantry', 'Food']], settings, existing).items[0].id;
  assert.equal(read('Sampleton Pantry'), 'sample-pantry');
  assert.equal(read('Real Pantry'), undefined);
});

test('an out-of-date copy of the spreadsheet is noticed', () => {
  const now = App.checkListings([good, { ...good, name: 'Gone' }], settings, '2026-12-31').services;
  const old = App.checkListings([{ ...good, checked: '2026-01-01' }, { ...good, name: 'New' }], settings, '2026-12-31').services;
  const { added, removed, changed, older } = App.compare(now, old);
  assert.deepEqual([added, removed, changed, older].map((list) => list.map((s) => s.name).join()), ['New', 'Gone', 'Pantry', 'Pantry']);
});

// ---------- Hostile listings ----------

test('a hostile listing comes out as harmless text', () => {
  const nasty = '<img src=x onerror=alert(1)>';
  const service = check({ name: nasty, description: { en: nasty, ar: nasty, xx: nasty }, phone: 'tel:1"><script>', email: 'a@b.c" onmouseover="x', website: 'javascript:alert(1)', address: nasty, spoken: [nasty], id: '"><script>', checkedBy: nasty, extra: nasty, position: 'x', cost: nasty, topics: ['food', nasty] });
  assert.equal(service.name, nasty); // kept as the words they are; the page only ever adds text
  assert.deepEqual([service.email, service.website, service.position, service.topics], ['', '', null, ['food']]);
  assert.match(service.id, /^[a-z0-9-]+$/);
  assert.equal(App.dial(service.phone), '');
  assert.equal('extra' in service || 'xx' in service.description, false);
  const file = App.listingsFile([service], '2026-12-31');
  const saved = {};
  new Function('window', file)(saved);
  assert.equal(saved.DIRECTORY_LISTINGS.services[0].name, nasty);
  for (const raw of [null, 5, 'x', [null, 1, 'x', []], { services: 'x' }, JSON.parse('[{"__proto__":{"off":true},"constructor":"x"}]')]) assert.doesNotThrow(() => App.checkListings(raw, settings, '2026-12-31'));
});

test('a small file that unpacks into a huge one is stopped', async () => {
  const { deflateRawSync } = await import('node:zlib');
  const name = Buffer.from('xl/workbook.xml');
  const data = deflateRawSync(Buffer.alloc(60000000, 32));
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(30 + name.length + data.length, 16);
  await assert.rejects(load(Buffer.concat([local, name, data, central, name, end])), { message: 'tooBig' });
});
