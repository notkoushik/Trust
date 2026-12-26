# Sri Lalitha Maheshwari Ashram

Use Node.js 22 or later with npm. Run `npm ci` and `npm run dev` to build and serve at http://localhost:5173. After source changes, rebuild with `npm run build` and restart with `npm start`.

## Setting up the admin on Vercel

The website works without these steps. `/admin` lists whatever is still missing.

1. In the Vercel project open Storage, then Create Storage, then Blob. Choose **Private** access and connect it to the project. This cannot be changed later, and a public store will not work.
2. In Settings, Environment Variables, add `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Use a unique password of at least 12 characters.
3. Redeploy, then sign in at `/admin`.

These two settings are also the way back in. If that password is forgotten, change `ADMIN_PASSWORD` in Vercel and redeploy.

## Managing the site

- Everything a visitor reads or sees can be changed in `/admin`: text, photos, events, reviews, contact details, menu words, and which parts of the home page show.
- Nothing is public until Publish is pressed. Preview shows unpublished changes at phone, tablet and computer size. Unpublished work is kept on the device it was typed on.
- Tap a photo to mark the spot that stays in view when it is cropped. Main pictures work best at 2000 pixels wide or more. Photographs there get a soft wash of light behind the words.
- Uploading stores a photo at once, even before publishing, and anyone with its address can open it. Only upload photos that may be public.
- Enter event dates in Indian time. An event leaves the website after its date. Remove all reviews or festivals to hide those parts.
- Every publish is kept under Earlier versions and can be brought back. A photo deleted from the library cannot.
- Under People & password, others can be given their own sign-in. Everyone there has full access.
- Until something is published for the first time, the site shows the text in `content.js`. After that, saved text wins and new fields fall back to `content.js`.

## How it works

- `app.js` is the website and the admin's requests. `api/index.js` runs it on Vercel and `server.js` runs it anywhere else.
- `store.js` keeps the saved text, earlier versions, photos and sign-ins: in the private Blob store on Vercel, in a folder on disk elsewhere. `people.js` handles sign-ins.
- `page.js` builds the public pages and `render.js` puts them into the built template. Vercel keeps finished pages close to visitors and clears them on every publish.
- `build.js` runs after Vite. It makes each picture in several sizes, trims the typefaces to the letters in use, and writes `built.json`. If new text needs other letters, `render.js` uses the complete typeface. Uploads get the same sizes from `pictures.js`, named as described in `sizes.js`.
- `site.js` runs the doorway walk, header, dialogs and gallery. `style.css` holds the public design, with the colours at the top. `flow.css` holds all movement.
- `admin.js` and `admin.css` are the admin. `content.js` holds the starting text and the validation.
- `public-site.js`, `slides.js` and `motion.css` are no longer used.

## Operations

- Vercel's free plan includes 2,000 storage writes a month. A photo uses up to five and a publish uses three, so that is roughly 400 photos a month. Its terms limit it to personal or non-commercial use.
- Wrong passwords are held off after eight attempts in ten minutes, counted separately by each running copy of the site. For more, add a rate limit on `/api/login` in Vercel's Firewall.
- Elsewhere, `server.js` listens on port 5173 for this computer only. Set `HOST`, `PORT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ASHRAM_DATA` to configure it, put HTTPS in front, run one copy, and back up the data folder. Without `ADMIN_PASSWORD` it writes a first sign-in to `sign-in.txt` in that folder, which is `.ashram-site` in the user's home by default.
- Run `npm test` with Chrome installed. It uses temporary data and ports 5197 to 5199. `test-store.mjs` stands in for the Blob store.
- Donations go through the trust's listed email and phone. The temple and devotional banners are illustrations. Review contact details, registrations, permission for testimonials and photographs, and event information before public launch.
