# Sri Lalitha Maheshwari Ashram

Use Node.js 22 or later with npm. Run `npm ci` and `npm run dev` to build and serve at http://localhost:5173. After source changes, rebuild with `npm run build` and restart with `npm start`.

## Setting up the admin on Vercel

The website works without these steps. `/admin` lists whatever is still missing.

1. In Supabase, choose Connect, then Transaction pooler, and copy the address. Put the database password in it.
2. In the Vercel project open Settings, Environment Variables. Add that address as `DATABASE_URL`, then `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Use a unique password of at least 12 characters.
3. Redeploy, then sign in at `/admin`. The site makes its own table the first time it is used.

On a computer, copy `.env.example` to `.env` and fill in the same values. Git ignores `.env`. With the same `DATABASE_URL`, publishing there changes what the live website shows.

These two settings are also the way back in. If that password is forgotten, change `ADMIN_PASSWORD` in Vercel and redeploy.

## Managing the site

- `/admin` shows the website beside the editor. Tap any words or photo on it to change them, or pick a part from the menu. The website updates while you type, and a blue ring shows what is being edited.
- Under each changed field is what the website says now, with Undo. Compare switches the view between your changes and what visitors see.
- Nothing is public until Check & publish. It lists every change, before and after, and each can be undone there. Unpublished work is kept on the device it was typed on.
- The button in the corner of the view opens the site to try as a visitor, at phone, tablet and computer size.
- Tap a photo to mark the spot that stays in view when it is cropped. Main pictures work best at 2000 pixels wide or more. Photographs there get a soft wash of light behind the words.
- Uploading stores a photo at once, even before publishing, and anyone with its address can open it. Only upload photos that may be public.
- Each event, spiritual activity and festival can have one or two posters. They are always shown whole, and the layout follows their number and shape. The home page shows the next three events, and leaves that part out when there are none.
- The Donate window shows the Ashram's own UPI code, `public/donation-qr.jpg`, until another is published under Donate window. `npm test` scans it from the screen and fails if it leads to any other account. If the bank issues a new code, replace that file and `account` in `test.mjs`.
- Social media links are at the bottom of every page. Under Social media, paste a link to add an account. `social.js` picks the logo and name from the address. To recognise another network, add it there.
- Enter event dates in Indian time. An event leaves the website after its date. Remove all reviews or festivals to hide those parts.
- Every publish is kept under Earlier versions and can be brought back. A photo deleted from the library cannot.
- Under People & password, others can be given their own sign-in. Everyone there has full access.
- Until something is published for the first time, the site shows the text in `content.js`. After that, saved text wins and new fields fall back to `content.js`.

## How it works

- `app.js` is the website and the admin's requests. `api/index.js` runs it on Vercel and `server.js` runs it anywhere else.
- `store.js` keeps the saved text, earlier versions, photos and sign-ins: in the table `ashram.files` of the database in `DATABASE_URL`, or in a folder on disk without one. `certificate.js` lets it check that it is really talking to Supabase. `people.js` handles sign-ins.
- `page.js` builds the public pages and `render.js` puts them into the built template. Vercel keeps finished pages close to visitors and clears them on every publish.
- `build.js` runs after Vite. It makes each picture in several sizes, trims the typefaces to the letters in use, and writes `built.json`. If new text needs other letters, `render.js` uses the complete typeface. Uploads get the same sizes from `pictures.js`, named as described in `sizes.js`.
- `site.js` runs the doorway walk, header, dialogs and gallery. `style.css` holds the public design, with the colours at the top. `flow.css` holds all movement.
- `admin.js` and `admin.css` are the admin. `areas.js` holds its names, hints and groups. `view.js` is the live website in it: it marks every text before `page.js` builds the page, so it knows which field each part came from without anything extra in the public pages. `changes.js` works out what differs from the published site and how to undo it.
- `content.js` holds the starting text and the validation. A new field there also needs a place on a page, or `npm test` reports that the admin cannot show it.
- `public-site.js`, `slides.js` and `motion.css` are no longer used.

## Operations

- Photos are kept in the database too, so they count towards its size. Supabase's free plan pauses a project that is not used for a while and does not include backups, so check its current limits before launch.
- If the database cannot be reached, Vercel goes on showing the last good pages for up to 30 days. A page it has not kept shows the text in `content.js`.
- `vercel.json` runs the site in Dublin, beside the database. Change `regions` if the database moves.
- The terms of Vercel's free plan limit it to personal or non-commercial use.
- Wrong passwords are held off after eight attempts in ten minutes, counted separately by each running copy of the site. For more, add a rate limit on `/api/login` in Vercel's Firewall.
- Elsewhere, `server.js` listens on port 5173 for this computer only. Set `HOST`, `PORT`, `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ASHRAM_DATA` to configure it, and put HTTPS in front. Without a database, run one copy and back up the data folder. With neither a database nor `ADMIN_PASSWORD` it writes a first sign-in to `sign-in.txt` in that folder, which is `.ashram-site` in the user's home by default.
- Run `npm test` with Chrome installed. It uses temporary data and ports 5194 to 5199, never the database in `.env`. `test-store.mjs` stands in for it.
- Donations go through the trust's listed email and phone. The temple and devotional banners are illustrations. Review contact details, registrations, permission for testimonials and photographs, and event information before public launch.
