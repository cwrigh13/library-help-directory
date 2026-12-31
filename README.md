# Library Help Directory

A free directory of local community services that any library can run on its own website. It helps people find food, housing, legal advice, crisis support and whatever else is near them. It isn't a guide to using the library.

There is no contract, no licence fee, no sign-up, no database and no server to run.

Customers use it on their phone or a library computer, in their own language. Staff keep it right with a form or a spreadsheet, and the software hides anything nobody has checked for too long.

The library, the services and the phone numbers that come with it are made up. They are marked as made up on every page.

## What customers can do

- Search in everyday words ("hungry" finds Food), or choose a topic.
- Find services that speak their language.
- See services on a map, and get directions.
- Take the details with them: printed, or on their phone with a QR code.
- Leave in a hurry. One button blanks the page and opens an ordinary website, and the Back button doesn't return. Topics you mark as risky show it again, next to the results.
- Use it in seven languages. **Only the English has been checked. The other six are machine drafts, and the page says so.**

## What staff can do

- Set everything on one form: name, logo, colours, languages, crisis numbers, topics and map.
- Add and change services in the browser, or in Excel, LibreOffice or Google Sheets.
- See at a glance which listings are due for a check, out of date or broken, and print a call sheet to ring them from.

## What it can't do

Read this before you choose it.

- **It doesn't check services for you.** Someone has to ring them. If nobody does, listings get a warning after 12 months and disappear after 18. You can change both.
- **There are no staff logins.** One person at a time makes changes and puts a file on your website. If two people work from different copies, the second one replaces the first. The listings page warns you when a spreadsheet is older than what you have.
- **It doesn't count visitors or searches.** That is on purpose. Your web server may keep its own logs.
- **It doesn't make referrals or bookings, and it isn't a case management system.** If several agencies need to share and edit one directory, look at software built on [Open Referral](https://openreferral.org/) instead.
- **It won't put pins on the map by itself.** You press the map, or type the position.

## Set it up

Allow an afternoon, plus the time it takes to ring your services. You don't install anything.

### 1. Try it on your own computer

1. On this page, press the green **Code** button, then **Download ZIP**. Unzip it.
2. Double-click `index.html`. This is what customers see, with the made-up library in it.

### 2. Make it yours

1. Double-click `setup.html`.
2. Change the library's name and the other words. Choose your languages. Anything still in the sample's name is listed when you save.
3. Under **Urgent help**, put in your emergency number and your real crisis lines, and remove the made-up one. **Ring every number before you publish it.**
4. Under **Map**, choose a background. OpenStreetMap needs no account, but it only draws once the page is on a website. Until then you can type positions.
5. Leave "This is still a test" ticked for now, and press **Save settings file**.
6. A file called `settings.js` is now in your downloads. Put it in the folder, in place of the one there. The name must be exactly `settings.js`.
7. For a logo, put the picture in the `images` folder and type its path on the form, such as `images/our-logo.svg`.

### 3. Put in your services

1. Double-click `listings.html` and press **Remove the 20 samples**.
2. Press **Add a service** for a few, or **Save as a spreadsheet**, fill that in, and use **Open a spreadsheet** to bring it back. [docs/SPREADSHEET.md](docs/SPREADSHEET.md) explains each column.
3. Fix whatever is under **Can't show until fixed**.
4. Press **Save listings file**, and put `listings.js` in the folder in place of the one there.

For family and domestic violence services, ask before you publish an address. Some keep theirs private for safety.

### 4. Put it on the web

Give the whole folder to whoever runs your website, with [docs/HOSTING.md](docs/HOSTING.md). Tell them it is static files, with no database and nothing to install. If you have nobody, that page also explains GitHub Pages, which is free.

### 5. Before you open it to the public

- Look at it on a phone. Ring the numbers from the page.
- Have a fluent speaker read each language you offer, then tick it under **Languages a native speaker has checked for you**.
- Read [docs/PRIVACY.md](docs/PRIVACY.md) with whoever looks after privacy where you work.
- Open `setup.html`, untick **This is still a test**, save, and replace `settings.js`. It won't save while any of the made-up library is left, or without an emergency number.

## Keeping it right

Once a month, open `listings.html` on your website.

1. **Need attention** lists what is due, oldest first. **Print a call sheet** puts it on paper.
2. Ring each service. If nothing has changed, press **Checked today**. If something has, press **Edit**, and change the Last checked date too.
3. Press **Save listings file**, and put `listings.js` on your website in place of the old one.

Nothing changes for the public until step 3.

If you prefer the spreadsheet, press **Save as a spreadsheet** first, so you start from what is on the website and not last month's copy.

## On library computers

Add `?shared` to the address, such as `https://help.yourlibrary.example/?shared`. The page goes back to the start after three minutes without use.

## Cost

The software is free and stays free under the [MIT licence](LICENSE). Use it, change it, rename it, share it. You still pay for your own web hosting and staff time. Nobody is contracted to support it.

## For developers

Plain HTML, CSS and JavaScript. No framework and no build step. The one library, [Leaflet](https://leafletjs.com/) for the map, is included.

```
npm start     # serves the folder at http://localhost:8000/
npm test      # needs Node.js 20 or later, installs nothing
```

## More

- [Every setting explained](docs/SETTINGS.md)
- [The spreadsheet, column by column](docs/SPREADSHEET.md)
- [Hosting](docs/HOSTING.md)
- [Privacy](docs/PRIVACY.md)
- [Adding or checking a language](docs/TRANSLATING.md)
- [Security](SECURITY.md)
- [Contributing](CONTRIBUTING.md)

## Author

Created by [Court Laszlo Wright](https://www.cwrigh13.com/). This is an independent project. No library or council runs it or endorses it.
