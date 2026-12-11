# TAISI Portal (dash.taisi.ca)

One portal for everything TAISI runs: fellows, facilitators and admins sign in here. It replaces fellowship.taisi.ca (the F26 fellows portal, `Toronto-AI-Safety-Initiative/taisi-fellowship-portal`) and later absorbs admin.taisi.ca (team roster, exec/ops permissions, API access, the Claude MCP connector).

**Status (2026-12-10): live.** Repo `Toronto-AI-Safety-Initiative/taisi-dash` (public; push to main deploys). Vercel project `taisi-dash` on the TAISI team (`taisi`, Hobby; CLI with `--global-config %APPDATA%\vercel-taisi`), at dash.taisi.ca and fellowship.taisi.ca (which only redirects). Env: `AIRTABLE_PAT`, `SESSION_SECRET`, `ADMIN_EMAILS`, `SMTP_USER` (no-reply@taisi.ca), `SMTP_PASS` (Zoho app password "taisi-dash", production only), `EMAIL_FROM`, `ASSET_PREFIX` and `NEXT_PUBLIC_ASSET_ORIGIN` (`https://dash.taisi.ca`, production), and `CURRICULUM_ORIGIN=https://www.taisi.ca` (where the curriculum redirects go; taisi.ca's `/curriculums` rewrite went live in TAISI-website#43, and taisi.ca redirects to www). The old `taisi-fellowship-portal` project has no domains left. Moving a domain between Vercel projects asks for a new `_vercel` TXT code in Cloudflare.

**Git:** the repo lives in the working copy (`%LOCALAPPDATA%\taisi-portal`, which keeps `.git`); edit here, run `tools/sync.ps1`, then commit and push from there.

## Addresses
- `/` sign-in required. Admins (`ADMIN_EMAILS`): program tiles. Fellows and facilitators: one tile per intro fellowship they took part in (`src/lib/people.ts`; declined or deferred fellows don't count, and can't sign in on that alone).
- `/<term>` (`/f26`, `/s27`, lowercase; `/F26` redirects): admins get the fellowship admin view; fellows and facilitators get their cohort page. One address, two pages: `src/proxy.ts` rewrites non-admins (and admins with `?cohort=` or previewing) to `/<term>/me`. Admin pages: `/<term>`, `/fellows`, `/sessions`, `/readings` (the Curriculum tab), `/feedback`.
- Public curriculum: `/curriculums/f26` (the taisi.ca-look curriculum with track tabs and week shards; `/print`), shown at taisi.ca/curriculums/f26 through a rewrite in taisi.ca's vercel.json (`/curriculums/:path*` to dash.taisi.ca). For that, production sets `ASSET_PREFIX` and `NEXT_PUBLIC_ASSET_ORIGIN` to `https://dash.taisi.ca` (scripts, fonts and `public/` images then load from dash), and `/_next/static` allows any origin. Its CSS images are imported relatively so they get the prefix. `/f26/curriculum` and the old track links redirect there (`CURRICULUM_ORIGIN` overrides `https://taisi.ca`).
- F26 only, from the old portal: `/f26/confirm` (public confirmation form), `/f26/manage` (the old admin: editing, publishing, cohorts, requests, links), `/f26/handbook`, `/f26/guides/<key>`, `/f26/feedback/final`, `/f26/preview/fellow|facilitator|exit`. Their APIs are under `/api` with their old names.
- `next.config.ts` redirects every fellowship.taisi.ca address to its new home here (`/curriculum` to taisi.ca/curriculums/f26, `/` to dash's home, `/admin` to `/f26/manage`, anything else to `/`) once that domain points at this project, plus the old `/fellowships/<code>` admin links.

## Two apps in one
- `src/app/(dash)` is this portal: its own root layout and `globals.css`.
- `src/app/(fp)` plus `src/fp/` is fellowship.taisi.ca, ported on 2026-12-10 with its code largely unchanged (Tailwind, its own root layout and CSS, Airtable by table and field IDs in `src/fp/lib/schema.ts`, F26 Intro base only; `(fp)/[code]/layout.tsx` 404s anything but `f26`). Its `CLAUDE.md` in the old repo describes how each feature works. Two root layouts keep the two CSS systems apart; moving between them is a full page load.
- The fellow and facilitator pages (`/f26` for non-admins, the handbook, `/confirm`, `/feedback/final`) are in the TAISI Watercolour look: `src/fp/fellow-look.css`, switched on by a `.fellow-look` wrapper on each page and scoped to `html:has(.fellow-look)` so dialogs get it and `/f26/manage` (same root layout) keeps the old look. It remaps the Tailwind theme (colours, semibold to 500, Hanken Grotesk and Source Serif 4) and adds a few `fl-*` classes (choices, tabs, callouts, status, washes, the week's shard). Readings stay slim rows, not big boxes (Yosya, 2026-12-10).
- Sign-in is this portal's emailed link for everyone. `src/fp/lib/data.ts` `signedIn()` maps the signed-in email to a `Portal Accounts` row (admins by email; others via the roster, facilitators first, then an account row with that email), creating one on first visit. Passwords, `/login`, `/setup` and `/verify` of the old portal are gone; a sign-up request linked by an admin now adds an account row and emails a sign-in link.
- New terms (S27): the ported pages read F26 by ID, so S27 needs either its IDs or, better, the admin pages here taking over those features. Until then fellows of other terms only get a tile.

## Phases
1. **Portal shell** (done locally): sign-in, home with program tiles, intro fellowship Overview and Fellows pages, watercolor theme.
2. **F26 in the new UI**: Sessions, Curriculum and Feedback pages; replace the old admin's ~10 tabs with these few pages.
3. **S27 ready**: fellow and facilitator views, creating `S27 Intro` from the template (the old repo's `scripts/setup-airtable.mjs`), deploy to portal.taisi.ca, point fellowship.taisi.ca here.
4. **Team**: roster sign-in with exec/ops roles, API access, MCP connector (from admin.taisi.ca).

## How it fits together
- **Intro fellowships are found, not configured.** `src/lib/programs.ts`: an Airtable base named exactly `<S|F><yy> Intro` (e.g. `S27 Intro`, case and spacing exact) is a fellowship. Naming a base that way is the deliberate act that creates one. The home page shows the next term as a dashed "not set up yet" tile.
- **Everything is read by table and field name** (`src/lib/airtable.ts` `readTable`), asking only for wanted fields that exist in that base, so older bases (F25, S26) load with fewer sections instead of failing. The old portal used IDs; names were chosen so any new base from the template works without editing code. Renaming a column in a base breaks that column here.
- Older bases have free text in date columns; `intro.ts` only trusts real dates near the term.
- Pages link to `/<code>` only when the base has the portal's tables (`Weeks`); otherwise the tile opens Airtable.
- **Other programming** tiles (`OTHER_PROGRAMS` in `programs.ts`) match exact base names and link to Airtable for now.
- Reads are cached in memory per server instance (bases and schemas 5 min, records 1 min), on `globalThis` so API routes and pages (bundled separately by Next) share one cache and a write clears what the next page reads.

## Admin pages
- `/` Programs: fellowship tiles, then Applications (`src/lib/intake.ts`: each taisi.ca form's table, waiting ones are at the first Status or none, expressions of interest just counted, plus a running or upcoming intro base's applicants with no decision; add a form to `INTAKE` when the site gets one), other programming, team placeholders.
- `/<code>`: Overview, Fellows, Sessions (cohort × week grid of who came, from home cohort, Cohort Visits, Session Changes; requests from fellows; schedule changes), Curriculum (each week's draft per track, published state from `Weeks.Live`, reads and ratings from Reading Logs; read-only), Feedback (fellows' session feedback and facilitator reports filtered by week and cohort; the end of fellowship survey summarised by field type, so new questions show up on their own). All read-only for now: editing stays in the old admin until S27.
- `/preview` (admins): search everyone on the fellowship rosters (`directory()` in `src/lib/people.ts`) and see their home page as they see it (`?person=<record id>`, so no emails in addresses). It renders under the admin's own session; their tiles open the read-only `/f26/preview/...` pages. Program pages have a back link to `/`, and the fellow and facilitator top bar has a back arrow to `/`.
- `/calendar`: every TAISI date (events, application deadlines, program dates, internal) from one base named exactly `TAISI Calendar` (`app46wmr5DPx4pKRa`, created 2026-11-29), table `Calendar` (`src/lib/calendar.ts`; the page's "Set up the calendar" button creates the table and its fields). Month grid and "Coming up" list, filtered by kind. "Sync from Luma" (`/api/calendar`) adds new Luma events and refreshes existing ones matched on `Luma ID`; it never deletes. Luma data comes from `src/lib/events.ts`: the public calendar plus `PRIVATE_EVENTS` slugs (same list as taisi-site-v2 `api/events.js`); it has sign-ups, not check-ins (those need a Luma Plus API key). Everything else is added in Airtable.
- **School terms on the calendar:** rows of Kind `No school` (grey) and `Exams` (yellow) shade whole days in the month grid, whatever the filter, and show as ranges in "Coming up". They are the U of T Arts & Science (St. George) dates, entered 2026-11-29 from artsci.utoronto.ca academic dates: Fall reading week Oct 26-30, study day Dec 9, Fall exams Dec 10-22, winter break Dec 23-Jan 10, Winter reading week Feb 15-19, study day Apr 13, Winter exams Apr 14-29, summer Apr 30-Sep 6 2027 (end is a guess until the 2027-28 dates are out). Single holidays during term (Thanksgiving, Good Friday) are left out on purpose. Each year, add the next year's rows the same way.
- A stats page was built and removed on 2026-11-29 at Yosya's request; events belong on the calendar, not under stats.
- Header: "TAISI Portal" then "admin" in the same serif, lowercase, in gold, no box (like a sub-brand), so the admin view is clearly different from what fellows will get.

## UI rules from Yosya (2026-11-29)
- No small uppercase labels or eyebrow text above titles; status and dates go in a normal line under the title.
- No invented taglines ("Everything TAISI is running…" was removed).
- Filters: never rows of chips for every option. Use the filter bar (`src/components/Filters.tsx`): `Segmented` for a few short choices, `FilterMenu` (one compact button with a popover) for longer lists, a result count on the right.

## Auth
`src/lib/auth.ts`. Emailed sign-in link (15 min), then a 30-day HMAC-signed cookie. Roles: `admin` (an address in `ADMIN_EMAILS`, default `admin@taisi.ca`) and `member` (on an intro fellowship roster, `src/lib/people.ts`). No session store; the role is checked again on every request, so removing someone signs them out at once. The reply never says whether an address has an account. `SESSION_SECRET` also derives the private guides link key and feedback edit tokens in `src/fp`, so changing it retires those.

## Email
`src/lib/email.ts`: real email only when `VERCEL=1` or `EMAIL_LIVE=1`; otherwise printed to the server log. With `PORTAL_DEV_LINKS=1` the login page also shows the link. Never load SMTP credentials into a local server (2026-10-07 incident: a local test emailed real fellows).

## Running it
- This folder (Synology) is the source of truth, but Synology doesn't sync dotfolders and `next dev` hangs on a synced folder. Run `tools/sync.ps1` to mirror it into `%LOCALAPPDATA%\taisi-portal` (keeps `node_modules`, `.next`, `.git`, `.env.local` there), then start the dev server from there. In the Claude app, the `portal` entry in `.claude/launch.json` does that (port 4330); a session started in another folder reads that folder's launch.json instead, so start `next dev` from the working copy. `/MIR` deletes files that exist only in the working copy (logs). The Claude desktop app's processes see `%LOCALAPPDATA%` redirected to `%LOCALAPPDATA%\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Local`, so the working copy may physically live there.
- `.env.local` (in the working copy): `AIRTABLE_PAT` (from `~/.claude/taisi-secrets.env`), `SESSION_SECRET`, `ADMIN_EMAILS`, `PORTAL_DEV_LINKS=1`. See `.env.example`.
- `npm run build` is the type check.

## Design rules
The taisi.ca system (taisi-site-v2 `assets/site.css`): paper background, Source Serif 4 for headings and big numbers, Hanken Grotesk for the rest, no bold, purple for actions, gold used sparingly. Watercolor is atmosphere only: one wash behind a page title, shards on program tiles, never behind data. Pages read like documents: few sections separated by space and headings, one card style, no draggable panels or pinned tiles. Plain direct copy, no em dashes, form wording copied from Airtable exactly.
