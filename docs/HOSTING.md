# Hosting

For whoever looks after the website. This is a folder of static files: HTML, CSS, JavaScript and images. No database, no server-side code, no scheduled jobs, no environment settings.

## Any web server

Copy the folder to a web address served over **https**. You can leave out `tests/`, `docs/`, `package.json` and the `.md` files. All paths are relative, so any folder works.

Keep out the public if you want to: `setup.html` and `listings.html` are public pages like any other. That is safe, because they can't change your website. They only make files for a person to put there. You can also delete them from the website and run them from a folder.

### Headers

Every page already carries a content security policy. These only work when the server sends them, so add them if you can.

```
Content-Security-Policy: frame-ancestors 'self'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

- `frame-ancestors 'self'` stops other sites showing the directory inside their pages. If your own site shows it in a frame from another address, list that address too.
- **Don't use `Referrer-Policy: no-referrer` with OpenStreetMap.** It refuses to send map pictures to pages that don't say where they are.
- Send `Cache-Control: no-cache` for `settings.js`, `listings.js` and `sw.js`, so that a change shows straight away.
- If the server doesn't know the `.webmanifest` file type, set it to `application/manifest+json`.

## GitHub Pages

Free for a public repository. **Everything in a public repository can be read by anyone**, so put nothing in it that you wouldn't put on your website. From [GitHub's instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site):

1. Fork this repository to your own GitHub account.
2. Under the repository name, click **Settings**.
3. In the "Code, planning, and automation" section of the sidebar, click **Pages**.
4. Under "Build and deployment", under "Source", select **Deploy from a branch**.
5. Choose the `main` branch and the root folder, then click **Save**.

GitHub says a change can take up to 10 minutes to show.

To replace `settings.js` or `listings.js`, open the front page of your fork, choose **Add file**, then **Upload files**, and drop the new file in. [GitHub's page on uploading](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) has the steps. Open the file there afterwards and check the date near the top of `listings.js` is today's.

Keep the empty file called `.nojekyll`. It tells GitHub to publish the files as they are.

GitHub Pages can't send the headers above.

## The map

| Choice | Cost | What to know |
| --- | --- | --- |
| OpenStreetMap | Free | Run by volunteers, with [rules on use](https://operations.osmfoundation.org/policies/tiles/). They suit a small local site and come with no promise of service. A busy site should use a paid provider. Doesn't draw when the page is opened from a folder |
| Another map provider | Varies | Type its picture address and credit line on `setup.html`. If the address has a key in it, anyone can read that key, so limit it to your website in the provider's settings |
| No map | Free | Listings still show addresses and Directions |

The picture address can be changed on `setup.html` at any time, with no change to the code.

## Working offline

After a first visit over https, the browser keeps a copy of the pages and the listings and uses it when there is no connection. It asks your website first every time, so a change reaches people on their next visit. Pictures of the map from another provider are never kept.

## Updating

Replace every file except `settings.js`, `listings.js` and your own pictures in `images/`. Then open `setup.html` and `listings.html` and look for new warnings.

## Removing it

Delete the folder. There is nothing else. Copies in people's browsers stay until they clear them.
