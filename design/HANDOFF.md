# NBD Visions: site rebuild handoff

Written at the end of a cloud design session, so a new session (for example a local one on the owner's Mac) can continue without the chat history.

## Status
- The live site on `main` is unchanged (old dark/gold slideshow).
- Seven design rounds were shown as mockups. The owner chose the **free-hand direction** ("the colour comes from the photos, day to night").
- Nothing of the new site is built yet. The owner asked to see mockups first and to add the GoaLand album before the site goes up.

## The chosen design
Open `design/mockups/home.html` and `design/mockups/category-events.html` in a browser. They are static mockups that read photos from `img/`. They respond to width (container queries), so narrow the window to see the phone layout.

- **Idea:** no single brand colour. Each section takes a matte background tint from its own photos, and the page moves from day to night and back. Sections melt into each other with a soft vertical gradient.
- **Palette:** sand `#EADFCB` (day parties), aubergine `#2A1A2C` (night shows), warm black `#14110F` (street), sage `#CDD0B8` (business), peach `#EFD3BF` (family), paper `#F4EEE4` (services, about), dusk `#35211D` (contact). Client galleries use the event's own tint (Room48: club blue-black `#0F111A`).
- **Type:** Frank Ruhl Libre 400 for headings (large), Heebo 300/400/500 for text. Hebrew, RTL, no negative letter-spacing.
- **Photos:** always at their real aspect ratio, never cropped to squares. One large lead photo per category plus one or two smaller ones. Category pages use justified rows.
- **Chrome:** text links with a 1px underline instead of filled buttons. No cards, no rounded corners, no shadows, no icons.
- **Client gallery page** (mocked on the canvas only, because its sample photos are from a private party): "← לאתר של נדב", event title, photo count and date, tabs "תמונות ערוכות" / "כל התמונות", download-all, 3-column grid (2 on phones) with a download link per photo, footer CTA "צולם ע״י נדב בן דוד — אהבתם את התמונות? בואו נדבר על האירוע הבא שלכם" with WhatsApp, Instagram and portfolio links.

## Decisions already made by the owner
- Static site on Cloudflare Pages, planned domain nbdvisions.com (not bought yet).
- Categories: מסיבות ואירועים (`/events`), עסקים, כנסים ותדמית (`/business`), פורטרטים ורחוב (`/street`), משפחות (`/family`).
- "מה מקבלים כשמזמינים אותי": three full-width rows with 1px dividers. Items: תמונות ערוכות ומוכנות, תיאום מלא מראש, גיבוי כפול לחומרים.
- Hero: one photo.
- Galleries live in the repo. During an event and for a month after, all photos stay; afterwards only selected ones.
- Contact: WhatsApp https://wa.me/972542233091, phone 054-2233091, Instagram @nbd_visions, email nadavbd1@gmail.com.
- Rejected directions, do not revisit: plain dark, plain light, red colour blocks, watercolour blotches, single-colour glows (red, wine, olive, ink), the contact-sheet hero.

## What is left to build
1. Build script (Node + sharp): pages from JSON content, WebP variants with srcset, a 1200x630 OG image per page under 300 KB. OG tags must be in the static HTML because WhatsApp does not run JS.
2. Content structure so a new gallery or series takes about two minutes and no design code: one JSON entry plus a folder of photos. Compute each series' background tint from its lead photo, with an optional manual override.
3. Home, the four category pages, and the gallery template at `/g/<slug>` with a short redirect (for example `/room48`).
4. Port the existing Room48 gallery (repo `room48-hanukkah`: manifest, lightbox with download, ZIP parts) as the first client gallery: noindex and unlisted.
5. `_headers` and `_redirects` for Cloudflare Pages; lazy loading; a clean mobile lightbox.
6. Remove `js/contact-form.js` (cannot work on a static site). Update `CLAUDE.md` and `README.md`, which still describe the old dark/gold design and Netlify.

## Open questions for the owner
- **GoaLand:** the edited photos are in a folder on the owner's Mac desktop and could not be reached from the cloud session. Needed: the photos, the event's exact name and date, and whether it is a public series under events, a client gallery, or both.
- **Room48 event date:** not recorded anywhere; do not invent it.
- **Business category:** only the six Mirka photos exist; no conference or corporate-event photos yet.
- **Invented copy to confirm:** "וכשיורד הלילה", "מהצהריים בטבע ועד אחרי חצות".

## Other branches
- `claude/taste-skill`: adds the design-taste-frontend and taste-copywriting skills under `.claude/skills/`. Not merged, so new sessions do not load them until it is.
- `claude/design-contact-sheet`: the rejected contact-sheet hero preview. Safe to delete.
