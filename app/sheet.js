// Reads and writes spreadsheets on the staff member's own computer: .xlsx in and out, and
// .csv in. A spreadsheet is somebody else's file, so nothing in it is trusted: only the
// text of the cells is taken, and App.checkListings cleans every cell afterwards.
(function (root) {
  'use strict';
  const App = (root.App = root.App || {});
  const MAX_FILE = 8000000;
  const MAX_PART = 40000000;
  const MAX_ROWS = 5000;
  const MAX_COLUMNS = 200;

  // ---------- Zip, which is what an .xlsx file is ----------

  function crc32(bytes) {
    let crc = -1;
    for (const byte of bytes) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return ~crc >>> 0;
  }

  function zip(files) {
    const pieces = [];
    const index = [];
    let at = 0;
    for (const [name, text] of files) {
      const data = new TextEncoder().encode(text);
      const path = new TextEncoder().encode(name);
      // Signature, version, UTF-8 names, no compression, a fixed date (1 Jan 2000), check, sizes.
      const check = crc32(data);
      const pack = (signature, before) => {
        const bytes = new DataView(new ArrayBuffer(before ? 46 : 30));
        let p = 0;
        const u16 = (n) => (bytes.setUint16(p, n, true), (p += 2));
        const u32 = (n) => (bytes.setUint32(p, n, true), (p += 4));
        u32(signature);
        if (before) u16(20);
        u16(20); u16(0x0800); u16(0); u16(0); u16(0x2821);
        u32(check); u32(data.length); u32(data.length); u16(path.length); u16(0);
        if (before) { u16(0); u16(0); u16(0); u32(0); u32(at); }
        return new Uint8Array(bytes.buffer);
      };
      index.push(pack(0x02014b50, true), path);
      const local = pack(0x04034b50, false);
      pieces.push(local, path, data);
      at += local.length + path.length + data.length;
    }
    const size = index.reduce((sum, piece) => sum + piece.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, size, true);
    end.setUint32(16, at, true);
    const all = [...pieces, ...index, new Uint8Array(end.buffer)];
    const out = new Uint8Array(all.reduce((sum, piece) => sum + piece.length, 0));
    let p = 0;
    for (const piece of all) {
      out.set(piece, p);
      p += piece.length;
    }
    return out;
  }

  async function inflate(bytes) {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      // A small file can be made to unpack into a huge one.
      if (size > MAX_PART) {
        reader.cancel().catch(() => {});
        throw new Error('tooBig');
      }
      chunks.push(value);
    }
    const out = new Uint8Array(size);
    let p = 0;
    for (const chunk of chunks) {
      out.set(chunk, p);
      p += chunk.length;
    }
    return out;
  }

  function unzip(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = bytes.length - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('notSheet');
    const parts = new Map();
    let p = view.getUint32(end + 16, true);
    for (let n = view.getUint16(end + 10, true); n > 0; n--) {
      if (view.getUint32(p, true) !== 0x02014b50) throw new Error('notSheet');
      const nameLength = view.getUint16(p + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLength));
      parts.set(name.replace(/^\//, ''), { method: view.getUint16(p + 10, true), size: view.getUint32(p + 20, true), at: view.getUint32(p + 42, true) });
      p += 46 + nameLength + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    }
    return async (name) => {
      const part = parts.get(name);
      if (!part) return '';
      const start = part.at + 30 + view.getUint16(part.at + 26, true) + view.getUint16(part.at + 28, true);
      const data = bytes.subarray(start, start + part.size);
      if (part.method !== 0 && part.method !== 8) throw new Error('notSheet');
      return new TextDecoder().decode(part.method === 8 ? await inflate(data) : data);
    };
  }

  // ---------- The small part of the .xlsx format that holds cell text ----------

  const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const decode = (text) => text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w+));/gi, (all, hex, dec, name) => {
    if (name) return ENTITIES[name] || all;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
  const encode = (text) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const attribute = (tag, name) => {
    const m = tag.match(new RegExp('(?:^|\\s)' + name + '="([^"]*)"'));
    return m ? decode(m[1]) : '';
  };
  // All the <t> text inside a cell or shared string, leaving out phonetic guides.
  const textIn = (xml) => [...xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([^<]*)<\/(?:\w+:)?t>/g)].map((m) => decode(m[1])).join('');

  const columnNumber = (letters) => [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1;
  function columnLetters(n) {
    let out = '';
    for (n += 1; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
    return out;
  }

  // Cells come back as text, or as { number } where the spreadsheet stored a number.
  async function readXlsx(bytes) {
    const part = unzip(bytes);
    const book = await part('xl/workbook.xml');
    if (!book) throw new Error('notSheet');
    const sheets = [...book.matchAll(/<(?:\w+:)?sheet\s[^>]*>/g)].map((m) => ({ name: attribute(m[0], 'name'), id: attribute(m[0], '(?:\\w+:)?id') }));
    const wanted = sheets.find((s) => /^listings$/i.test(s.name)) || sheets[0];
    let path = 'xl/worksheets/sheet1.xml';
    for (const [tag] of (await part('xl/_rels/workbook.xml.rels')).matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)) {
      if (wanted && attribute(tag, 'Id') === wanted.id) path = attribute(tag, 'Target').replace(/^\//, '').replace(/^(?!xl\/)/, 'xl/');
    }
    const strings = [...(await part('xl/sharedStrings.xml')).matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>|<(?:\w+:)?si\/>/g)].map((m) => textIn(m[1] || ''));
    const sheet = await part(path);
    if (!sheet) throw new Error('notSheet');
    const from1904 = /<(?:\w+:)?workbookPr\s[^>]*date1904="(?:1|true)"/.test(book);
    const rows = [];
    for (const row of sheet.matchAll(/<(?:\w+:)?row\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
      if (rows.length >= MAX_ROWS) break;
      const cells = [];
      let next = 0;
      for (const cell of row[2].matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const letters = (attribute(cell[1], 'r').match(/^[A-Z]{1,3}/) || [])[0];
        const at = letters ? columnNumber(letters) : next;
        next = at + 1;
        if (at >= MAX_COLUMNS) continue;
        const type = attribute(cell[1], 't');
        const value = decode(((cell[2] || '').match(/<(?:\w+:)?v(?:\s[^>]*)?>([^<]*)</) || [])[1] || '');
        if (type === 's') cells[at] = strings[Number(value)] || '';
        else if (type === 'inlineStr') cells[at] = textIn(cell[2] || '');
        else if (type === 'str' || type === 'd') cells[at] = value;
        else if (type === 'b') cells[at] = value === '1' ? 'yes' : 'no';
        else if (type === 'e') cells[at] = '';
        else cells[at] = value === '' ? '' : { number: Number(value), from1904 };
      }
      rows.push(Array.from(cells, (value) => (value === undefined ? '' : value)));
    }
    return rows;
  }

  function sheetXml(rows, widths) {
    const cell = (text, column, row) => (text === '' ? '' : '<c r="' + columnLetters(column) + (row + 1) + '" s="' + (row ? 1 : 2) + '" t="inlineStr"><is><t xml:space="preserve">' + encode(text) + '</t></is></c>');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>' +
      // Style 1 is "text", for whole columns, so a spreadsheet program keeps the 0 at the start of a phone number.
      '<cols>' + widths.map((width, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + width + '" style="1" customWidth="1"/>').join('') + '</cols>' +
      '<sheetData>' + rows.map((row, y) => '<row r="' + (y + 1) + '">' + row.map((text, x) => cell(text, x, y)).join('') + '</row>').join('') + '</sheetData></worksheet>';
  }

  // sheets: [{ name, rows, widths }], where every cell is text. Text can't run as a formula.
  function writeXlsx(sheets) {
    const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const links = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const packages = 'http://schemas.openxmlformats.org/package/2006/';
    const start = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const kind = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    return zip([
      ['[Content_Types].xml', start + '<Types xmlns="' + packages + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + kind + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + kind + 'styles+xml"/>' + sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + kind + 'worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', start + '<Relationships xmlns="' + packages + 'relationships"><Relationship Id="rId1" Type="' + links + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', start + '<workbook xmlns="' + main + '" xmlns:r="' + links + '"><sheets>' + sheets.map((s, i) => '<sheet name="' + encode(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', start + '<Relationships xmlns="' + packages + 'relationships">' + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + links + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + links + '/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', start + '<styleSheet xmlns="' + main + '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
      ...sheets.map((s, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s.rows, s.widths)]),
    ]);
  }

  // ---------- .csv ----------

  function readCsv(bytes) {
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      // Excel's plain "CSV" choice uses an older alphabet that loses many languages.
      text = new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'windows-1252').decode(bytes);
    }
    text = text.replace(/^\ufeff/, '');
    const first = text.split(/\r?\n/, 1)[0];
    const mark = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = [[]];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length && rows.length <= MAX_ROWS; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') cell += text[++i];
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"' && cell === '') quoted = true;
      else if (c === mark || c === '\n') {
        rows[rows.length - 1].push(cell.replace(/\r$/, ''));
        cell = '';
        if (c === '\n') rows.push([]);
      } else cell += c;
    }
    rows[rows.length - 1].push(cell);
    return rows;
  }

  // ---------- Between rows and listings ----------

  // The columns, in order: one Description column for each language on offer.
  function columns(settings) {
    const out = [];
    for (const field of App.LISTING) {
      if (field.type === 'words') settings.languages.forEach((code, i) => out.push({ field, code, label: i ? field.label + ' (' + App.languages[code].english + ')' : field.label }));
      else out.push({ field, label: field.label });
    }
    return out;
  }

  function heading(text, settings) {
    const m = String(text).match(/^\s*(.*?)\s*\(([^)]+)\)\s*$/);
    const find = (words) => {
      const key = App.plainKey(words);
      return App.LISTING.find((f) => App.plainKey(f.label) === key || f.key.toLowerCase() === key) || App.LISTING.find((f) => f.also.includes(key));
    };
    if (m) {
      const field = find(m[1]);
      const code = Object.keys(App.languages).find((c) => [c, App.languages[c].english, App.languages[c].name].some((name) => App.plainKey(name) === App.plainKey(m[2])));
      if (field && field.type === 'words') return code ? { field, code } : null;
      return field ? { field } : null;
    }
    const field = find(text);
    return field ? { field, code: settings.languages[0] } : null;
  }

  const serialDate = (cell) => new Date(Date.UTC(1899, 11, 30 + (cell.from1904 ? 1462 : 0)) + Math.floor(cell.number) * 86400000).toISOString().slice(0, 10);

  // Rows from a spreadsheet, as raw listings for App.checkListings. existing is the list now
  // on the site, used to keep each service's ID when the ID column is missing.
  function toListings(rows, settings, existing) {
    const start = rows.findIndex((row) => {
      const found = row.map((cell) => (typeof cell === 'string' && cell.trim() ? heading(cell, settings) : null)).filter(Boolean);
      return found.length >= 2 && found.some((f) => f.field.key === 'name');
    });
    if (start < 0) throw new Error('noHeadings');
    const heads = rows[start].map((cell) => (typeof cell === 'string' && cell.trim() ? heading(cell, settings) : null));
    const ignored = rows[start].filter((cell, i) => typeof cell === 'string' && cell.trim() && !heads[i] && !['latitude', 'longitude'].includes(App.plainKey(cell)));
    const lat = rows[start].findIndex((cell) => App.plainKey(String(cell)) === 'latitude');
    const lng = rows[start].findIndex((cell) => App.plainKey(String(cell)) === 'longitude');
    const byName = new Map((existing || []).map((service) => [App.plainKey(service.name), service]));
    const byId = new Map((existing || []).map((service) => [service.id, service]));
    const plain = (cell) => (cell && typeof cell === 'object' ? String(cell.number) : cell === undefined ? '' : cell);
    const out = [];
    for (const row of rows.slice(start + 1)) {
      if (!row.some((cell) => String(plain(cell)).trim())) continue;
      const item = { notes: [] };
      row.forEach((cell, i) => {
        const head = heads[i];
        if (!head || cell === '') return;
        const { field, code } = head;
        const number = typeof cell === 'object';
        if (field.type === 'words') item[field.key] = { ...item[field.key], [code]: plain(cell) };
        else if (item[field.key]) return; // the first of two matching columns wins
        else if (field.type === 'date' && number) item[field.key] = cell.number > 20000 && cell.number < 90000 ? serialDate(cell) : plain(cell);
        else item[field.key] = plain(cell);
        if (field.type === 'phone' && number) item.notes.push(['look', field.label + ' ' + plain(cell) + ' was stored as a number, so a 0 at the start may be missing. Check it.']);
        // Excel writes a long number as 6.12956E+10 in a .csv file, and the rest of it is gone.
        if (field.type === 'phone' && /^\d(?:\.\d+)?E\+\d+$/i.test(plain(cell))) {
          item.notes.push(['look', field.label + ' was damaged by the spreadsheet program, so it is left out. Type it again.']);
          delete item[field.key];
        }
      });
      if (!item.position && lat >= 0 && lng >= 0 && plain(row[lat] || '') !== '') item.position = plain(row[lat]) + ', ' + plain(row[lng] || '');
      // A made-up listing typed over with a real one stops being a sample.
      const was = byId.get(item.id);
      if (item.id && item.id.startsWith('sample-') && was && App.plainKey(was.name) !== App.plainKey(item.name || '')) delete item.id;
      if (!item.id && byName.has(App.plainKey(item.name || ''))) item.id = byName.get(App.plainKey(item.name)).id;
      out.push(item);
    }
    return { items: out, ignored };
  }

  async function readSheet(file) {
    if (file.size > MAX_FILE) throw new Error('tooBig');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      if (typeof DecompressionStream === 'undefined') throw new Error('oldBrowser');
      return readXlsx(bytes);
    }
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('oldExcel');
    if (bytes.slice(0, 1000).includes(0) && !(bytes[0] === 0xff && bytes[1] === 0xfe)) throw new Error('notSheet');
    return readCsv(bytes);
  }

  // The listings as a workbook, with a second sheet that says how to fill in the first.
  function toSheet(services, settings) {
    const cols = columns(settings);
    const topics = settings.topics.map((topic) => App.topicName(topic, 'en', settings) || topic.id);
    const names = Object.fromEntries(settings.topics.map((topic, i) => [topic.id, topics[i]]));
    const show = (service, { field, code }) => {
      const value = service[field.key];
      switch (field.type) {
        case 'topics': return value.map((id) => names[id]).join('; ');
        case 'spoken': return value.map((c) => App.spokenName(c, 'en')).join('; ');
        case 'words': return typeof value === 'string' ? (code === settings.languages[0] ? value : '') : value[code] || '';
        case 'position': return value ? value.join(', ') : '';
        case 'cost': return value ? App.COSTS.find((c) => c[0] === value)[1] : '';
        case 'yes': return value ? 'Yes' : '';
        default: return value || '';
      }
    };
    const width = ({ field }) => (field.type === 'words' ? 50 : field.max > 100 ? 32 : 18);
    const help = [['Column', 'What to put in it']];
    for (const col of cols) help.push([col.label, col.code && col.code !== settings.languages[0] ? 'The description in ' + App.languages[col.code].english + '. Leave empty to show the ' + App.languages[settings.languages[0]].english + ' one' : col.field.hint]);
    help.push(['', ''], ['Needed', 'A listing shows only when it has a name, a topic, a way to reach it and a Last checked date.'], ['Dates', settings.dateOrder === 'mdy' ? '11/3/2026 is read as November 3. You can also type 2026-11-03.' : '3/11/2026 is read as 3 November. You can also type 2026-11-03.'], ['', ''], ['Topics', 'Your topics are:'], ...topics.map((name) => ['', name]));
    return writeXlsx([
      { name: 'Listings', rows: [cols.map((c) => c.label), ...services.map((service) => cols.map((col) => String(show(service, col))))], widths: cols.map(width) },
      { name: 'How to fill this in', rows: help, widths: [26, 90] },
    ]);
  }

  Object.assign(App, { readSheet, readXlsx, readCsv, writeXlsx, toListings, toSheet, sheetColumns: columns });
})(globalThis);
