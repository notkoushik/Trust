# Sri Lalitha Maheshwari Ashram

Use Node.js 26 with npm. Run `npm ci` and `npm run dev` to build and serve at http://localhost:5173. After source changes, rebuild with `npm run build` and restart with `npm start`. The site needs the Node server for public content and administration.

## Managing the site

1. Open http://localhost:5173/admin. On first startup the server writes a random password in `.ashram-site/initial-password.txt` under the server user's home directory.
2. In Password settings, change it to a unique password of at least 12 characters. Changing it removes the initial password file and ends other sessions.
3. Edit any section. Use Replace image to upload or Choose existing to reuse a picture. The homepage works best with wide artwork around 2.35 to 1 and the main subject on the right. Portraits display at their natural aspect ratio.
4. Publish changes, then refresh the public site. Unsaved text remains in the tab. Uploads are stored immediately and can be reused. Removing an item from a page leaves its file in the library. Only upload images suitable for public access.
5. Enter event dates in local Indian time. Past dates are hidden from the public calendar. Remove all reviews to hide that section.

## Operations

- The server defaults to loopback on port 5173. Use HOST and PORT to configure it. For public hosting use HTTPS with a reverse proxy preserving the original Host header. Use one persistent Node instance. Keep the data directory private and outside the web root.
- Set ASHRAM_DATA to an absolute persistent folder or keep the default user directory above. Back up the entire folder including the SQLite database and images with the service stopped. The database contains the password hash. A fresh data folder starts with seed content and a new password.
- Run `npm test` with Chrome installed to exercise the public pages and admin in a separate temporary data directory on port 5198.
- Donations go through the trust's listed email and phone. The temple and devotional banners are illustrations. Review the trust's contact details, permission for testimonials and photographs, and event information before public launch.

