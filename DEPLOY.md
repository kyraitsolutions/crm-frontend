# Deploying Kyra CRM (frontend)

Read this **before every production deploy**, together with `crm-backend/DEPLOY.md`, and go through
every open item in section 2 of both.

**Order: backend first, then this frontend.** The new screens call APIs that only the new backend
has. Migrations, permissions, DNS and backend env keys are all in `crm-backend/DEPLOY.md`.

---

## 1. Every deploy (routine)

1. **Branch:** deploy the same `fix/<area>` branch name as the backend (branches are stacked, so the
   newest contains all earlier work). Never push straight to `main`.
2. **Backend done?** Confirm `crm-backend/DEPLOY.md` section 2 is finished and the new API is live.
3. **Checks:**
   ```bash
   npm ci
   npm run typecheck
   npm run lint
   npm test          # full run once per release (~85 s)
   npm run build     # VITE_* values are baked in at build time
   ```
4. **Env** (build-time, in the hosting dashboard): see section 2. `VITE_*` values end up in the
   browser bundle: never put a secret there. Changing one needs a rebuild.
5. **After deploy, check** in a private window: sign in (email + password, and Google), the
   dashboard loads, Leads, Inbox and Settings open; switch Light / Dark once.
6. **Tick off** section 2 (move items to section 3 with the date) and add the release to
   `design/KyraCRM-Work-Tracker.xlsx`.

---

## 2. Pending for the next production deploy

### 2.1 Env keys (build-time)

| Key | Needed? | What for |
| --- | --- | --- |
| `VITE_API_URL` | **Required** | Backend origin **without** `/api`, e.g. `https://api.example.com` |
| `VITE_WS_BASE_URL` | Optional | Socket server; empty = `VITE_API_URL` with `wss://` |
| `VITE_SUPPORT_URL` | Optional | Top bar help (?) button: help-centre URL or `mailto:`. Empty hides the button |
| `VITE_API_DOCS_URL` | Optional | Overrides the "API reference" link (default `<VITE_API_URL>/api/docs`) |
| `VITE_WEBSITE_URL` | No longer used (`fix/careers-hiring`) | Careers "View on website" links now come from each workspace's Careers › Settings › "Careers page address". Safe to delete |

### 2.2 Before you switch traffic

- [ ] Backend `crm-backend/DEPLOY.md` section 2 finished (migrations, `migrate:sync-permissions`,
  env keys).
- [ ] The Legal page (`/legal`) still shows draft placeholder text. Replace `LEGAL_SECTIONS` with
  approved copy and set `LEGAL_DRAFT = false` before you link to it publicly.

- [ ] **Channels › Google** (`fix/google-integration`): deploy backend `fix/google-integration` first (new
  `/api/google/*` routes and the `google.view` / `google.edit` permission; run its `migrate:sync-permissions`).
  No new `VITE_*` keys.

- [ ] **Bot blocking** (`middleware.ts` at the repo root, Vercel Routing Middleware, `fix/bot-protection`): every
  bot is refused, search engines and link previews included (the app is private; only Lighthouse is let through).
  After deploy, check `curl -A "GPTBot" -I https://crm.kyraitsolutions.com` and `curl -A "Googlebot" -I ...` answer
  403 and a normal browser still opens the app.
  Optional extra layer: Vercel › Project › Firewall › Bot management › turn on **AI Bots** (block).

### 2.3 Notes for this release

- **Lead source tracking** (`fix/lead-source-tracking`): deploy the backend's
  `fix/lead-source-tracking` first (new lead `meta` fields, `leadOrigins` on the dashboard, form
  `redirectUrl`, webhook error codes). No new `VITE_*` keys. New public file `/kyra-track.js`
  (served with `Cache-Control: public, max-age=300` and `Access-Control-Allow-Origin: *` from
  `vercel.json`): clients must **re-copy the lead-form embed code** (it now loads this script) to
  get the first page, referrer and campaign; old embeds keep working with the page details only.
  On an older backend the dashboard's three lead-origin cards show their empty state.

- **Facebook comments, insights, permission check** (`fix/facebook-page-review`): needs the
  backend's `fix/facebook-page-review` first (new comments and permissions routes, new insights
  shape). On an older backend the Comments panel and Permissions card say they couldn't load, and
  Insights falls back to the old list. `vercel.json` now sends `/privacy-policy`, `/privacy`,
  `/terms` and `/data-deletion` to www.kyraitsolutions.com: the website's
  `fix/privacy-meta-page-content` should be live first so the policy names the new permissions.
  No new `VITE_*` keys.

- **AI agent knowledge review** (`fix/ai-agent-knowledge`): needs the backend's
  `fix/ai-agent-knowledge` first (new `…/knowledge/:id/documents` routes). On an older backend the
  Review content panel says it couldn't load the pages; the rest of the AI agent works. No new
  `VITE_*` keys.

- **Meta ads in Channels › Facebook** (`fix/meta-ads`): needs the backend's `fix/meta-ads` first
  (new `/integration/meta/:accountId/ads/*` API, `metaAds.*` permissions synced, Meta app ads
  scopes approved and added to the Login for Business configuration). On an older backend the
  Ads pages show "Couldn't check the ads connection"; the rest of Facebook works. The Ads menu shows
  only for roles with Meta Ads view. Each client reconnects Facebook once to allow ads. No new
  `VITE_*` keys. The sidebar's Facebook link moved from Marketing to Channels.

- **Careers per client, website API and LinkedIn** (`fix/careers-hiring`): needs the backend's
  `fix/careers-hiring` first (new settings fields and the LinkedIn endpoints; an older backend only
  shows the email settings, nothing breaks). After deploy, in **Kyra's own workspace** open
  Careers › Settings and set "Careers page address" to `https://www.kyraitsolutions.com/careers`:
  "View on website" links now use that address (`VITE_WEBSITE_URL` is no longer read) and stay
  hidden until it's set. LinkedIn buttons show only once the backend has the `LINKEDIN_*` keys and
  the admin allows LinkedIn for the workspace.

- **Inbox media** (`fix/inbox-media`): works with any backend. With the backend's `fix/inbox-media`,
  new incoming locations, contact cards, stickers, video captions and document names are stored, so
  they show too (older messages of those types stay as they were saved). Location maps load tiles
  from `tile.openstreetmap.org`: if a Content-Security-Policy is added later, allow it in `img-src`.

- **Checkout summary, offers and invoices** (`fix/plans-checkout`): needs the backend's
  `fix/plans-checkout` first (`POST /subscription/quote`, `GET /subscription/invoices`). On an older
  backend, Choose plan shows "Couldn't work out the price" instead of opening payment.

- Chatbots → Tracking (`fix/chatbot-tracking`): needs the backend's `fix/chatbot-tracking` live
  first, or the Tracking settings are dropped on save.
- Careers (`fix/careers`): needs the backend's `fix/careers` live first, and Careers switched on for the
  workspace (`npm run careers:enable -- --account <id> --apply` in the backend; no env keys). The
  Company › Careers menu appears only in a switched-on workspace, and only for Owners and Admins (or a custom role with Careers access).
- WhatsApp → Credits & spend (`fix/whatsapp-credits`): needs the backend's `fix/whatsapp-credits`
  live first, or the page only shows an error (its API is new).
- Settings › Facebook (`fix/facebook`): needs the backend's `fix/facebook` live first, or Facebook
  › Overview only shows an error (its API is new). The other Facebook pages work either way.
- Users keep their session: the sign-in cookie and its name are unchanged.
- Theme preference moves from `_kyra-auth-mode` to `_kyra-theme-mode` automatically.

---

## 3. Done on production (history)

| Date | Item | Commit |
| --- | --- | --- |
| | | |

---

## For developers: keeping this file current

When a branch needs something at deploy time (a new `VITE_*` key, a backend-first order, a manual
step), add it to **section 2** in the same commit, with the branch name.
