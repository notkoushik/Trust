# Sri Lalitha Maheshwari Ashram

Use Node.js 26 with npm. Run `npm ci` and `npm run dev` to build and serve at http://localhost:5173. After source changes, rebuild with `npm run build` and restart with `npm start`. The site needs the Node server for public content and administration.

## Managing the site

1. Open http://localhost:5173/admin. On first startup the server writes a random password in `.ashram-site/initial-password.txt` under the server user's home directory.
2. In Password settings, change it to a unique password of at least 12 characters. Changing it removes the initial password file and ends other sessions.
3. Edit any section. Use Replace image to upload or Choose existing to reuse a picture. The first homepage slide is the picture in the temple doorway, the second opens Spiritual Activities and the third opens Seva. They work best as wide artwork around 2.35 to 1 with the main subject about 70% of the way across. The founder portrait is printed in one warm ink automatically, so upload a normal colour photo.
4. Publish changes, then refresh the public site. Unsaved text remains in the tab. Uploads are stored immediately and can be reused. Removing an item from a page leaves its file in the library. Only upload images suitable for public access.
5. Enter event dates in local Indian time. Past dates are hidden from the public calendar. Remove all reviews or festivals to hide those sections.
6. Until something is published for the first time, the site shows the text in `content.js`. After that, saved text always wins and new fields fall back to `content.js`.

## How the pages are built

- `page.js` builds the HTML and `render.js` puts it into the built `index.html`. The server sends finished pages, and the browser only builds them if the server did not.
- `build.js` runs after Vite and uses `pictures.js` to make each picture in several sizes, listed in `dist/pictures.json`, so phones download small copies. The server does the same for every upload. Keep originals large; the build does the shrinking.
- `site.js` runs the doorway walk, header, dialogs and gallery. `style.css` holds the whole public design, with the colours at the top.
- `flow.css` holds all movement: things open, light up or are drawn. Remove its link from `index.html` and the site is complete but still. Visitors whose device asks for reduced motion get the still version automatically.
- `admin.js` and `admin.css` are the editor. `content.js` holds the starting text and the validation.
- `public-site.js`, `slides.js` and `motion.css` are no longer used.

## Publishing on Vercel

- `vercel.json` holds every setting. Import the repository root `/` in Vercel and leave the settings as they are.
- Vercel runs `npm run build:static`, which writes the four public pages as finished files in `static/` and trims the typefaces to the letters the pages use. Each push to the main branch publishes again.
- Vercel cannot keep the SQLite database or uploaded images, so there is no `/admin` there. Edit the text in `content.js`, add pictures to `public/`, then push. Past events drop off at the next publish.
- To let the trust edit the site themselves, run `server.js` on a host with a persistent disk, as described below.

## Operations

- The server defaults to loopback on port 5173. Use HOST and PORT to configure it. For public hosting use HTTPS with a reverse proxy preserving the original Host header. Use one persistent Node instance. Keep the data directory private and outside the web root.
- Set ASHRAM_DATA to an absolute persistent folder or keep the default user directory above. Back up the entire folder including the SQLite database and images with the service stopped. The database contains the password hash. A fresh data folder starts with seed content and a new password.
- Run `npm test` with Chrome installed to exercise the public pages and admin in a separate temporary data directory on port 5198.
- Donations go through the trust's listed email and phone. The temple and devotional banners are illustrations. Review the trust's contact details, registrations, permission for testimonials and photographs, and event information before public launch.

