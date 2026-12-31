# Contributing

Librarians, community workers, translators and developers are all welcome. You don't need to write code: a clear issue about what confused a customer is useful. **Checking a translation is the most useful thing a native speaker can do.** See [docs/TRANSLATING.md](docs/TRANSLATING.md).

## Ground rules

These are what the project is for, so a change that breaks one won't go in.

1. No accounts, no tracking, and nothing sent anywhere about what people look for.
2. Only the map background may come from another website, and only when the library chooses it.
3. No build step. The files in the repository are the files on the web.
4. Text goes on the page with `App.h()`, never as HTML.
5. Everything that comes with it is made up and marked as made up. No real phone number goes in the sample.
6. It works with a keyboard, at 320 pixels wide, and with text at 4.5 to 1 contrast or better.
7. A translation nobody has checked says so.

## Making a change

1. Fork the repository and make a branch.
2. Run `npm start` and open http://localhost:8000/.
3. Run `npm test`. Browsers keep a copy for offline use, so reload twice if a change doesn't show.
4. Open a pull request that says what a customer or librarian will notice, and which browsers you tried.

## Where things are

| File | What it does |
| --- | --- |
| `settings.js`, `listings.js` | Everything a library changes |
| `index.html`, `app/public.js` | What customers use |
| `setup.html`, `app/setup.js` | The form that writes `settings.js` |
| `listings.html`, `app/manage.js` | The page that checks listings and writes `listings.js` |
| `app/core.js` | The rules: cleaning text, checking settings and listings, ages, search. No page access |
| `app/sheet.js` | Reading and writing spreadsheets |
| `app/ui.js`, `app/map.js`, `app/qr.js` | Building the page safely, the map, QR codes |
| `app/guard.js` | Loads first. Stops anything turning text into code |
| `app/lang/` | One file per language |
| `sw.js` | Working offline |
| `tests/` | Checks |

A new setting goes in the `SCHEMA` list in `app/core.js`, and a new field for services in `LISTING`. That one entry adds it to the checking, the form and, for a service, the spreadsheet.

## Changing the name

The software's name, and the few words that say what it is, are set in `app/product.js`. The pages read them from there, and a test fails if it is written into any other app file. It is also the heading of `README.md`, `name` in `package.json`, and part of the repository's address in both of those files.

## Conduct

Be decent. Criticise the work, not the person. Anything abusive is removed.

## Licence

Contributions are made under the [MIT licence](LICENSE).
