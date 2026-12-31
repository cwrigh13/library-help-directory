# Security

## Reporting a problem

If the **Security** tab of this repository shows **Report a vulnerability**, use it. If it doesn't, open an issue that says only that you have found a security problem, with no details, and ask how to send them.

One person maintains this in their own time. There is no promised response time.

## How it is protected

- **No server and no accounts.** There is no database to break into and no password to steal.
- **Text is never treated as code.** Everything in a listing, a spreadsheet or the settings goes on the page as plain text, so a service can't put a script on your website by way of its description. The code has no way to turn text into HTML, and a test fails if someone adds one.
- **A strict content security policy** in every page blocks scripts written into the page and scripts from other websites. Browsers that support Trusted Types also enforce the plain-text rule, inside the map library too.
- **Files are checked, not trusted.** Spreadsheets, `settings.js` and `listings.js` are read field by field, with limits on size and length. Unknown contents are dropped.
- **Links are limited** to `https://`, `http://`, phone numbers and email addresses.
- **One library, included and fixed.** Leaflet 1.9.4 is in `lib/leaflet/`. A test fails if it differs from the official file.
- **The made-up crisis line can't go public.** Once "This is still a test" is off, the sample's numbers and listings don't show, even if someone leaves them in the files.

## What it doesn't protect against

- **Whoever can change your website.** They can change what the directory says, crisis numbers included. Limit who that is.
- **Wrong information.** Nothing here knows whether a phone number is right. Ring it.
- **Someone reading the history or watching the device.** See [docs/PRIVACY.md](docs/PRIVACY.md).
- **Being shown inside another site's page.** Blocking that needs a setting on the web server. See [docs/HOSTING.md](docs/HOSTING.md).

`setup.html` and `listings.html` are public pages. That is safe: they make files on the visitor's own computer and can't change your website.

## Supported versions

The latest version on the `main` branch.
