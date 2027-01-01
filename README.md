# Kyra AI CRM — Frontend

React 19 + TypeScript + Vite 7, Tailwind CSS v4, shadcn/ui (Radix), zustand, react-router 7, axios, framer-motion.

- **Designs:** [Figma — Kyra AI CRM](https://www.figma.com/design/vD3WNMYeUAhM6aSMMz7Qxm/Untitled?node-id=0-1) (design system, Theme Matrix, all screens)
- **Backend:** `crm-backend` (Express + MongoDB). The API base URL comes from `VITE_API_URL`.
- **Deploying?** Read [DEPLOY.md](DEPLOY.md) first (and `crm-backend/DEPLOY.md`: backend goes first). It lists the env keys, migrations and manual steps still open for production.

## Getting started

```bash
npm install
# .env (not committed)
#   VITE_API_URL=http://localhost:<backend-port>
#   VITE_SUPPORT_URL=   (optional: help button link; hidden when empty)
# See .env.example for every variable.
npm run dev          # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server; restarts by itself (and reloads the tab) when `.env`, `.env.local`, `.env.development` or `.env.development.local` changes |
| `npm run build` | `tsc -b` then the production build |
| `npm run typecheck` | Type errors only |
| `npm run lint` | ESLint |
| `npm test` | Vitest (unit and component, with MSW for the API) |
| `npm run test:e2e` | Playwright |

Before any PR: `npm run typecheck && npm test && npm run build` must pass.

## Project conventions (follow these so code stays consistent)

| Thing | Convention | Example |
| --- | --- | --- |
| Pages | `src/pages/<Module>/<Page>/<name>.page.tsx` | `pages/Auth/Login/login.page.tsx` |
| Page-local components | `src/pages/<Module>/components/` | `pages/Auth/components/auth-layout.tsx` |
| Shared UI (shadcn) | `src/components/ui/*.tsx` | `button.tsx`, `input.tsx` |
| API calls | a class in `src/services/*.service.ts` extending `ApiService` | `AuthService.login()` |
| Endpoints | `src/constants/api's-path.ts` (`API_ENDPOINT_PATH`) | `AUTH_USER.LOGIN` |
| State | zustand store `src/stores/*.store.ts` + a `*StoreManager` class | `useAuthStore`, `AuthStoreManager` |
| Constants / utils | `*.constant.ts` / `*.utils.ts`, re-exported from `index.ts` | `theme.constant.ts`, `theme.utils.ts` |
| Imports | `@/` alias, double quotes, semicolons | `import { cn } from "@/lib/utils";` |
| Tests | `__tests__/` next to the code, `*.test.tsx`, MSW for HTTP | `pages/Auth/Login/__tests__/` |
| Branches | `feat/<name>`, `fix/<name>`; never commit directly to `main` | `fix/login` |

API responses are unwrapped by `ApiService` to `{ data: result, status: responseStatusCode, message: responseMessage }`.

## Design system (new; migrating module by module)

The Figma design system is in code as **`--ky-*` CSS tokens**. These sit **next to** the old shadcn variables, so the existing dashboard keeps its current look until each module is migrated.

- Tokens: [`src/styles/kyra-tokens.css`](src/styles/kyra-tokens.css), imported by `src/index.css`.
- Tailwind utilities: `bg-ky-primary`, `text-ky-text-secondary`, `border-ky-border`, `bg-ky-bg-canvas`, `rounded-ky-md`, `shadow-ky-md`, `font-ky-heading`, `bg-ky-danger-bg`, and so on.
- Brand themes (10): `pink` (default), `green`, `forest`, `red`, `orange`, `blue`, `indigo`, `violet`, `teal`, `amber`, set by `<html data-brand="…">`.
- Light/Dark: the `.dark` class on `<html>`.
- API: `ThemeUtils.setBrand("green")`, `ThemeUtils.setMode("dark" | "light" | "system")`. Saved in localStorage and applied in `main.tsx` before the first render.
- Radius: `ky-sm` 6, `ky-md` 10 (inputs, buttons), `ky-lg` 14 (cards), `ky-xl` 20 (modals).
- Type: Montserrat for headings (`font-ky-heading`), Inter for UI text and numbers (`font-ky-ui`), JetBrains Mono for code (`font-ky-mono`).
- `cn()` knows the `ky-*` radius and shadow scales, so `className="rounded-ky-md"` overrides a component's default `rounded-md`.

**Rule:** new and migrated screens use only `ky-*` tokens, never raw hex values. Status colors (success, warning, danger, info) and channel colors never change with the brand.

## Animation

Use **framer-motion** (already a dependency) with the shared presets in [`src/lib/motion.ts`](src/lib/motion.ts): `fadeUp`, `fadeIn`, `staggerContainer()`, `alertSlide`, `shake`, `floatLoop()`.
Wrap a page in `<MotionConfig reducedMotion="user">` (as `AuthLayout` does), so users who prefer reduced motion get fades only.

## Auth code map (where to look when something breaks)

```
src/components/kyra/          reusable on any page (ky-* tokens)
  kyra-logo · kyra-checkbox · kyra-radio-group · otp-code-input · password-strength
src/hooks/use-countdown.ts    "Resend in 0:30" timers
src/utils/password.utils.ts   password rules (same as backend) + strength score

src/pages/Auth/
  Login/login.page.tsx        step switcher only (password → OTP request → OTP code)
  Register/register.page.tsx  layout + form + ID card wiring only
  components/
    layout/   auth-layout (shell, theme) · brand-panel · benefit-showcase · product-previews · form-backdrop
    form/     auth-heading · auth-alert · auth-field (+ PasswordToggle) · auth-buttons (primary, link, Google, back, divider)
    login/    password-sign-in-step · otp-request-step · otp-code-step   (each owns its fields, errors and API call)
    register/ register-form · account-card-preview · member-id-card · setup-progress
    recovery/ forgot-email-step · check-inbox-step · set-password-step · password-updated · reset-link-problem · recovery-illustration
  ForgotPassword/forgotPassword.page.tsx   email → check inbox (link or code) → new password → done
  ResetPassword/reset-password.page.tsx    opened from the email link (#token=…), public even when signed in
  hooks/      use-send-login-code · use-send-reset-email · use-register-form (all sign-up state and rules)
  utils/      auth-errors (API error → message) · auth-validation · auth-session (cookie, Google redirect) · mail-provider ("Open Gmail")
  components/layout/auth-steps.tsx   step cross-fade + shake, shared by Login and recovery
```

Rule: a component goes in `src/components/kyra/` only if another area can use it; anything auth-specific stays in `src/pages/Auth/components/`.

## Status tracker

### Done (branch `fix/login`)

- [x] Design tokens: 10 brand palettes × Light/Dark, radius, shadow and fonts (`kyra-tokens.css`, `ThemeUtils`)
- [x] Animation presets on framer-motion (`lib/motion.ts`)
- [x] Login page redesign: 50/50 split with a brand panel, mobile single column, dark-mode ready
- [x] Login fixes: the password field was plain text (now masked, with show/hide); the error message was always "Invalid username and password" (now specific: wrong credentials, network, rate limit, server); a 200 response without a token is no longer silently ignored; email is trimmed (case kept, because the backend matches email exactly); double submit is blocked; `autocomplete` works for password managers; the dead "Continue with Apple" button is removed
- [x] The "Enable notifications" overlay no longer covers the login form (it now appears only after sign-in)
- [x] Login tests: success, wrong credentials, network down, missing token, validation, password mask, loading state
- [x] Login rebuilt from Figma "N1 · Authentication" (desktop 1440 / tablet 834 / phone 390): Google, email + password, Remember me (30 days on, 7 days off), Forgot password, "Sign in with OTP instead", "New to Kyra? Create account"
- [x] Sign in with OTP (email): request → six-digit code → verify; resend countdown; invalid / expired states. Phone/SMS is shown but returns "SMS codes aren't available yet" (no phone field or SMS provider on the backend)
- [x] Brand panel: WhatsApp inbox / Lead tracking / Campaigns switch the product preview; they also auto-rotate every 5 s (paused on hover/focus, off for reduced motion); brand-tinted gradient; legal footer
- [x] Light/dark switch on the sign-in screens only (`_kyra-auth-mode` in localStorage, scoped `.dark` wrapper, so the dashboard is unaffected)
- [x] Subtle SVG backdrop behind the form (static dot grid + rings); no blur filters, so it stays cheap to paint
- [x] `KyraLoader` (`components/Loader/kyra-loader.tsx`): branded CSS-only loader
- [x] Google callback: Figma "Loading" and "Failed" screens; a missing token now shows "Google sign-in failed" instead of a loader that never ends
- [x] Login tests extended: OTP success, invalid code, expired code, SMS not available
- [x] Removed `console.log` calls in `AuthService` (one logged the new password on reset)
- [x] Register rebuilt from Figma "11 · Create account" (7:124) on `AuthLayout`: Google, first/last name, work email, phone, password with strength meter + rule checklist, confirm password, Terms checkbox, "Already have an account? Sign in". Fixes: password was shown as plain text, the API response (token) was logged to the console, the Google URL was hard-coded to production, the Apple button did nothing. `409` offers "Go to sign in". Same password rules as the backend
- [x] Brand panel tabs are side by side (segmented control). The active pill slides between tabs and a pink outline traces around it as the rotation timer (one CSS stroke animation)
- [x] Light mode: soft grey canvas with brand washes; the form sits directly on it (no card or border)
- [x] Register left panel: a "Kyra member ID" card fills in live as the user types (initials, name, email, phone, password strength), with a 4-step progress list; it switches to "Ready" with one light sweep when complete. "Back to sign in" at the top of the form. `AuthLayout` takes an `aside` prop for page-specific panel content
- [x] Auth code split into small components, hooks and utils (see "Auth code map"); pages are now ~80 and ~30 lines
- [x] Motion slowed and softened: presets in `lib/motion.ts` (0.6 s ease-out), slower stagger, gentler tab spring, rotation every 6.5 s
- [x] Checkbox and radio redone: 18px box/circle with an animated tick/dot, readable in light and dark
- [x] Register tests: success payload (email lowercased, phone normalised), client validation blocks the API, already-registered → sign in
- [x] Password recovery from Figma 13–16 on `AuthLayout`: Forgot password → Check your inbox (Open Gmail/Outlook/Yahoo/iCloud when the domain is known, resend with a 30 s timer, "Have a code? Enter it instead") → Set new password (same meter and rules as sign-up) → Password updated. No auto-redirect
- [x] `/reset-password#token=…` for the email link: checks the link first and shows "expired" / "already used" / "not valid" with "Request a new link". The token is removed from the address bar on load. Public even if someone is signed in on that browser
- [x] Removed the old `components/ForgotPassword.tsx` (logged the reset token and API responses; accepted 8-char passwords the backend now refuses)
- [x] Recovery tests: send, Open Gmail, validation, rate limit, code → new password → done, expired code, weak/mismatched password, link valid / expired / missing / already used
- [x] `vitest` `testTimeout` 15 s: form tests that type character by character hit the 5 s default on a busy machine

### Done on `fix/popups`: every popup on the current design

- [x] **Notifications prompt** (`providers/NotificationProvider.tsx`): was a white full-screen overlay hidden under the top bar (and white in dark mode). Now a small card in the bottom-right corner (toasts use the bottom-left), above the top bar, Kyra tokens, "Turn on" / "Not now", Esc closes, doesn't block the page; still only on the dashboard and asked once
- [x] **Base Dialog and Sheet** (`components/ui/dialog.tsx`, `sheet.tsx`): Kyra surface, border, shadow and text tokens, 16px titles, a soft blurred backdrop and the same close button everywhere, so every dialog built on them follows Light / Dark
- [x] **Alert / confirm popup** (`alertManager` › `components/common/AlertDialogPopup.tsx`): left-aligned icon, title and message, footer with KyraButtons; a warning (something that can't be undone) gets a red button and focus starts on Cancel; Esc / backdrop cancels; no Cancel button when `cancelText` is empty; doesn't reset the page's scroll lock of other popups
- [x] **ConfirmModal** (`components/confirm.tsx`, imports and Team): was stuck in the top-left corner without a backdrop. Now built on the shared Dialog (centred, focus trapped), red or primary button (`tone`), and the "recorded in the activity log" line is gone (it wasn't true)
- [x] WhatsApp **template preview** on the shared Dialog; **template list** and **saved replies** popups in the chat composer on Kyra tokens (readable in dark mode); a click in the preview no longer closes the template list
- [x] Small fixes: Add team member had a second, white-tinted backdrop; Delete chat and Add activity hints on tokens
- [x] Tests: `components/common/__tests__/popups.test.tsx`
- Not used anywhere (left as they are, candidates to delete): `components/popup/DeactivatePopup.tsx`, `PremiumPopup.tsx`, `KyraProductHuntCard.tsx`, `components/add-account-popup.tsx`, `components/modal/CreateTeamMemberModal.tsx`, `pages/Developer/Webhook/components/TokenPopup.tsx`, `pages/LeadCentre/components/detail/Attachment.tsx`, `pages/UsersAndControl/teams.page.tsx`

### Done on `fix/bot-protection` (cut from `fix/google-integration`): no bots on the dashboard
- [x] `middleware.ts` refuses every bot (AI crawlers, scrapers, headless browsers, and also Googlebot, AdsBot and
  Meta / LinkedIn link previews: the app is private). Only Lighthouse is let through. `robots.txt` disallows all,
  `X-Robots-Tag` and the robots meta say noindex. Tests: `src/lib/__tests__/bot-block.test.ts`.

### In progress on `fix/google-integration`: Channels › Google (cut from `fix/lead-tracking-basic`; needs backend `fix/google-integration` first)
- [x] Sidebar › Channels › **Google** with its own docked menu (`src/pages/Channels/google`, `layouts/google.layout.tsx`,
  `routes/google.routes.tsx`); permission `google.view` / `google.edit`.
- [x] **Connection**: Google account card, one "Allow" per product (Ads, Analytics, Search Console, Business Profile,
  Tag Manager: Google asks only for that one), pop-up sign-in like Facebook's (`use-google-connect.ts`,
  `/dashboard/settings/google/callback`), disconnect with confirm, view-only and "server not set up" states.
- [x] **Lead forms** (Google Ads): turn on → webhook URL + key with copy; the key is loaded only when an editor shows
  or copies it, never for view-only users; "New key" and "Turn off" confirm first; Activity shows the Google Ads test
  ("Send test data") with the form's questions, lead count and last lead. Setup steps on the page.
- [x] Tests: `src/pages/Channels/google/__tests__/google.test.tsx`.
- [ ] Next phases: Ads reports, Business Profile (reviews, posts, calls), Analytics + Search Console, won leads back to Google Ads.

### Done on `fix/lead-tracking-basic`: Basic lead tracking first (cut from `fix/chatflow-design`)
- Developer › Webhooks guide leads with **Basic** tracking: no setup, place and device come from the lead
  request; add `source_url` + `referrer` for the page and campaign. The kyra-track.js script is now an
  optional, folded "for ads" section. Code samples send `source_url` / `referrer`.
- Lead details › Where they came from: the IP shows as "Network (IP, shortened)" (the backend stores
  it shortened, `fix/lead-tracking-privacy`); the postcode row is gone.

### Done on `fix/chatflow-design`: rounded, flowing chatflow builder (cut from `fix/lead-tags`)

- [x] Blocks are rounded white cards (dark surface in Dark) with a soft brand shadow and a 2px brand ring when selected; the header is a round coloured icon (lucide) with the block name and a short line under it ("Reply buttons", "Ask and save the answer", "Text, image, video or file", ...). This replaces the white-on-colour headers from `fix/lead-tags`
- [x] Connections are smooth brand-colour curves with round handle dots; the line you drag ends in a dot; every connection has a × in the middle to remove it (always shown)
- [x] Canvas has a light brand tint with dots, in Light and Dark
- [x] Checked: `e2e/chatflows.spec.ts` (desktop and phone, light and dark)

### Done on `fix/lead-tags`: tags at the top, new tag editor, person icon for visitors, white block headers (cut from `fix/lead-source-tracking`; backend `fix/lead-tags` for chat names)

- [x] Shared tag editor (`components/Tag/Tags.tsx`): chips with a colour dot, "Add tag" opens a Kyra popup in a portal that flips above or below so it's never cut off; draft until Save (Cancel throws it away), Enter or comma to add, duplicate hint, suggestions, colours for chat tags, 20-tag limit
- [x] Lead details: tags under the lead's name in the header (the Tags card at the bottom is gone). Contact details: tags at the top, saved with name and email (the update route clears a missing email); the contact form keeps tags other than Hot / Warm / Cold. Inbox profile uses the same editor (needs chat edit permission)
- [x] A person icon instead of "?" for people without a name (lead header, inbox list and profile, dashboard lists, contact page); a lead without a name is titled "Visitor" (or its email / phone) until it has one
- [x] Chatflow builder: block headers have white text and icons; the orange Buttons header is one step darker so white reads on it
- [x] Tests: `components/Tag/__tests__/tags.test.tsx`, lead header tags and unnamed lead, inbox visitor name, `e2e/lead-detail.spec.ts` (tag editor stays on screen, phone and desktop, light and dark)

### Done on `fix/lead-source-tracking`: where each lead came from, thank-you page, clearer webhook errors (cut from `fix/facebook-page-review`; needs backend `fix/lead-source-tracking` first)

- [x] Lead details › **Where they came from** card for lead-form, chatbot and webhook leads: city / state / country from the visitor's IP (with time zone and network), device ("Vivo V2503 · Android 17 · Instagram's browser"), the page the form was sent from, the first page they saw, the site that sent them, the campaign (utm), visits and pages, and "Technical details" (IP, language, screen, user agent). Hand-added and imported leads don't show it (`lib/lead-origin.ts`, `LeadSourceCard.tsx`)
- [x] Dashboard: **Lead channels** (Social, Google Ads, Meta Ads, Search, Direct, AI assistants, Not tracked, with won counts), **Lead locations** (City / State / Country) and **Pages, devices and campaigns** (`components/lead-origin-cards.tsx`). Card headers wrap on small phones
- [x] Lead forms: optional **Thank-you page** in the builder; after a send the visitor goes there (the whole page, also when the form is embedded). The embed code now adds `/kyra-track.js`, which remembers the visitor's first page, referrer and campaign and hands them to the form
- [x] `public/kyra-track.js` (`window.KyraTrack.get()`): the same visit record the chatbot uses; webhook sites send it with their leads. `vercel.json` serves it with a 5-minute cache and open CORS
- [x] Developer › Webhook: a **See where each lead came from** card (the script and what to send), samples that send tracking and open a thank-you page, and **Test** now shows the exact error (wrong token, token from another workspace, paused, malformed)
- [x] Tests: `lib/__tests__/lead-origin.test.tsx`, lead-forms thank-you redirect and tracking, `e2e/dashboard.spec.ts` and `e2e/lead-detail.spec.ts` (Kolkata / Instagram / vivo stubs, card screenshots in light and dark)

### Done on `fix/facebook-page-review`: Page comments, real insights, permission check for Meta App Review (cut from `fix/ai-agent-knowledge`; needs backend `fix/facebook-page-review` first)

- [x] Facebook › Posts: each post's comment count opens a **Comments** side panel, newest first, with replies, "More comments", the Page's own replies marked **Your Page**, hidden comments marked **Hidden**, and a link to each comment on Facebook
- [x] Reply, Hide / Show and Delete (asks first) on comments, for roles that can edit Facebook (`pages_manage_engagement`)
- [x] Facebook › Insights: Meta's current metrics (content views, viewers per day, post engagement, Page visits, followers) for 7 / 30 / 90 days, a chart for the chosen figure, and a note when the Page is under 100 likes (Meta shares no insights then). The retired `page_impressions` / `page_fans` are gone
- [x] Facebook › Page & connection: **Permissions** card, read from Meta's token debugger: each permission Kyra uses, allowed or not, the Page roles, and **Reconnect to allow** when something is missing
- [x] Opening `/dashboard/settings/facebook/posts` or `/insights` directly stays on that page (route guard waits for the connection check; covered by `e2e/facebook-settings.spec.ts`)
- [x] `vercel.json`: `/privacy-policy`, `/privacy`, `/terms`, `/data-deletion` redirect to www.kyraitsolutions.com; sign-in and sign-up legal links open the website pages
- [x] Fixed: Page & connection crashed when the ads status had no ad accounts list
- [x] Tests: `e2e/facebook-settings.spec.ts` (comments panel, insights tiles, permissions card; desktop, tablet, phone, light and dark)

### Done on `fix/ai-agent-knowledge`: review what the AI agent learned (cut from `fix/meta-ads`; needs backend `fix/ai-agent-knowledge` first)

- [x] AI agent › Knowledge: each source shows pages read, sections in use and pages turned off, with **Review content**, Refresh and Remove (Remove now asks first)
- [x] **Review content** side panel: every page read from a website (or each page of a PDF), search by title / URL, All / In use / Off filter, open a page to read the exact sections the agent answers from, and a "Use in answers" switch per page (off pages stay saved and stay off after Refresh)
- [x] **Check what Kyra finds**: type a customer question and see the best-matching sections with their page and match score
- [x] Layout: the studio fills the width (no centred 896px column) and the test chat is wider on 1536px+ screens; long file URLs are cut with … instead of wrapping
- [x] Tests: `src/pages/Settings/ai-agent/__tests__` (review + turn a page off), `e2e/ai-agent.spec.ts` (1440, 1920 and phone; Knowledge review screenshots, no sideways scroll)

### Done on `fix/meta-ads`: Meta ads run from Kyra (cut from `fix/popups`; needs backend `fix/meta-ads` deployed first)

- [x] Sidebar: Facebook is one link under **Channels** (like WhatsApp, Instagram, Telegram); its own docked menu holds the pages
- [x] Facebook menu › **Ads** group (Meta Ads view permission): Ads overview, Campaigns, Create ad (create permission), Ad account, Budget alerts. The setup steps (allow ads → no ad account → choose one) show before any ads page
- [x] **Ads overview**: spend, leads, clicks and money left under the spending limit, with change against the previous period; spend per day chart; recent budget alerts; top campaigns. A strip on Facebook › Overview and a card on Page & connection
- [x] **Ad account**: spending limit (set, change, remove; publish permission), payments (balance, method, link to Meta billing: adding funds has no API), details, switch ad account
- [x] **Budget alerts**: on/off, threshold for the spending limit and for campaign budgets (10–50% left), account problems, Check now, recent alerts. Who gets them is set in Settings › Notifications
- [x] **Campaigns**: filters (All / Active / Paused / Needs attention / Ended), search, on/off switch, budget bar, spend, results, cost per result; change budget, rename, archive. **Campaign page**: ad sets (audience, placements, schedule, budget) and ads (picture, text, button, why Meta rejected it)
- [x] **Create ad** wizard (Goal → Audience → Budget & schedule → Ad → Review), for lead ads, website visits, WhatsApp / Messenger chats and boosting a Page post: place search with radius around a city, age, gender, interests, Advantage+, placements, special ad categories, live reach estimate, picture upload (JPG/PNG up to 5 MB), live feed preview. Saves switched off; "Save and publish" only with the publish permission
- [x] Permissions: Meta Ads view / create / edit / publish (`metaAds.*`). Turning ads on, budgets and the spending limit need publish, because they spend money
- [x] Tests: `src/pages/Channels/facebook/ads/__tests__` (menu, setup steps, overview, alerts, campaigns, campaign page, wizard rules, wizard flow and permissions)

### Done on `fix/careers-hiring`: careers for any client, website API, LinkedIn posting

- [x] Careers is switched on per workspace from Kyra's admin (Clients › Careers & hiring), no script needed
- [x] **Careers › Settings**, now cards across the page: Application emails; **Careers page on your website** (on/off switch hides every job from the website, "Careers page address" with `{slug}` support, used for "View on website" and LinkedIn link cards); **Website API** (jobs / one job / apply addresses with copy buttons and the apply fields, for the client's developer); **LinkedIn** (connect, the member's name and how long the sign-in lasts, "Post as" profile or company Page, reconnect, disconnect; a clear message after LinkedIn sends you back)
- [x] **Post on LinkedIn** (`LinkedinPostDialog.tsx`): suggested text you can edit (3,000-character counter), Post as, link card preview, warning when already posted. Offered right after a job is published, from the job's menu in the list and from a LinkedIn card on the job page. Jobs posted show an "On LinkedIn" tag linking to the post
- [x] Tests: `pages/Careers/__tests__/careers.test.tsx` (page address, settings, LinkedIn post)

### Done on `fix/inbox-media`: WhatsApp-style photos, videos, maps and cards in the inbox

- [x] **Photos** (`components/Messages/media/ChatImage.tsx`): thumbnail at most 330px wide (68% of the screen on phones), its own shape kept between 3:4 and 2:1, cropped to fill, the time on the photo when there's no caption. Click opens the **full-screen viewer** (`MediaViewer.tsx`): dark backdrop, as large as fits, caption, ← / → through every photo and video of the chat ("2 of 5"), Download, Open in a new tab, Esc / backdrop to close; switching chats closes it
- [x] **Videos**: first frame as the still, round play button, length; plays in the viewer. Captions shown
- [x] **Voice notes / audio**: play / pause, seek bar, time, 1× · 1.5× · 2×; one plays at a time
- [x] **Documents**: type badge, file name, "PDF · 1.2 MB", download button (fetches the file so cross-origin links download), the card opens it
- [x] **Locations**: map with a pin (OpenStreetMap tiles, no API key, © shown), place name and address, opens Google Maps. **Contacts**: avatar, name, number, Call / Copy / Email. **Stickers**: 150px without a bubble. Other types (polls…): "This message can't be shown here…" instead of an empty bubble
- [x] Template header photo / video / document, button-message headers and **carousels** (sideways swipe with snap, arrows, dots) use the same thumbnails and the viewer; carousel, list and button messages moved to the chat tokens (readable in dark mode)
- [x] Reactions as a small pill under the bubble (the old one logged to the console on every render)
- [x] Tests: `pages/LiveChat/__tests__/media-messages.test.tsx`

### Done on `fix/plans-checkout`: checkout with offers, GST and invoices

- [x] **Order summary before paying** (`components/subscription/CheckoutSummaryDialog.tsx`): Choose plan opens a summary from `POST /subscription/quote` (plan line, offer, CGST+SGST / IGST, total) with an **Offer code** field (codes from the admin's Billing › Offers; clear reason when a code can't be used), then **Pay ₹…** opens Razorpay for exactly that total
- [x] **My plan › Invoices**: every invoice of the company (paid checkout invoices and invoices Kyra sends), status Paid / Due / Overdue / Cancelled, **Pay** while unpaid, **View** opens the printable invoice in a new tab (print / save as PDF)
- [x] Plans page: full width, `KyraButton` for Choose plan, "Current plan" with a tick
- [x] Test: `components/subscription/__tests__/checkout-summary.test.tsx`

### Done on `fix/onboarding`: workspace setup (Figma "N1 · Onboarding", 7:203–7:220)

- [x] New `/on-boarding` flow (`pages/Onboarding/`): Personal information → Company information → Workspace goals → Connect channels → Invite team → Workspace ready. Desktop step list (288px), phone/tablet "Step N of 4" progress bar, sticky Back / Continue bar
- [x] "Continue" on Workspace goals sends **one** request that creates the workspace (company, address, GSTIN, currency, policies, your name/role/phone/photo, goals). A retry after a lost response (`409 ORGANIZATION_EXISTS`) carries on instead of failing
- [x] **Progress saved to the database:** every "Continue" on steps 1–2 saves the draft (`PUT /organization/onboarding/draft`), so there is no separate Save button. Signing in again (any device) resumes on the saved step with the fields filled; the newer copy wins against the tab's `sessionStorage` copy (kept so a refresh never loses typing). A failed save shows a "Progress not saved" warning but doesn't block. The draft is deleted when the workspace is created
- [x] **Log out** button in the top bar: saves the draft first; if that fails it asks ("Your progress isn't saved" → "Log out anyway")
- [x] Profile photo upload (PNG/JPG/WebP ≤ 5 MB) with progress, through the presigned URL
- [x] Country → state from `country-state-city`; currency follows the country; GSTIN checked only for India
- [x] Connect channels opens the existing WhatsApp / Instagram / Facebook / Chatbot settings pages; "Skip for now" per channel. Invite team uses `POST /team` (roles from `/roles`, Owner hidden, Account manager by default) and shows per-email errors
- [x] Icons from Lucide / react-icons (no Figma SVG files). "Take a quick tour" left out: there is no tour yet
- [x] `/on-boarding` is lazy-loaded: the country/state data (~690 kB) is no longer in the main bundle
- [x] The "Enable notifications" overlay no longer covers onboarding (shows once they reach the dashboard)
- [x] Removed the old `pages/on-boarding/*` (single long form) and the `console.log` calls in `ProtectedOnly`
- [x] Uploads send the exact `Content-Type` the URL was signed with (`uploadFileToS3WithPresignedUrl(…, contentType)`)
- [x] **`KyraCombobox` / `KyraSelectField`** (`components/kyra`): the one dropdown for the whole app. Field-style trigger, popover list (Radix Popover + cmdk), a search box when there are **more than 3** options (`SEARCH_THRESHOLD`), keyboard (↓/Enter/Esc, type to filter), optional `leading` (flag/icon), `hint` and `keywords`. Replaces the native `<select>` in onboarding
- [x] **`KyraPhoneField`**: searchable country picker with SVG flags (emoji flags show as letters on Windows) + calling code; as-you-type formatting; value in E.164; changing the country keeps the digits typed. Validated against the country's numbering plan (`react-phone-number-input`, already installed)
- [x] **Country detection** (`utils/detect-country.ts`, `useDetectedCountry`): time zone → country (handles old names like `Asia/Calcutta`), then the browser language region, then India. No IP lookup, nothing leaves the browser. Sets the phone country and the company country + currency until the user picks one
- [x] Required/optional markers: red `*` + "Fields marked * are required", "(optional)" tags, `aria-required` (`KyraFieldLabel`; sign-in forms unchanged)
- [x] Phone field shows numbers in international format without the code (`88204 45101`); the national format added India's trunk "0" (`088204 45101`) when the step was reopened
- [x] Onboarding form follows the available width (container queries): 688px up to the 1440 Figma desktop, then 1040px with 3-column field grids and 2-column goal/channel cards, 1280px on very wide screens; 1 column on phones
- [x] **Country code on every phone input** (`KyraPhoneField`): sign-up, phone OTP sign-in, Create/Edit contact, Add lead (phone + WhatsApp), team member, My profile, Company profile, Make a call, WhatsApp test broadcast, WhatsApp template "Call phone" button, lead-form preview. Starts on the visitor's country (time zone), follows a saved number's country, validates per country. Old `CountryCodeSelect` and the import "Default country" use the same flag picker (`KyraCountrySelect`; import still has no default)
- [x] Saved numbers in older shapes ("9876543210", "919876543210") are read as E.164 by `toE164`. Numbers the field can't read are saved unchanged unless the user types a new one (profile, team, company)
- [x] What each form sends is unchanged in shape: E.164 for contacts/leads/profiles/calls (Twilio needs it); broadcast test keeps "919876543210"; the template button keeps country / "+91" / national digits. Contacts no longer assume 10-digit Indian numbers (any country)
- [x] Dropdown lists (`KyraCombobox`) follow the dark sign-in theme (they render outside the page)
- [x] **Light / Dark / System** (Figma "Settings · Appearance" → Interface mode): one saved preference (`_kyra-theme-mode`, default System; the old sign-in-only `_kyra-auth-mode` is carried over). One sun/moon button (`KyraThemeToggle`, animated, respects reduced motion) on the sign-in screens and in the onboarding top bar: a click picks Light or Dark; choosing System again belongs in Settings → Appearance. Follows the OS live in System, syncs across tabs, survives refresh (inline script in `index.html` paints it before the app loads)
- [x] Applied only on screens built on the Kyra tokens: sign-in, sign-up, password reset, Google callback, onboarding (`useThemedScreen()`). The app loader keeps the current theme (`useThemedScreen("inherit")`), so sign-in → Google → onboarding never flashes light. **The dashboard stays light** until each module moves to `ky-*` tokens (~2,000 fixed light classes today); new redesigned screens add `useThemedScreen()`
- [x] Dropdowns/popovers on themed screens are dark too (theme is on `<html>`); app loader moved to Kyra tokens
- [x] "Enable notifications" prompt waits for the dashboard layout (`data-kyra-app-shell`). It covered onboarding after Google sign-in, because the URL still read `/dashboard` while onboarding loaded
- [x] Onboarding "Log out" no longer wraps on 360px phones
- [x] **One set of phone rules** (`utils/phone.utils.ts`, also exported from `components/kyra`): `validatePhone(value, { required, label, country })`, `phoneSchema()` for zod forms, `isPhoneValid`, `toE164`, `formatPhone`. Messages name the country and the field: "This WhatsApp number is too short for India.", "Check the country code of this phone number.", "Enter a valid mobile number for India." (`libphonenumber-js`, now a direct dependency)
- [x] `KyraPhoneField` checks the number when you leave the box (not while typing, not when empty) and clears the message once it's fixed; `validationLabel` names the field; `role="alert"` + `aria-invalid`
- [x] Used by: sign-up, phone OTP sign-in, onboarding, Create/Edit contact, Add lead (phone + WhatsApp), team member, My profile, Company profile (only when the number is edited), Make a call, WhatsApp test broadcast, WhatsApp template "Call phone" buttons (main + carousel). The template form now toasts its first error on submit (errors there had no visible message)
- [x] **Address: Country → State → City → Address → PIN** (`KyraAddressFields`, `components/kyra/kyra-address-fields.tsx`; rules in `utils/address.utils.ts`). Each list follows the one before: a new country clears state, city and PIN; a new state clears the city. City list per state from `GET /geo/cities` (search, plus "Use “…”" for towns not listed). State hidden for countries without states; PIN field hidden where there are no postal codes (UAE, Hong Kong…); label follows the country (PIN code / ZIP code / Postcode)
- [x] PIN / ZIP checked for the country's format ("Enter a valid PIN code for India."), then looked up when you leave the field: "✓ Kolkata, West Bengal", or "This PIN code is in Karnataka, not West Bengal." which blocks Continue. Unknown code → warning only; lookup down → never blocks. Before, State was a free text box when a country had no state list, and Chrome's saved addresses popped over it
- [x] Used in onboarding and Settings → Company profile (edit form now lazy; its save errors were silent, now a toast). Country/state data left the main bundle (−670 kB, −144 kB gzip)
- [x] `.env.example` added (no address keys on the frontend)
- [x] Workspace goals use the sign-in / sign-up checkbox (`KyraCheckboxBox`, the box part of `KyraCheckbox`); the whole card stays clickable with a hidden native checkbox
- [x] "Free trial isn't set up" (`TRIAL_PLAN_MISSING`) gets its own message instead of "Something went wrong"
- [x] Fixed a flaky sign-in OTP test (it typed into the outgoing password form's Email field during the step animation)
- [x] Onboarding tests: full flow + payload, validation and focus, draft after refresh, save on Continue, restore saved draft, log out (saved / save failed), server error, already-created retry, channel hand-off, failed invite

 (Figma 12 · 7:136): needs a backend endpoint first
- [x] Terms and Privacy links: now open `/legal#terms` and `/legal#privacy` (see `fix/n1-workspace-invite`); the legal text itself is still a placeholder
- [ ] "Remember me" sets the cookie lifetime only; the backend JWT expiry still decides the real session length
- [ ] Account locked / Email not verified states are ready in the UI, but the backend does not send those codes yet
- [ ] Phone OTP (SMS) needs a phone field on users and an SMS provider
- [ ] Code-split routes (`React.lazy`): the main bundle is over 500 kB, which slows the first load of every page, including login (`/on-boarding` is already split)
- [ ] Settings → Appearance "Whole workspace" + custom hex colour (needs a workspace setting on the backend)
- [ ] Remove the old `components/app-sidebar.tsx`, `nav-main.tsx`, `nav-user.tsx`, `site-header.tsx` and `pages/Profile/UserProfile/pages/Profile.tsx` once the new shell has been live for a while (no longer used)
- [ ] Migrate modules to the `ky-*` tokens one by one, then retire the legacy `--primary` (78% alpha pink) and `--radius: 0`
- [ ] Unify icons on Lucide (Tabler is used in 9 files, react-icons in 37)
- [ ] Move old buttons (`components/ui/button.tsx`, hand-written classes) to `KyraButton` module by module
- [ ] Move remaining dropdowns to `KyraSelectField` / `KyraCombobox` module by module (e.g. `components/common/CountryCodeSelect` in the WhatsApp template builder and broadcast dialog → `KyraPhoneField`)
- [ ] Address suggestions (Google Places) and company auto-fill from the email domain: waiting for API keys

### Done on `fix/sidebar-settings`: app shell + Settings (Figma "N2 Shell" 12:1028–12:1464, Settings 12:7522, Appearance 1:462)

- [x] New sidebar (`components/shell/kyra-sidebar.tsx`): dark navy, Kyra logo, workspace switcher with search, sections Home / CRM / Marketing / Automation / Grow with Lucide icons and expandable groups, Notifications + Settings footer, plan card (plan name and the monthly allowance closest to its limit, or trial days left from the real trial dates), user menu with Profile / Settings / Log out. Accent colours follow the brand theme (`--ky-brand-*`)
- [x] One menu definition for every layout (`components/shell/nav-config.ts`): each link sits behind the same permission its route checks, groups drop sub-pages the user can't open, and pages that don't exist yet (Deals, Tasks, Reports, …) are left out. The active link is the deepest match, so detail pages (`/leads/123`) and tool pages under `/settings` (`/settings/whatsapp/template-messages`) highlight the right item
- [x] Groups (WhatsApp / Email Marketing, Meta, Channels): each sub-page has its own icon and hangs off a guide line under the parent icon; the open page lights its piece of the line in the brand colour (same icons in the collapsed-rail flyout)
- [x] Collapse to a 72px rail with tooltips and hover/click flyouts for groups; remembered on the device
- [x] Under 1024px: hamburger opens the sidebar as a drawer. Phones: bottom bar Home / Inbox / Leads / Marketing / More
- [x] Top bar (`kyra-topbar.tsx`): breadcrumb + page title, search field with ⌘K / Ctrl K (now waits for a pause in typing instead of calling the API on every key), Add menu, notifications bell with unread count, help link (`VITE_SUPPORT_URL`, hidden when empty), avatar
- [x] Settings layout: from 1024px the Account / Workspace / Billing / System menu is a panel docked beside the main sidebar, styled like the sidebar groups (group icon, page icons on a guide line, open page in the brand colour). Groups fold, and the whole panel folds to an icon rail with tooltips; both are remembered on the device. Phones/tablets: scrolling tabs with icons. Tool pages under `/settings` keep their own full-width layout
- [x] Settings → Profile rebuilt: photo (PNG/JPG/WebP up to 5 MB, remove), full name, work email (read-only), phone (`KyraPhoneField`), time zone (searchable, with UTC offsets; old browser names like Asia/Calcutta shown as Asia/Kolkata). Fixes: saving showed nothing (no message, errors only in the console), the sidebar/header kept the old name until a reload, and the form posted every address field
- [x] Settings → Appearance: Light / Dark / System and the 10 brand colours, applied straight away, with a live Light + Dark preview. Saved on the device ("whole workspace" and custom colours need a server setting; not offered yet)
- [x] Tests: nav permissions and active matching, sidebar groups/rail, plan-card maths, settings menu, profile save payload and errors, appearance (143 tests in total)
- [x] Light / dark button (sun / moon) in the top bar for every app page. The dashboard opens in light until the user picks a mode; the choice is saved on the device and survives reloads
- [x] Dark mode for the older pages (`styles/kyra-dark-legacy.css`): inside the app content, dialogs and popovers, the gray/slate scales, `bg-white`, pastel backgrounds (`bg-*-50/100/200`), dark text shades and the common neutral hex colours switch to a dark palette. The brand colour no longer turns blue in dark
- [x] Rounded corners everywhere: `--radius` was `0rem` (made every `rounded-sm/md/lg/xl` square); now 10px (sm 6 · md 8 · lg 10 · xl 14)

### Done on `fix/leads`: Leads Centre list (Figma "Tables" 2:134 desktop, 2:1112 tablet, 2:1559 phone)

- [x] New list (`pages/LeadCentre/list/`): heading, Add lead (+ Import CSV), card with lead count and Export, search, Filters panel (status with live counts, stage, source, owner incl. Unassigned), created-date presets + custom range, sort (newest, oldest, recent activity, name, score), Columns (show/hide, saved on the device), removable filter chips with Clear all
- [x] Table: avatar + name + email, phone, source, stage (change it right in the row), status (Open / Pending / Closed), owner, score bar, last activity, created; sortable headers; row menu (open, copy phone, copy email). Phones get cards instead of the table
- [x] Select rows (page checkbox with mixed state, "Select all N") → bulk bar: Assign, Change stage, Export; Export alone works for "all matching"
- [x] Rows per page 10 / 25 / 50 / 100 and numbered pages
- [x] The whole query lives in the URL (`?status=pending&sort=score&page=2`), so Back from a lead returns to the same filtered page and a link can be shared
- [x] Fixes from the old list: it loaded twice on every change, search waited 2 s, the table was replaced by a spinner on every change, page size was stuck at 10, the "Today / This week / Last week" views were wrong (last week = this week), unread filter did nothing. New leads arriving live refresh the list
- [x] Loading skeleton, "no leads yet" (Add / Import), "no leads match" (Clear filters), and an error with Try again
- [x] Permissions: Add needs `leads.create`, stage/assign `leads.edit`, export `leads.export`
- [x] `ApiService` can download files (`responseType: "blob"`)
- [x] Summary cards above the list: Total leads, Open, Contacted, Follow up, Converted (with conversion %). Counts follow the search, owner, source and date filters; clicking a card filters the list (`?stage=…` / `?status=…`) and marks it active. A card whose stage is not set up in Settings → Lead status is greyed out with a hint. Phones scroll the cards sideways
- [x] Download report: a one-page-plus PDF (`list/lead-report.ts`, jsPDF loaded only when clicked) for the current filters: KPIs, leads per day (chosen range or last 30 days), and breakdowns by stage, status, source and owner. Header actions are Download report, Export, Import CSV, Add lead; on phones they fold into a "More actions" menu
- [x] "Assigned to" quick filter in the toolbar (Everyone / Unassigned / one person; several people still in Filters). With the Converted card it shows who converted what; the cards and report follow it
- [x] Icons: column headers have icons; WhatsApp, Instagram, Meta and Google Ads sources show their brand mark (name in the tooltip), other sources show their name; a lead without a name gets a person icon instead of initials
- [x] Tests: query ⇄ URL, payload, dates, loading, filtering, URL restore, bulk assign, permissions, error/empty states, summary cards, report, owner filter and icons (156 tests in total)
- [ ] Not in this pass: bulk Delete / Tag / Send WhatsApp / Send email, column reordering and pinning, Priority column (no such field yet), lead detail redesign (only phone frames in Figma)
- Old list components (`components/list/*`, `pages/leadCentre.page.tsx`) are no longer used; remove in the cleanup PR

### Done on `fix/new-account-onboarding`: new accounts skipped onboarding

- [x] Bug: after **Log out**, signing up (or in) in the same tab reused the previous user kept in memory. The route guard only loads the user when none is there, so a brand-new account was treated as already onboarded and sent to the dashboard (and a different person signing in briefly saw the previous person's workspace)
- [x] Fix (`pages/Auth/utils/auth-session.ts`): `clearSession()` on every log out (sidebar, old nav menu, onboarding page) and `saveAuthToken()` on every sign-in / sign-up / Google return now also clear the user, workspace, permissions and workspace list in memory
- [x] Checked in Chrome: log in → log out → create account in the same tab → onboarding form. Tests: `auth-session.test.ts` (158 tests in total)
- No backend change; the backend branch has the same code as `fix/leads`

### Done on `fix/onboarding-preview`: onboarding layout refresh

- [x] Form sits right next to the step list (no longer centred in the page)
- [x] Live preview on the right (1280px and wider, `components/onboarding-preview.tsx`): profile, company, address, goals, channels/team as typed, with a "Setup N% complete" bar; the section for the current step is highlighted
- [x] Background art (inline SVG, decorative only): brand glow, dot grid, contour lines; works in light and dark
- [x] Icons: each step in the list and each step heading; text fields (name, company, website, tax ID, policy links) get an icon inside the input (`AuthField` has a new optional `icon` prop)
- [x] Log out moved from the top bar to the foot of the step list, under the signed-in name and email; on phones and tablets (no step list) it stays in the top bar
- [x] Tests updated (158 in total)

### Done on `fix/notifications`: bell panel (Figma "N10 Notifications" · Bell panel 51:7777 desktop, 51:7798 phone, 51:7819 empty)

- [x] Rebuilt the panel the bell opens (`pages/Notification/`). Before, it was an `absolute` box inside the top bar, so it was positioned relative to the header, ran under/over the sidebar, was cut off or misplaced on pages with their own scroll or stacking, and was a fixed 400px (wider than a 390px phone)
- [x] Now matches Figma: a 420×600 dropdown under the bell from 640px up, full screen on phones, portaled to `<body>` (Radix Dialog), so no page can clip it or sit on top of it. Escape, a click outside or (phones) the close button closes it
- [x] Header: "Notifications" + "N unread", "Mark all read" link (disabled when nothing is unread), settings gear. The "Open filters" button that did nothing is gone
- [x] Tabs All / Leads / Chats / Email / Campaigns / System as plain labels with an underline and unread counts; they scroll sideways instead of wrapping. "Unread only" row with a switch. (Email is not in the Figma frame; kept because email bounces/replies have their own module)
- [x] Today / Earlier cards with divided rows; row = unread dot, icon per kind (or the sender's photo with the icon as a badge), title and body clamped to 2 lines, "Lead · 5 min ago", "3 new" for grouped chats. "Mute 24h" sat on top of the title and the New badge; it is now in a "…" menu in its own column (with Mark as read). "You're all caught up in this view." under the list when nothing in view is unread
- [x] Loading skeleton, empty state "You're all caught up / New updates will appear here." (Figma 51:7819), and "Couldn't load notifications" with Try again (the store now keeps `notificationsError`; the failure was only logged to the console)
- [x] Fix: notifications filed by event key (`lead.created`, `chatbot.handoff`, `whatsapp.*`) never showed under their tab (the prefix `lead` was compared with `leads`)
- [x] Light and dark from the `--ky-*` tokens (surface, border, text, `--ky-primary-text`), which switch with `.dark` on `<html>`. Was a fixed green-to-orange gradient. Note for later screens: `kyra-dark-legacy.css` only darkens *descendants* of a dialog, so a `bg-white` on a dialog/sheet panel itself stays white in dark; and the `dark:` variant only matches `<html>` itself (`&:is(.dark)`), so `dark:` classes inside the app do nothing. Use `--ky-*` tokens
- [x] Tests: helpers, portal, grouping, tabs + counts, unread only, mark all / one, mute, settings link, Escape, loading / empty / error (169 tests in total)
- [x] Top bar: the workspace name and a greeting ("Good morning, Sumit" with a sunrise / sun / sunset / moon icon, turns over on the hour) instead of repeating the page title the page already shows. The page title now names the browser tab ("Leads Centre · Kyra AI CRM")
- [x] Smaller, lighter headings: Leads Centre 32px bold → 20px semibold, summary numbers 24px bold → 20px semibold, Settings Profile / Appearance 20px bold → 18px semibold, onboarding 32 → 24px, sign-in/up headings 32 → 28px
- Backend: two indexes for the panel's query (`organizationId + createdAt`, `organizationId + isRead`)

### Done on `fix/notification-settings`: notification settings, sound, pop-ups, Notifications page, Lead Forms fix

- [x] **Settings → Notifications** rebuilt from Figma "N10" (51:7893 desktop, 51:8008 phone): "My notifications" tab with the event × channel grid (In-app / Pop-up / Sound / Browser / Email) grouped by Leads / Chats / Email / Campaigns / System, critical alerts locked on for in-app and email (lock + tooltip), phones get one card per event. "Lead alerts by source" checkboxes (saved as the source filter on New lead; Figma's "Web form" and "Website" are one source in the backend). "Save preferences" bar with Discard, enabled only when something changed
- [x] Added from the design spec (not in the frame): notification sound (4 tones + No sound, Play to preview, volume, saved on this device), browser permission status with "Allow" / how to unblock, "Send test notification", quiet hours (from / to, crosses midnight, critical alerts still come through) and email Right away / Hourly / Daily digest. The old owner set-up is the "Team alerts" tab, unchanged inside
- [x] **Notification tones** (`alerts/notification-sound.ts`): made with the Web Audio API, so there are no audio files or licences; under a second each; one sound per 1.5 s even when many notifications arrive at once
- [x] **Pop-ups** (`components/NotificationPopups.tsx`): new notifications appear top-right under the top bar (full-width banner on phones): icon, title, 2-line body, "Lead · just now", Open, ×, a 6 s countdown line that pauses on hover; critical ones stay until closed; at most 3, then "+N more · Dismiss all"
- [x] What happens on arrival follows the user's own switches (`alerts/notification-alerts.ts`): pop-up and sound when the tab is open, a browser notification instead when the tab is in the background (click opens the record), nothing during quiet hours except critical. Before, every notification fired a browser notification regardless of settings
- [x] **Notifications page** `/dashboard/notifications` (design spec 11B · 5): categories with unread counts (All, Unread, Leads, Chats, Email, Campaigns, System) as a rail from 1024px and chips below, search, Today / Earlier, Load more (20 a page), mark read / mute per row, Mark all read, Settings; filters in the URL. Linked from "View all notifications" in the bell panel and from Notifications in the sidebar footer (that link opened the settings page before). Lazy-loaded (9 kB)
- [x] **Fix: personal notifications were shown to everyone.** A notification meant for one person ("Lead assigned to you") appeared in every teammate's bell, and "Mark all read" marked it read for them too. The list, unread count, mark read and mark all now cover only shared notifications plus the user's own; live ones for someone else are ignored in the browser
- [x] **Fix: Lead Forms page crashed on load** (also on `main`): since July it read the list as `data.doc`, but the API sends `docs`, so the page hit `undefined.length`. Also: the delete dialog said "Delete Account / delete this account?" (now names the form and says leads are kept); deleting a form subtracted 1 from the total leads count; the list didn't reload when switching workspace; Edit / Delete / status showed without permission; buttons had no labels. Form builder: the "Edit" button floated above dialogs (`z-50`), the delete icon on custom fields was 48px, the preview hid optional custom fields, 2-column selects were cramped on phones
- [x] **Notifications page categories moved into a docked side panel** like Settings (All / Unread under "Inbox", Leads / Chats / Email / Campaigns / System under "Categories", unread counts, foldable groups, folds to an icon rail with a dot for unread, remembered on the device; tabs on phones). In dark mode the old list showed each category as a separate dark box with a 2px gap (the legacy dark CSS overrode `lg:bg-transparent`)
- [x] **Shared side panel** `components/shell/kyra-subnav.tsx` (`KyraSubnavPanel`, `KyraSubnavTabs`), now used by Settings and Notifications; colours from `--ky-primary-*` so the active item reads in dark mode too. Settings keeps its saved collapse state (same keys)
- [x] **Dark palette aligned**: `--ky-*` dark tokens now use the same blue-slate scale as the legacy dark CSS (`#0D1117` page, `#151A21` surface, `#2A313C` border), so the bell panel, side panels, pop-ups and settings match the rest of the app
- [x] **More breathing room:** main sidebar rows 36px with a 12px icon–label gap and 4px between rows (were 34px / 10px / 2px), more space above section labels; side panel rows the same; Notifications page rows 16px vertical padding, 16px between Today / Earlier cards
- [x] Confirm dialog (used app-wide): full width on phones with stacked buttons, icon colour per type, `role="alertdialog"` (screen readers + dark mode), and one alert's button labels no longer leak into the next
- [x] Tests: alert rules, quiet hours, tones, pop-ups, Notifications page, settings grid / save / discard / tone, Lead Forms list / delete / permissions (190 in total)
- Not in this pass: bulk select on the Notifications page; read state is still shared per notification (if one teammate reads a shared notification, it is read for everyone): per-user read state needs a backend change

### On `fix/lead-detail`: Lead details (Figma "N5" · Lead details 51:3499 desktop, 51:3595 tablet, 51:3691 phone)

- [x] **New layout from Figma**: header card with avatar, name, "Lead · stage", company and email; quick actions WhatsApp (wa.me), Call (tel:), Email (opens the email editor) and Convert; stage bar with one segment per configured stage (done stages ticked, Lost-type stages in red). Below: Contact info · Activity / Notes / Emails · AI summary, tags, tasks and deals. Three columns from 1536px, two from 1024px (side cards under contact info), one on phones (activity first)
- [x] **Edit in place**: click a stage to move the lead; name, company, job title, email, phone and website edit inline (Enter saves, Esc cancels); owner is a dropdown; copy buttons for email and phone. Everything is hidden or disabled without the Leads "edit" permission
- [x] **Notes**: always-visible composer (Note / Call / WhatsApp / Email / Message, Ctrl + Enter adds), newest first, "You" or the teammate's name. Emails tab lists sent emails with status and opens the text (no HTML is rendered)
- [x] **AI summary** card reads the fields the backend really returns (summary, Hot / Warm / Cold, next step, needs, concerns); the old card read `assessment`, which the API never sends, so priority and contact flags never showed
- [x] **Fixes**: the page needed Leads "create" permission instead of "view"; the previous lead flashed while the next loaded; a failed request showed "No leads yet · setup webhook" (now "Lead not found" or "Couldn't load this lead" with Try again and Back to leads); stages or teammates failing no longer hide the lead; the activity log reloads when the lead changes
- [x] Removed from the page: the fake Attachments list (hard-coded sample files), dead prev / next arrows and "…" button. Convert is shown but disabled until the Deals module exists; Tasks and Deals cards say they're coming rather than showing sample data
- [x] Light / dark from `--ky-*` tokens; icons on every field and action; headings 20px semibold
- [x] **Checked against the Figma exports** (`design/n5/Lead details · Desktop / Tablet / Phone.png`): WhatsApp is now the main action (filled), Convert an outline button; WhatsApp and Calls tabs added (notes logged as those types, the composer switches its type to match); on phones the actions sit in a bar pinned above the bottom tabs, as in the phone frame. Kept on purpose: no second "Lead details" page title (the top bar shows the greeting), stage labels under the bar from 640px. Tasks tab waits for the Tasks module
- [x] **Phones fixed**: the page spilled past the right edge (the grid's single column grew to its widest card, ~514px on a 360px screen, and the app's `overflow-hidden` cut it off). The Leads layout used `overflow-x-hidden`, which also broke anything pinned with `sticky`; now `overflow-x-clip`. Now `minmax(0,1fr)`; on phones the stage bar becomes a thin progress bar with "Step 3 of 6" and a stage picker (six labels didn't fit), the name wraps to 2 lines, company and email go on their own line
- [x] **Layout check in a real browser**: `e2e/lead-detail.spec.ts` opens the page at 360 / 390 / 834 / 1440px against a stubbed API, fails if anything is cut off or scrolls sideways, and saves light and dark screenshots to `test-results/`. Run `npm run test:e2e -- e2e/lead-detail.spec.ts` (add `PW_CHANNEL=msedge` to use the installed Edge when Playwright's browser isn't downloaded)
- [x] Unit tests: `src/pages/LeadCentre/__tests__/lead-detail.test.tsx` (9): layout and links (header and phone bar), stage change, inline edit, add note, log a call, read-only, not found, retry, AI summary. 199 in total
- [x] **N10 / N11 rechecked against the Figma exports** (`design/n10`, `design/n11`), fixed on this branch so it holds every earlier fix:
  - Notification settings: channel cells are now the Figma "On / Off" pills (lock on critical in-app / email); on phones each event shows a row of 5 labelled pills
  - Settings: on desktop `/dashboard/settings` opens Profile (Figma shows the form, not a hub); phones keep the card hub
  - Users: rebuilt as the Figma table (Name, Email, Role, Workspaces, Status, "…" menu with Edit / Remove), a list on phones, search over 5 people, "Invite user". The owner can't be edited or removed, and you can't remove yourself
  - Roles & permissions: role picker plus a module × action grid of tick tiles ("–" where an action doesn't apply), cards on phones, a pinned "Save permissions" bar with Discard. System roles and non-owners see it read-only; the owner can add and delete custom roles
  - **My plan crashed the whole app** when the subscription had no billing block (`Cannot read properties of undefined (reading 'currentPeriodEnd')`). Every nested field is optional now. Restyled to Figma: plan card with status badge, "Renews 30 Dec 2026" (or trial days / ends / ended), Manage plan, Cancel renewal (asks first); "Usage this month" meters (amber from 85%, red when full); what's included; payment history as a table, or a list on phones
  - Subscription plans: Figma layout: Monthly / Yearly toggle, 3 cards with limits as ticks, current plan highlighted with a "Current plan" label. After paying you land on My plan with a "Payment successful" banner; a failed or unverified payment shows "Payment failed" on the plans page (it was only a toast). Razorpay checkout uses the brand pink
  - Checked in a real browser: `e2e/settings-design.spec.ts` opens all 6 pages at 1440px and 390px, fails on clipped content, saves light and dark screenshots, and checks My plan survives a subscription without billing data. Shared stubs are in `e2e/support/app-stubs.ts`
- Not in this pass: old detail components (`Sidebar`, `DetailTabs`, `OverviewTab`, `Overview`, `DetailCard`, `Notes`, `Emails`, `Attachment`, `FollowUpsTab`, `TimelineTab`, `LeadHeader`) are unused now and go in the cleanup PR; attachments need a backend; Contact details (51:3767) reuses this layout in the Contacts pass

### On `fix/dashboard`: Dashboard home (Figma "N4 Dashboard" desktop / tablet / phone) + date range picker

- [x] **New dashboard** at `/dashboard/account/:id` (`pages/Dashboard/home/`), one API call (`GET /account/:id/dashboard`): 8 KPI cards (Total leads, New today, Open chats, Avg response, WhatsApp sent, Email open rate, Conversion, Open pipeline) with change vs the previous period (green = better; response time is better going down; rates compare in points; "No earlier data" instead of a fake +100%). Cards link to their module when the user has the permission
- [x] Charts (recharts + plain HTML bars, one brand hue per the dataviz rules): Leads over time (this period vs dashed previous period, tooltip), Leads by source (share and won / win rate per source), Lead funnel (from the workspace's configured stages; lost leads counted at the top), Busiest hours (7 × 12 heatmap of customer messages in the user's time zone), **Chats by channel** (open / unread / new per channel, links to the inbox filtered by channel)
- [x] Lists: Recent leads (open the lead), Recent conversations (open the inbox), Alerts (chats waiting over 1 h, WhatsApp windows closing within 2 h, failed messages, overdue / due tasks; "All clear" when none), Agent performance (leads assigned and won)
- [x] **Full width**: 2 KPI columns on phones, 4 from tablet, all 8 in one row from ~1500px (`@8xl`, new `--container-8xl` in `index.css`); charts 1 → 2 → 3 columns with the trend across two; the trend chart grows to fill its card
- [x] **Big numbers** (`utils/number-format.ts`): full up to 99,999, then short in the viewer's style: India "1.2L" / "34.6Cr", elsewhere "124.8K" / "2.1B"; exact value on hover and for screen readers. India is detected from the time zone (many Indian PCs say "en-US")
- [x] Range: quick Today / 7D / 30D / 90D plus the calendar for any range (up to 366 days); kept in the URL (`?range=custom&from=…&to=…`); previous numbers stay (dimmed) while a new range loads; Refresh; error banner with Try again; skeletons
- [x] **`KyraDateRangePicker`** (`components/kyra/date-range/`), Google Ads style: presets (Today, Yesterday, This week, Last 7 days, Last week, Last 14 days, This month, Last 30 days, Last month, Last 90 days, optional Any date), Start / End fields you can type in ("9 Dec 2026", "09/12/2026"), a month list that scrolls (jump-to-month menu, ‹ › arrows, keyboard: arrows / Home / End / PageUp / PageDown), hover preview, future days blocked, optional max length, Cancel / Apply. **Never off screen**: opens below, flips above, and shrinks to the space available (its panes scroll); presets become a chip row on phones. Month list is virtual (only months near the view are rendered): tests went from 27 s to 2.7 s. Light / dark from `--ky-*` tokens
- [x] Picker used in: Dashboard, Leads Centre "Created date" (replaces the small preset grid + native date inputs), Activity logs
- [x] Tests: `kyra-date-range-picker.test.tsx` (presets, typed dates, range in either order, Apply / Cancel, clear, max length), `number-format.test.ts`; `e2e/dashboard.spec.ts` at 360 / 390 / 834 / 1440 / 2256px (no clipping, light + dark screenshots), range in the URL, calendar opened near the bottom of a short screen and on a phone stays fully visible, crore-sized numbers on a 360px phone. 210 unit tests in total
- [x] **Settings vs sidebar**: the sidebar keeps day-to-day work: Home, CRM, Marketing, **Automation** (Chatbots, Chatflows, AI Agent) and **Channels** (WhatsApp, Instagram, Telegram), as separate sections, as before. Set-up pages left the sidebar for Settings, grouped like the old settings page: Workspace (incl. **Configuration**), **Integrations** (Apps & marketplace), **Developer space** (API reference, opens the live docs in a new tab via `VITE_API_DOCS_URL`; Webhooks), **Data** (Activity logs, Storage, Recycle bin). Channel and bot pages keep their own tab layout
- [x] **Search everything** (`components/shell/kyra-search.tsx`), YouTube / Zoho style: a search box in the top bar; results drop down under it as you type (pages, every Settings page, leads, contacts; ↑ ↓ Enter Esc). **Ctrl K / ⌘K** jumps to it. On phones it is a search icon that opens the box across the top bar. Replaces the old settings-page search and the old top-bar box, which never showed results (it read `doc`, the API sent `docs`; the query wasn't URL-encoded). Leads open the lead; contacts open the contacts list filtered to them (`?search=`); only records the user may view are searched. API: `GET /account/:id/search` now checks the account and permissions, escapes the query, skips deleted records and returns only the fields shown (6 per type)
- [x] **Greeting**: follows the time where the user is (time zone on their profile, else their device): a UK user sees UK time, an Indian user Indian time. A soft glow behind it and a small drawn icon change through the day (dawn, morning, afternoon, evening, night), in light and dark
- [x] **Contrast**: avatars and workspace chips use the brand's solid colour with its on-colour text (was pale brand-50 + brand-700, almost invisible on Green). e2e checks ≥ 4.5:1 for all 10 brands in light and dark
- [x] Tests: `kyra-search.test.tsx`, updated `shell.test.tsx` (incl. time zones), `e2e/shell-search.spec.ts` (sidebar sections, search box + phone, greeting at 5 times in London / Kolkata / New York, avatar contrast). 217 unit tests
- Not in this pass: the old overview components (`DashboardOverviewPage`, `DashboardHeader`, `components/charts|summary|snapshots|...`, `store/dashboard.store.ts`) are unused now and go in the cleanup PR; "Customize" (Figma) is left out until there's somewhere to save a layout

### On `fix/inbox`: Inbox / Live chat (Figma "N6": desktop, tablet, phone, chat, expired window, profile, template picker)

- [x] New inbox built from three panes (`pages/LiveChat/inbox/`): list, chat, profile. The layout follows the inbox's own width (sidebar open or closed): one column on phones (list → chat → profile page), list + chat with a profile drawer on tablets, all three on wide screens
- [x] Address holds the state: `?conversation=`, `?channel=`, `?view=`, `?message=`, `?pane=profile`. Dashboard and notification links open the chat; a chat outside the first page is fetched; unknown id shows "Chat not found"
- [x] List: search (message text too, with the match highlighted), channel tabs with counts, Unassigned / Mine / All / Unread, infinite scroll, select and delete, reply-window badge, assignee, unread count
- [x] Chat: status and assignee menus, call, hand back to bot, block, delete; take-over requests; messages paged 40 at a time (older load on scroll); day separators; internal notes (team only) and activity events in the timeline
- [x] WhatsApp 24-hour window: live countdown; once expired only approved templates can be sent (template picker: side sheet on desktop, bottom sheet on phones). Templates without variables now send (before: nothing happened)
- [x] Sending: a message shows "sending" until the server confirms; a failed send shows "Message not sent · Retry". Send & close (Ctrl+Enter)
- [x] Profile: create or open the matching lead (pre-filled form), add a follow-up task, block, tags, follow-ups, notes, shared media, previous chats
- [x] Voice notes are recorded with the browser's noise suppression, echo cancellation and level control
- [x] Light and dark; old ChatWindow / ChatList / ChatProfile files removed
- [x] Tests: `src/pages/LiveChat/__tests__/inbox.test.ts` (15), `e2e/inbox.spec.ts` (7, screenshots in `test-results/inbox-*.png`)
- [ ] Replying from the inbox works for WhatsApp only (Web chat and Instagram show notes only)

### On `fix/inbox-followups`: reply-window tabs, follow-ups, lead ↔ chat, custom date-time picker

- [x] Inbox reply-window tabs (Meta's 24-hour rule, WhatsApp and Instagram): All · Active · Expiring · Expired with counts. Expiring lists the chats closing soonest first, within 1h / 3h (default) / 12h, and by default only chats waiting on the team ("Show replied" adds the rest). Rows show a red badge under 1 hour and amber under 3. In the address: `?window=expiring&within=1&replied=1`
- [x] Follow-ups (`components/follow-ups/`): a Follow-up button in the chat header (it shows the next due time) and in the profile; quick times or any date and time; mark done, reopen, remove. A follow-up set on a chat also shows on its lead, and the other way round. The assignee gets a "Follow-up due" notification when it's due
- [x] Lead Centre: the lead page has Follow-ups and Chats cards (each chat shows its reply window and opens in the inbox; "Converted in a WhatsApp chat" when the AI agent converted it). Replaces the "Coming with the Tasks module" placeholder
- [x] Profile redesign: who → reply-window countdown with a progress bar → linked lead (stage, converted badge) → follow-ups → details and tags; notes, files and other chats folded away; Block at the bottom
- [x] **Date and time pickers:** `KyraDateTimePicker` (`components/kyra/date-time/`) is our own month calendar plus hour/minute steppers, AM/PM and quick slots, with keyboard support. **Never use the native `<input type="date|datetime-local|time">`**: use `KyraDateTimePicker`, or `KyraDateRangePicker` for ranges. Tested in Chromium, Firefox and WebKit (`PW_ALL_BROWSERS=1 npm run test:e2e`, after `npx playwright install firefox webkit`)
- [x] Chat header fits narrow columns (labels show only when there's room; Call hides under 448px)
- [x] Native date inputs replaced on `fix/layout-env-pending` (below)
- Tests: `components/kyra/__tests__/kyra-date-time-picker.test.tsx` (7), `components/follow-ups/__tests__/follow-ups.test.ts` (6), `e2e/inbox.spec.ts` (13)

### On `fix/layout-env-pending`: onboarding + settings layout, date fields, env restart

- [x] **Onboarding fits the window**: before, the whole page scrolled on screens under ~850px tall, the header scrolled away and a grey strip opened under the step list. Now the top bar, step list (with Log out) and footer stay put and only the form scrolls (`data-onboarding-scroll`); a new step starts at its top. The live preview is sticky only on windows tall enough to hold it
- [x] **Settings menu reaches its last link**: the docked menu was `100dvh` tall under a 64px top bar, so the last links (Billing) were cut off. Now `100dvh − 4rem` (also fixes the Notifications page menu)
- [x] **No native date / time inputs left.** New shared fields (`components/kyra/date-time/kyra-date-time-field.tsx`): `KyraDateTimeField` (date + time, or `showTime={false}` for a date), `KyraTimeField` ("HH:mm"), plus `parseLocalDateTime` / `toLocalDateTime` / `toLocalDate` for forms that keep strings. Used in: WhatsApp broadcast schedule, Email and WhatsApp campaign schedule, automation custom due date, WhatsApp working hours, notification quiet hours. The Contacts / calls filter uses `KyraDateRangePicker`. Unused `components/dashboard-header.tsx` removed
- [x] Env: Vite already restarts on `.env*` changes (checked); the API's watcher is fixed in the backend README
- Tests: `kyra-date-time-field.test.tsx` (5), `e2e/layout-fit.spec.ts` (6: onboarding at 1280×720 / 1440 / 834 / 390, settings menu at 1280×720 / 1440; fail on the old layout). 250 unit tests

### On `fix/lead-followups`: Leads Centre next follow-up

- [x] **Next follow-up column** (`Columns` menu can hide it): when (red "Overdue · 1d", amber "Today 3:00 pm", then the date), what, a chat icon when it was set in the inbox, and "+2" when more are open. Phone cards show the same line
- [x] **Follow-ups: All · Overdue · Today · This week** above the table, with counts (every other filter applied). Kept in the URL (`?due=overdue`), shown as a removable chip, part of "Clear all". "Today" and "This week" use the viewer's time zone (`tzOffset`); the week ends on Sunday
- [x] The list refreshes by itself when a follow-up is added, moved or done anywhere (`FOLLOW_UP_CHANGED`)
- [x] e2e helper `clippedContent` no longer flags cells of a table that scrolls sideways
- Tests: `leads-list.test.tsx` (+1, URL round-trip), `e2e/lead-followups.spec.ts` (desktop / tablet / phone, light + dark; screenshots `test-results/leads-followups-*.png`)

### On `fix/lead-forms`: Lead forms (Figma N9 "Lead form builder")

- [x] **Forms actually collect leads now.** Before, a form could be built but there was no public page or submit endpoint, so the "embed code" had nothing behind it. New public page **`/f/:formId`** (no sign-in; `?embed=1` for an iframe: no background or footer; `?theme=dark`). It posts to the API, shows every field error at once, then the thank-you message and an optional button (WhatsApp / call / email / website). Bots: hidden "website" field. In an iframe it posts its height to the parent (`kyra-form-height`)
- [x] **List** (`pages/LeadForms/LeadFormsPage.tsx`): cards with Live switch, responses (opens Leads Centre filtered to the form: `?form=`), last response, Edit, Share (copy link, copy embed code, open), Delete (asks first); search; All / Live / Off; empty and error states
- [x] **Builder** (`LeadFormBuilderPage.tsx`): field palette (contact fields on/off; add short text, long text, dropdown, checkbox, consent) · the form as visitors see it (click a field to edit label, placeholder, choices, required; move up / down; remove) · settings and embed (title, description, button text, header image, thank-you message, after-submit button, **New leads go to** a team member, Live switch, link + embed code). Email or phone must stay on. Warns before leaving with unsaved changes. View-only without edit permission
- [x] One field renderer (`lead-form-fields.tsx`) for the preview and the public page, on the Kyra kit (phone with country, dropdown, consent checkbox)
- [x] Leads Centre understands `?form=<id>` (chip "From one lead form")
- [x] Old `leadform.page.tsx`, `leadform-new.page.tsx`, `routes/call.routes.tsx` (unused) and their test removed
- Tests: `pages/LeadForms/__tests__/lead-forms.test.tsx` (8: list, live switch, delete, builder create, email/phone guard, public errors → success, closed form), `e2e/lead-forms.spec.ts` (7: list, builder, public form at desktop / tablet / phone, light + dark, embed; screenshots `test-results/lead-forms-*.png`)

### On `fix/whatsapp-settings`: Settings › WhatsApp (Figma N7 "WhatsApp Overview")

- [x] **Docked menu like Settings:** `layouts/whatsapp.layout.tsx` uses `KyraSubnavPanel` (foldable groups, icon rail, remembers folded state) and `KyraSubnavTabs` on phones. Menu in `pages/Channels/whatsapp/settings/whatsapp-settings-nav.ts`: Channel (Overview, Number & connection) · Messaging (Templates, Saved replies, Opt-in & opt-out) · Inbox (Live chat rules, needs live chat access). Nested pages (create template / reply) keep their entry active
- [x] **Overview** `/dashboard/settings/whatsapp/overview` (`settings/WhatsAppOverviewPage.tsx`, replaces the old workspace screen): 7 / 30 / 90 days; account health (connection and webhook, quality rating with what it means, messaging limit, display name status); Sent, Delivered %, Read %, Failed %, Received, New chats, each against the previous period; messages per day chart (sent and received); set-up shortcuts with warnings (rejected templates, no approved template); business profile; connection details; recent campaigns. Loading, empty, error-with-retry and not-connected states
- [x] **Every sub-page restyled on `--ky-*` tokens** (light and dark) with the same header (`settings/WhatsAppPageHeader.tsx`):
  - Templates: tabs, search, table with status badges and language. The made-up "High" health badge and the Copy / Delete buttons that did nothing are gone
  - Saved replies: real buttons (keyboard and screen reader) for favourite, copy shortcut and delete; delete asks first
  - Opt-in & opt-out: edit the reply in place (was `window.prompt`), remove keywords, one Save for the page (on only when something changed); empty and repeated keywords dropped; warns when a word is in both lists
  - Number & connection: registration status and PIN step; the page refreshes after registering; **Disconnect asks first** (it disconnected on one click)
  - Live chat rules: new header and tokens
- Tests: `settings/__tests__/whatsapp-settings.test.tsx` (8: menu, overview figures / period / empty / not connected / retry, keyword cleaning)

- [x] **Overview, round 2:** everything the old screen showed is back. **Connection status** (connected, receiving messages with **Fix now**, number registered, onboarding, official business account); **Phone number** (ID with copy, number, display name, name status, quality, messaging limit, **account mode**, number status, throughput); **Business** (business ID / name, WABA ID / name, time zone, marketing messages); **plan** (WhatsApp messaging included, AI agent). "Not receiving" is checked live with WhatsApp (it was a stale flag); when WhatsApp can't be reached it says "Couldn't check" instead of a false alarm. **Check now** re-asks WhatsApp. AI agent page is back in the menu (it was linked but switched off; restyled on `fix/chatbot`)
- [x] **Saved replies:** every media type WhatsApp sends (image, video, **audio**, document), with its formats and size limits checked before upload (`utils/canned-media.ts`). Picking a file shows a preview (picture, playable video / audio, **PDF pages**, document card) and asks **Upload this…?** first; Replace / Remove ask first too. New **edit page** (`…/canned-messages/:id/edit`), shortcut field with clash check, live WhatsApp-style preview, **Preview** dialog in the list. In the inbox, audio replies leave any text in the box to send separately
- Tests: `settings/__tests__/whatsapp-settings.test.tsx` (now 11), `components/canned/__tests__/canned-media.test.tsx` (6)

- [x] **Blank space when scrolling (all dashboard pages):** the content area wasn't positioned, so absolutely positioned bits inside a page (screen-reader labels, hidden file inputs, tooltips) were laid out against the window and stretched it; on long pages the window scrolled past the shell into blank space and the sidebar looked cut off. The scroll area (`[data-kyra-scroll]`) and `<main>` are now `relative`, and the window can't scroll while the dashboard is open (`html:has([data-kyra-app-shell])`; public pages unchanged). `e2e/layout-fit.spec.ts` reproduces it on Opt-in (fails without the fix)
- [x] **Refreshing a WhatsApp settings page opened Overview:** the route guard redirected before the connection check finished (→ Connect → Overview). It now waits for the check
- [x] Overview no longer crashes on an incomplete API answer; it shows the error with Try again

- [x] **Overview polish (dark + narrow screens):** health cells stayed inside the rounded card (they poked out of its corners), 5 across only from 1536px; name status in words under the name (was "· available without rev…"), no stray icon on neutral values; detail cards 2 across until 1800px, full IDs and names, rows put the value under the label when it doesn't fit; grids no longer overflow on phones; `timeAgo` says "just now" under a minute or when the server clock is ahead (was "-4478s ago")
- Tests: `e2e/whatsapp-settings.spec.ts` (6: overview + sub-pages at desktop / tablet / phone, light + dark screenshots `test-results/whatsapp-*.png`, nothing clipped, health cells inside their card)

- [x] **AI agent:** WhatsApp has no AI agent page of its own; the overview card opens the one AI agent in Settings › AI Agent (Automation). The old WhatsApp page stays switched off
- [x] **Full width:** WhatsApp settings pages use the whole content area (no centred max-width)
- [x] **Same controls everywhere:** every WhatsApp dropdown is the shared `KyraCombobox` (Language, variable type, header type, button types, URL type, card media, validity, chatflow / template pickers, time zone); the shared `Checkbox` and `RadioGroupItem` now look exactly like `KyraCheckbox` / `KyraRadioGroup` (app-wide); native radios use `KY_NATIVE_RADIO`
- [x] **Template builder (Figma N7):** page header + steps inside the form card (the grey sticky band is gone), one colour for done / current steps, name and language in equal halves; template builder, Live chat dialogs and working hours moved to `--ky-*` tokens and the brand colour (were teal / blue / green); info notes neutral instead of brand-pink; the WhatsApp phone preview stays WhatsApp-light in dark mode (`[data-wa-phone]`)
- [x] Inbox: audio saved replies keep the text in the box (`composer/whatsapp/utils/cannedMediaText.ts`)
- Tests: `e2e/whatsapp-settings.spec.ts` (+ Live chat rules and template builder setup / edit steps, light + dark), `utils/__tests__/cannedMediaText.test.ts` (2)

- [x] **Round 3 (Figma `design/whatsapp n7/`, 27 frames, 2026-12-10):** page header icon in the brand tint (was green); menu icons as in the frames (Phone, File, Shield, Message)
  - **Number & connection** (`pages/Setting.tsx`): number and business name inside a green / amber status panel, **Register number** inside the panel, 6-box masked PIN (shared `OtpCodeInput`, new `mask` / `compact` / `label` props), Registering… state, "WhatsApp number registered" toast, soft-red Disconnect and the in-card confirm with icon. Loading skeleton, **Couldn't load** with Try again, **Not connected** (dashed, Connect WhatsApp), **No access**. People without `whatsapp.edit` / `integrations.edit` see the status but not Register / Disconnect ("Ask an admin"). Phones: Register sits in a bar pinned to the bottom
  - **Templates** (`pages/TemplatesPage.tsx`): tabs with counts and search inside the card, sunken table head, status badges with icons (Approved, In review, Rejected, Paused, Disabled, Draft), languages in words ("English (IN)", "Hindi"), skeleton rows, empty / error states inside the card, "Showing N templates" and paging (the list stopped at 10 with no way to see more). "Action required" now includes Paused and Disabled. **Preview side sheet** (`settings/TemplatePreviewSheet.tsx`): status, category / type / language, WhatsApp's **rejection reason** in words, message in a WhatsApp phone. After creating a template you land on Templates (was Overview)
  - **Saved replies** (`components/canned/MessageTable.tsx`): "All replies" card with search, star column, type icons, Published / Draft badges, delete asks in a red row under the reply, skeleton rows, empty state with New reply, footer count. Preview dialog and the form's preview use a WhatsApp chat (beige background, green bubble, time and ticks; same colours in dark mode, `settings/WhatsAppChat.tsx`)
  - **New / Edit saved reply**: "‹ Saved replies" back link, "Reply details" card, name and shortcut full width, `/` shortcut addon with the clash error, segmented Type control (3 + 2 when narrow), hint with icon in the footer, "Preview · How the customer sees it" with a WhatsApp header bar
- Tests: `settings/__tests__/whatsapp-n7-pages.test.tsx` (11: registered + disconnect confirm, PIN register, view-only, not connected, retry, no access, tab counts + Action required filter, rejection reason preview, language / type labels, delete in row, empty state); `e2e/whatsapp-settings.spec.ts` now also covers Templates and the preview sheet (light + dark, desktop / tablet / phone)
- [ ] **Fix and resubmit** (rejected template frame): needs a template edit API (Meta `POST /{template-id}`) and the builder opening an existing template; the button is not shown until then

### On `fix/integrations`: Settings › Integrations (Figma N9 "Integrations")

- [x] **Real status, no fake directory.** The old page was a hard-coded list (Zoho, Bigin, SMS gateways, Salesforce…) with nothing behind it. Now `pages/Integration/integrations.model.ts` lists only what this CRM uses:
  - In use (status from the API): **WhatsApp Business**, **Facebook Pages & Lead Ads**, **Instagram** (through the Facebook Page), **Website chat & chatbots**, **Lead forms**, **Webhooks & API**, **Email (Amazon SES)**
  - Coming soon: **Send from your own domain** (SES domain verification, DNS records, sending records), **Exotel calling** (click to call, recordings, balance and recharge), **Google Ads lead forms**, **Google Sheets**
- [x] Cards: logo, status (Connected / Needs attention / Built in / Not connected / Coming soon), what it is connected to (number, Pages, @accounts, live bots / forms, tokens), last 30 days (chats, leads), **Connect** (opens the existing setup page), **Manage**, **Disconnect** (asks first; Facebook and Instagram share one connection and the dialog says so). Search, status chips (All / In use / Not connected / Coming soon) and category chips. Connect / Disconnect need `integrations.edit` (or the channel's own edit permission)
- [x] **Manage page** `/dashboard/settings/integrations/:key`: status, the records Kyra holds for the connection (WhatsApp: number, display name, quality rating, messaging limit, business, WABA; Facebook: Pages and whether each receives leads; Instagram accounts; bots, forms, tokens and last use), last 30 days, what it does, provider docs, Open setup / Disconnect. Warnings for a low WhatsApp quality rating or Pages that don't receive leads. Planned integrations explain what they will do
- Tests: `pages/Integration/__tests__/integrations.test.tsx` (8), `e2e/integrations.spec.ts` (3: desktop / tablet / phone, light + dark; screenshots `test-results/integrations-*.png`)

#### WhatsApp sending fixes (same branch)

- [x] **Failed-send reasons:** the "Message not sent" bubble shows a readable reason (`composer/whatsapp/utils/sendErrorMessage.ts`): offline, timeout, too large, or the server's message; raw text like `spawn …ffmpeg.exe ENOENT` is never shown. Media sends get 120 s instead of 30 s
- [x] **Emoji picker:** a popover anchored to the Emoji button (opens above it, stays on screen, Esc / outside click closes), themed from the `--ky-*` tokens in light and dark, inserts at the caret
- [x] **Templates:** `composer/whatsapp/utils/templateParams.ts` is the one source for what a template needs: header text or **header image / video / document**, body variables (each asked once), **dynamic URL** and **copy-code** buttons. Named templates now send `parameter_name` (they were always rejected by WhatsApp). No variables → sends on Use. Otherwise a themed form checks every value (required, https media link, no line breaks, code ≤ 15) with a live preview; Send stays off until it passes. Location-header and carousel templates say they can't go from the inbox. Example values are placeholders, never sent
- [x] **Lead Centre › WhatsApp button:** opens the lead's WhatsApp chat in the inbox when there is one, else wa.me on the WhatsApp number (`mobile`, then `phone`); with no number it explains instead of being a dead control
- Tests: `composer/whatsapp/utils/__tests__/templateParams.test.ts` (7), `LeadCentre/__tests__/lead-detail.test.tsx` (+2)

### On `fix/n1-workspace-invite`: workspace picker, team invitation, Terms & Privacy (Figma "N1" 01–04)

- [x] **Workspace picker** `/dashboard` with no workspace chosen (`pages/Dashboard/DashboardHomePage.tsx`). It shows outside the app shell in `components/shell/kyra-bare-frame.tsx`, with the Kyra logo and Sign out. Content:
  - "Welcome back, {name}"
  - One card per workspace: initials tile, plan badge (Pro / Starter trial), "N members · Active today", and a brand hover
  - "Create workspace"
  - "Jump to a module" (Inbox, Leads Centre, Campaigns) for the workspace used most recently
  - Card details come from one call, `GET /account/workspaces/summary`; the list still renders if that call fails
- [x] **Accept team invitation** `/invite#token=…` (`pages/Invitation/AcceptInvitationPage.tsx`, public):
  - The token is read from the `#fragment` and removed from the address bar
  - Shows "{inviter} invited you to {workspace}" with the role, then Decline / Accept
  - States: checking, invalid link, expired, already declined, joined, declined
  - Accept while signed in as someone else ends that session first
  - A new user without a password is sent to set one (`/reset-password#token=…`)
- [x] **Terms & Privacy** at `/legal` (`/terms`, `/privacy` and `/privacy-policy` open at their section; `pages/Legal/LegalPage.tsx`, public): "On this page" contents list and Back to Kyra. Linked from the sign-up checkbox (opens in a new tab) and the auth footer
- [x] `utils/url-token.ts`: one helper for `#token=` links (reset password and invitation)
- Tests: `pages/__tests__/n1-pages.test.tsx` (10). Screenshots: `e2e/n1-pages.spec.ts` (`test-results/n1-*.png`: desktop / tablet / phone, light + dark, picker hover)
- [ ] **Legal copy:** the page shows a "Draft layout · approved legal copy required" banner with bracketed placeholder text, as in the design. Replace `LEGAL_SECTIONS` with approved text and set `LEGAL_DRAFT = false`

### On `fix/settings-workspaces`: Settings › Workspaces (same look as the N1 workspace picker)

- [x] **Settings › Workspaces** (`pages/Settings/workspaces/WorkspacesSettingsPage.tsx`) replaces the old `pages/dashboard.page.tsx` (removed). No separate Figma frame: it reuses the N1 picker cards (`components/workspace/workspace-display.ts`, now shared with the picker).
  - The workspace you're in comes first, marked "Current". Each card shows plan, email, "N members · Active …", Open workspace, Edit and Delete
  - Loading, empty, and error-with-retry states. Actions show only with `accounts.create / edit / delete`
- [x] **Create / Edit dialog:**
  - Checks the name (2–60 characters) and email before sending. A taken email shows on the email field
  - Plan limit (403) shows "See your plan"
  - Renaming the current workspace updates its name in the app
  - The picker's "Create workspace" opens it directly (`?create=1`)
- [x] **Delete** only after typing the workspace name. The workspace you're in and your only workspace can't be deleted; the dialog says why
- [x] Dialogs use `--ky-*` surface tokens (the shared dialog's `bg-background` isn't themed for every page)
- [x] **Fix: "Create workspace" on the picker broke the page.** It sent you to Settings › Workspaces before any workspace was open. Workspace permissions load only after one is opened, so the page showed a spinner forever and the menu hid "Workspaces". Now:
  - Create opens a dialog on the picker itself (`components/workspace/workspace-editor.tsx`, shared with Settings)
  - Settings › Workspaces and its menu item check the user's organisation permissions (`RequirePermission orgLevel`, `settingsGroupsFor(…, orgPermissions)`), so the page opens with no workspace chosen
- [x] **Plan limit shown up front** (`components/workspace/workspace-quota.tsx`): "2 of 3 workspaces used on your Pro plan" on the picker and in Settings. When the plan is full, Create is disabled with "Upgrade to add more". The server already refuses extra workspaces (`POST /account` → 403); that message still shows in the dialog if it happens
- [x] **`KyraButton`** (`components/kyra/kyra-button.tsx`), from the design system "Button hierarchy":
  - Variants: primary, secondary, ghost, danger (soft), danger-solid, link
  - Sizes: sm, md, lg, icon, icon-sm
  - `loading` + `loadingText`, and `asChild` for links. `kyraButtonClass()` gives the same classes for other elements
  - The WhatsApp settings button constants, the workspace pages, the picker and the invitation page use it. **Use it for every new button**
- Tests: `pages/Settings/__tests__/workspaces-settings.test.tsx` (11), `components/kyra/__tests__/kyra-button.test.tsx` (5), picker limit and dialog in `pages/__tests__/n1-pages.test.tsx`; e2e repeats the reported steps (no workspace → Create → dialog; Settings › Workspaces opens). Screenshots: `e2e/settings-workspaces.spec.ts` (`test-results/workspaces-*.png`: desktop / tablet / phone, light + dark)

### On `fix/email`: Gmail-style compose window (part 1 of the N8 email work)

- [x] **New compose window** (`components/email/compose/EmailComposeWindow.tsx`). It replaces the old lead `EmailEditor`, which is removed. That editor called a missing AI endpoint, used `alert()`, had a hard-coded sender name, and its Attach / Schedule / Template buttons did nothing
  - Opens from anywhere with `useEmailCompose().openCompose({ leadId, title, to })` (`compose.store.ts`). It is mounted once in `AppLayout`. The lead page's Email buttons use it
  - Docked bottom-right like Gmail. It can be minimised to a bar, made full screen (with a backdrop), or closed (the draft is kept). On phones it fills the screen
  - **From** line shows "Name · Workspace" and where replies go (your own address)
  - **To / Cc / Bcc** chips (`recipient-field.tsx`): paste a list (`Name <a@b.com>, …`), Enter / comma / Tab to add, Backspace to remove. Bad addresses turn red; duplicates are skipped (case-insensitive)
  - **Attachments:** paperclip or drag-and-drop onto the window. Files upload straight to S3 with a progress bar and get a file-type icon. 7 MB total, allowed types only
  - **Write with AI** (`ai-assist.tsx`): describe the email, or one tap to rewrite / shorten / elaborate / make formal / friendly / fix grammar. Shows a preview first, then Insert or Try again
  - **Templates:** pick from Email marketing templates; asks before replacing text you've written
  - **Send** with **Undo** (5 s). If sending fails, the message comes back into the window. **Schedule send** (`schedule-menu.tsx`): tomorrow morning / afternoon / Monday, or pick a date and time (`KyraDateTimePicker`). A scheduled email can be cancelled from the toast and comes back for editing
  - Formatting bar (toggle with the **T** button) sits under the text. Ctrl/⌘ + Enter sends; Esc minimises
  - Drafts autosave on this device per workspace + lead, and come back with "Start over"
  - Says what's missing before sending (recipient, subject, message, uploads still running)
- [x] **Security:** stored email HTML was rendered as-is (stored XSS). Lead emails, template previews and campaign previews now go through `utils/sanitize-html.ts` (same rules as the server)
- Tests: `components/email/compose/__tests__/compose.test.tsx` (17: parsing, checks, undo, failed send, minimise, draft restore, sanitizer, signature on send, "Add a signature" link, template empty state links to a new template). Screenshots: `e2e/email-compose.spec.ts` (`test-results/email-compose-*.png`: phone / tablet / desktop, light + dark, with AI, templates, full screen and minimised)

### On `fix/email` (part 2): the N8 Email marketing screens, groups, signatures, Contacts

- [x] **Email sub-menu** (`nav-config.ts`): Overview · Campaigns · Groups · Templates · Automations · Deliverability · Suppression · Signatures. The old `Header` and its charts are removed; "Audiences" now redirects to Groups
- [x] **Shared editor** (`components/email/editor/`): `RichEmailEditor` (Write / HTML / Preview tabs) is used by campaigns, templates, automation emails and signatures
  - Insert bar (`insert-tools.tsx`): emoji, picture (upload, paste or drop; PNG / JPG / GIF / WebP up to 2 MB, stored publicly so inboxes can load it), link (`LinkDialog`, fixes `kyracrm.com` → `https://…`, turns an address into `mailto:`, refuses `javascript:`), Google Drive link (`DriveDialog`, explains "Anyone with the link"), merge tags (`{{name}}`, `{{firstName}}`, …)
  - Designed HTML (tables, inline styles) opens in the HTML tab and asks before switching to Write, so a design isn't flattened
  - Editor classes (`ql-align-*`, `ql-indent-*`, sizes) become inline styles, because inboxes ignore classes. `EmailPreviewFrame` shows the email in a sandboxed, always-white frame
- [x] **Compose window additions:** the same insert bar (emoji, picture, link, Drive); **signatures** under the message with a menu to switch or remove one, or manage them; "Add a signature" when there are none. With no templates, the Templates menu shows a **Create a template** button that opens the template editor directly (`templates?new=1`)
  - Attachments are real email attachments (sent in the email itself, 7 MB in total). Pictures in the body are links to a hosted image, so they don't count toward the 7 MB
- [x] **Campaigns** (`campaign.page.tsx`): status tabs with counts, search, a table on desktop and cards on phones; the row menu has View report, Edit, Duplicate, Pause / Resume, Cancel and Delete
- [x] **New campaign** (`CreateCampaign.page.tsx`): five steps
  - Setup: subject, preview text with an inbox preview, from, reply-to
  - Audience: groups, filters or everyone, with a live count
  - Content: write it, or start from a template
  - Review: a checklist, desktop and phone preview, and a test send to up to 5 addresses
  - Send now (asks first) or schedule it
  - Saves as you go (`?draft=`). `?group=` and `?template=` pre-fill it
- [x] **Campaign report** (`CampaignDetail.page.tsx`): Overview, Recipients, Bounces and Email tabs; refreshes every 15 s while sending; Export CSV
  - Overview: KPI cards (recipients, delivered, opened, clicked, bounced, unsubscribed), opens and clicks over time, a funnel you can click, links, devices and inbox apps
  - Bounces: hard vs soft, reasons with SMTP codes, bounces by domain
  - Recipients: filters (opened, clicked, not opened, hard / soft bounce, …), search, and each person's timeline
- [x] **Groups** (`groups.page.tsx`, `group-detail.page.tsx`, `components/group-import.tsx`): create a named group (e.g. "Christmas festival offer group") with a colour
  - Add people four ways: upload CSV / XLSX (up to 10 MB), a shared Google Sheet link, paste a list, or pick from Contacts (by source / status). There is a column-matching step with sample rows
  - **Check addresses**: free checks for syntax, throwaway domains, typos ("Did you mean gmail.com?"), role addresses and whether the domain accepts mail. Each address is marked Working, Risky, Not working, Unknown or Not checked
  - Remove everything that isn't working in one click. Export working, not working, or everyone (same columns as imported)
  - The paid mailbox check is shown as a quote only (about $0.01 an address); it isn't turned on
- [x] **Automations** (`automations.page.tsx`, `automation-builder.page.tsx`)
  - Triggers: joined a group, new lead, or new contact
  - Steps: Wait, Condition (opened / clicked), Send email. Steps are locked while an automation is live
  - Start from a recipe (welcome, new lead) or a blank flow
- [x] **Deliverability** (`deliverability.page.tsx`): domain status, DNS records with copy buttons and status pills, and SPF / DKIM / DMARC explained
- [x] **Templates** (`templates.page.tsx`, `CreateTemplateDialog.tsx`): cards with previews, categories, search; Use in a campaign / Edit / Duplicate / Delete. `?new=1` opens the editor
- [x] **Suppression** (`suppression.page.tsx`): counts by reason that act as filters, search, add, and "Allow again". Unsubscribes and spam complaints can't be lifted unless they were added by hand
- [x] **Signatures** (`signatures.page.tsx`): up to 10; edit, delete, and choose a default. The default signature is added to new emails
- [x] **Contacts** (`contacts.page.tsx`, `Contact/pages/ContactDetailsPage.tsx`, `Contact/components/AddToGroupDialog.tsx`)
  - List: search, source and status filters, and a sticky bar for selections (Email, WhatsApp, Add to email group, "Select all N"). A table on desktop, cards on phones
  - **Email these contacts / Add to email group**: name a new group or pick one, then "Write the email" opens a campaign for that group
  - **Contact details** (`/contacts/:id`, Figma N5 layout): header with emails / opened / clicked, quick actions (WhatsApp, Call, Email, Add to group, Edit), info, a timeline and emails tab, email address health (bounces, suppressed), and groups with each address's check result
  - `ContactPopup` and `WhatsAppBroadcastDialog` restyled with the Kyra controls (light + dark). Unused `BroadcastChannelDialog`, `EmailBroadcastDialog` and the old email-marketing store are removed
- [x] **Table headers have icons** (`components/kyra/kyra-th.tsx`, `KyraTh`): Contacts, Campaigns, Email overview, campaign report, group members, Suppression
- [x] **Compose From line** (`FromRow`): shows your own address with a check once it's connected. Otherwise it says what people see (`"Asha Rao via Northstar" <shared address>`) and links to **Send from your own email** (Deliverability with your domain filled in). There are separate messages for "waiting for DNS" and Gmail-type addresses
- [x] Group members show accented domains readably (`ana@compañía.es`) and "Imported as …" when the sheet's spelling was cleaned
- Tests: `components/email/editor/__tests__/editor-helpers.test.ts` (pictures, Drive links, links, designed HTML, class inlining) + the compose tests above

### On `fix/webhooks`: Settings › Developer space › Webhooks
- [x] **API tokens** (`pages/Developer/Webhook/`): several per workspace, each with a name and description, Active / Paused state, prefix, created and last-used dates. Creating one no longer stops the others. Plan usage meter ("3 of 5"); at the limit, Create is disabled with an upgrade link.
- [x] **Pause / play** per token (optimistic, rolled back if saving fails), **delete** with a confirm.
- [x] **Show token**: full token once in a dialog after creating; later via "Show token", which asks for a 6-digit code emailed to the user (then free for a few minutes). Copy buttons fall back to a hidden textarea where the Clipboard API is blocked.
- [x] Developer guide: webhook address with copy, code samples (cURL, JavaScript, Node.js, HTML form) with a `YOUR_API_TOKEN` placeholder (never the real token), "Send a test lead" filled with the token just created or shown. Full width; light / dark / phone checked.
- [x] Tests: `pages/Developer/Webhook/__tests__/webhook.test.tsx` (8).

### On `fix/settings-data`: Settings › Data (Activity log, Storage, Recycle bin), API reference, faster tests
- [x] **API reference**: Settings › Developer space › "API reference" and the webhook guide's "Full reference" open the backend's live docs at `<VITE_API_URL>/api/docs` (`apiDocsUrl()` in `pages/Settings/settings-nav.ts`; the old link missed `/api`). `VITE_API_DOCS_URL` overrides it.
- [x] **Activity log** (`pages/Settings/activityLogs/ActivityLogsPage.tsx`): Kyra layout, entries grouped by day (Today / Yesterday / date), an icon and colour per action (light + dark tokens; the old config colours were light-only), record and action badges, who did it (user, automation, system), "View changes" opens the changed fields. Filters: search (waits for a pause in typing), record type, action (`KyraSelectField`), dates (`KyraDateRangePicker`), Clear. Loading, empty, filtered-empty and error states. The lead details timeline still uses `ActivityLogLists` / `ActivityLogItem` (unchanged).
- [x] **Storage** (`pages/DataAdministration/storage.page.tsx`): was made-up numbers. Now real counts per module from `GET /account/:id/storage`: totals, approximate size, media size, recycle-bin count (links to it), modules grouped CRM / Inbox / Automation / Email / System with a bar each, "Updated x ago" and Refresh (recounts). The fake `components/Data|Email|Media.tsx` are gone.
- [x] **Media files** (`components/MediaLibrary.tsx`): Photos · Videos · Voice notes & audio · Documents · Email attachments, each with count and size; a type opens its files in a grid that adds columns on wider screens (2 on a phone, ~10 at 2400 px), newest first, Load more. A file opens in a preview: photo, video player, audio player, PDF / text inline, Word / Excel / PowerPoint with Open / download. Files WhatsApp no longer serves show "Preview unavailable" instead of a broken image.
  - **Upload files**: checked here first (type by extension, size: photos 5 MB, audio 16 MB, videos and documents 100 MB), uploaded straight to S3 with progress, then the server checks the stored file (type, size, first bytes) before keeping it.
  - **Delete**: "Move to recycle bin" (hidden at once, restorable for 30 days, then deleted for good) or "Delete forever". The recycle bin lists files with their type (Photo, Email attachment, …). Needs `storage.edit` (new permission; owners have it).
  - A chat message whose file was deleted says "Photo removed to free up space".
- [x] **Webhook code samples**: lighter panel with a visible scrollbar, so it's clear long commands scroll sideways.
- [x] **Show token code**: the dialog says where the code goes before sending ("aa•••@domain, the email you sign in with"); the email says what it's for.
- [x] **Recycle bin** (`pages/DataAdministration/recyclebin.page.tsx`): list with type icon, deleted-when and "Deleted in N days" (amber at 3 days or fewer), select all / some, restore or delete forever per row or in bulk, "Empty recycle bin"; deleting asks first. Says when some records had already expired.
- [x] **Faster, steadier tests**: Vitest runs on worker threads with the dependency optimizer (`vitest.config.ts`), the register tests paste instead of typing (they timed out under load). Full run ~123 s → ~85 s. New scripts: `npm run test:changed` (only tests touched by uncommitted changes) and `npm run test:related -- <files>` (tests that import those files) for day-to-day work; the full `npm test` once before a release.
- [x] Tests: `pages/DataAdministration/__tests__/data-pages.test.tsx` (7), `media-library.test.tsx` (8), `pages/Settings/activityLogs/__tests__/activity-logs.test.tsx` (4), Settings API reference link (1), webhook reveal email (1).

### On `fix/inbox-whatsapp-look`: chat bubbles look like WhatsApp (cut from `fix/settings-data`)
- [x] **Chat colours** (`--ky-chat-*` in `index.css`): WhatsApp's own palette in light (beige wall, white incoming, light-green outgoing) and dark (near-black wall, grey incoming, dark-green outgoing), in place of the pink theme. Older pieces inside a bubble that used `bg-white` / `text-gray-*` are corrected in dark mode.
- [x] **Bubbles** (`components/Messages/MessageWraper.tsx`): border, soft shadow and a tail, so each message clearly starts and ends; long words and links wrap instead of widening the chat.
- [x] **Failed send**: the error sits in a red box inside the bubble (`role="alert"`) with Retry; long Meta URLs become short links ("Meta Business settings") so the text stays readable on a phone.
- [x] Template messages (header, body, footer, button list), quoted replies (green bar), day pills, the 24-hour window pill and the "Only approved templates can be sent" notice use the chat tokens and read well in dark mode. Template previews in the picker and variable pop-up use the outgoing bubble style.
- [x] Fixed: the template pop-up crashed on a template without a name.
- [x] Tests: `pages/LiveChat/__tests__/message-bubble.test.tsx` (4).

### On `fix/email-templates`: Email templates, email PDF reports (cut from `fix/chatbot`)
- [x] **Templates** (`pages/EmailMarketing/templates.page.tsx`): key numbers (templates and how many are in use, emails sent from them, open and click rate, best open rate with 20+ sent), sliding category tabs with counts, sort (recently edited, most sent, best open rate, name), search by name or subject. Each card shows the preview, category, draft state, sent / opens / clicks and where it's used ("Used in 2 campaigns and 1 automation", last used). Category, sort and the "new" dialog are kept in the address.
  - **Preview sheet**: results (campaigns, sent, delivered, opens, clicks, bounces, unsubscribes, last used), the automations that send it, the full email with its preview text; Edit and "Use in a campaign".
  - **Delete** asks in a dialog (it was a browser `confirm`) and says that campaigns and automations keep their own copy.
  - Older categories (Marketing, Transactional, …) show their name and stay selectable when editing such a template; saving General / Promotion / Offer / Welcome / Event works again (the backend refused them).
  - Card and campaign-picker thumbnails filled only half their width.
- [x] **PDF reports** (`ui/email-report.ts`, shared `src/lib/pdf-report.ts`): "Download PDF" on Templates (totals, open rate by template, every template with its results, automations using them), on the email **Overview** (the period's KPIs with change, funnel, emails per day, daily table, campaigns, deliverability score) and on each **campaign report** (sender and audience, KPIs, funnel, opens over time, links clicked, devices, mail apps, bounce reasons and domains).
- [x] Light and dark, desktop and phone checked (`e2e/email-templates.spec.ts`, which also downloads the three PDFs).
- [x] Tests: `pages/EmailMarketing/__tests__/email-templates.test.tsx` (7), e2e (3).

### On `fix/chatbot`: Chatbots list + builder (cut from `fix/whatsapp-campaigns`)
- [x] **List** (`pages/Chatbots/ChatbotsPage.tsx`, also at Settings › chatbot): cards with name, description, attached flow (warns when it's a draft), created date, on / off switch (sends only `{ status }`), Edit, ⋯ menu (copy install code, manage flows, delete with a clear confirmation; it used to say "Delete Account"). Search, counts, loading / empty / error states.
- [x] **Builder** (`pages/Chatbots/ChatbotBuilderPage.tsx`, `/chatbot/create` and `/chatbot/:id/builder`): one page with a jump bar (Basics · Look · Launcher · Messages · Behaviour · Branding · Install) instead of the in-page tab bar, and a sticky **live preview** (`ChatbotPreview.tsx`) of the widget on a mock website. Basics (name, on / off, description, conversation flow), Look (main colour swatches + hex with readable text colour picked automatically, bot text colour, font, size, corners, times, picture), Launcher (position, animation, button, size, label), Messages (welcome, didn't understand, connecting, end of chat: these were never editable), Behaviour (auto-open, start, language, reply speed, typing, rating, transcript, voice notes), Branding, Install code (HTML and Next.js, copy).
  - Fixed: the brand text field was enabled by "Powered by" instead of "use your own text"; sliders showed no value (now plain choices); native colour / number inputs replaced; after create the page stayed on "create" (now opens the new chatbot); unsaved-changes bar with Discard; read-only for people without edit access; "not found" page.
  - Old `components/chat-bot-builder*.tsx`, `chatbot-preview.tsx`, `chat-bot-integration.tsx`, `pages/chat-bot.page.tsx`, `chat-bot-new.page.tsx` removed.
- [x] Light and dark, desktop and phone checked (`e2e/chatbots.spec.ts`). The widget preview keeps the widget's own colours in dark mode.
- [x] Tests: `pages/Chatbots/__tests__/chatbots.test.tsx` (11), e2e (2).

### On `fix/chatbot` (part 2): Chatflows list + flow editor
- [x] **List** (`pages/ChatFlows/ChatFlows.tsx`, replaces `FlowTable` / `FlowHeader`): cards with status (Live / Draft / Archived), step count, who uses it (chatbots, WhatsApp auto-reply), last edit; sliding status tabs with counts, search; ⋯ menu: edit, make a copy, make live, move to drafts, archive / restore, delete (says who stops using it). "Draft with AI" opens the editor with the AI dialog. View-only users see no change actions.
- [x] **Editor frame** (`components/chatFlowEditior/ChatbotFlowEditor.tsx`): new top bar (back, rename, Live / Draft / Unsaved changes, steps and version, Draft with AI, Add step, Save draft, Make live / Update live flow), the canvas below it (it used to sit under the bar), fits the flow on open, new steps drop in the middle of the screen, Ctrl+S saves, a warning before leaving with unsaved changes, the name asked before the first save, the address changes to the saved flow, validation opens the step that needs fixing.
  - Step library and step settings dock inside the canvas; their colours (and the nodes') follow light / dark (`--ky-*` tokens; the settings panel was dark slate in light mode and white-on-white in dark mode). Canvas, controls and mini map styled in `flow-editor.css`.
  - Fixed: the permission check only ever looked at "create"; publishing without a name; a reload after the first save lost the new flow; the "jhg" validation message.
  - The Settings breadcrumb bar is gone on Chatflows and AI Agent (they have their own headers).
- [x] Light and dark, desktop and phone checked (`e2e/chatflows.spec.ts`).
- [x] Tests: `pages/ChatFlows/__tests__/chatflows.test.tsx` (7), e2e (2).

### On `fix/chatbot` (part 3): AI Agent studio
- [x] **Frame** (`pages/Settings/ai-agent/AiAgentPage.tsx`): new header (AI agent name, Live / Draft, Save draft and Go live as `KyraButton`s with spinners), sliding section tabs with icons (Profile, Voice, Skills, Knowledge, Actions, Settings; `KyraSlidingTabs`, sticky), the "draft not live yet" note in warning colours, sections centred up to 896 px. The fixed pinkish-grey background is gone.
- [x] **Test chat**: docked on the right on wide screens; below 1024 px a "Test agent" button opens it as a slide-over (Esc, backdrop or × closes). It was 360 px wide on every screen, so phones could not use the page.
- [x] **Light / dark**: every hard-coded slate / white / red / amber / green colour across the 21 studio files moved to `--ky-*` tokens (status chips use the success / warning / danger tokens).
- [x] **Controls**: dropdowns are `KyraCombobox` (voice preset, response length, contact attribute, connect an API, action sensitivity, request method, auth), buttons are `KyraButton`, checkboxes are the Kyra box; icon-only buttons have names for screen readers.
- [x] **Phone height**: full-height pages (AI Agent, the flow editor) now leave room for the phone bottom bar; before, their bottom edge sat under it.
- [x] Backend checked: every AI agent route sits under `/account/:accountId` with a permission check, and versions and knowledge are looked up within that workspace's own agent. No changes needed.
- [x] Light and dark, desktop and phone checked (`e2e/ai-agent.spec.ts`).
- [x] Tests: `pages/Settings/ai-agent/__tests__/ai-agent.test.tsx` (5), e2e (2).

### On `fix/whatsapp-campaigns`: WhatsApp marketing (Figma N7: overview, campaigns, templates, PDF reports), Exotel logo, deploy guide (cut from `fix/inbox-whatsapp-look`)
- [x] **Deploy guide**: `DEPLOY.md` (frontend steps, `VITE_*` keys, backend first) next to `crm-backend/DEPLOY.md`; read both before any deploy.
- [x] **Exotel logo**: the traced SVG (46 KB, 145 paths) reduced to 3 KB, two shapes, same look (`src/assets/logos/exotel.svg`); shown on the Integrations card (Exotel stays "coming soon"). Calling has no other screen yet.
- [x] **Campaigns list** (`pages/WhatsappMarketing/campaigns.page.tsx`): status tabs with counts, search, table (recipients, delivered, read, replied with rates), cards on a phone, ⋯ menu (report, edit, pause, resume, cancel, delete with confirmation), pagination. The in-page tab bar is gone (the docked menu has those links).
- [x] **Create / edit** (`CreateCampaign.page.tsx`, drafts at `?draft=<id>`): Details · Audience · Template · Preview · Schedule, with a step bar that shows what is done. Audience: all contacts, by source / tag (chips with counts), or a follow-up; skip opted-out; live count and over-quota warning. Each template slot gets an editor (fill with name / field / same text, fallback, header photo link, link ending). Phone preview in WhatsApp colours for a sample contact, "Send a test" to any number, send now or schedule (`KyraDateTimeField`), cost estimate, Save draft.
- [x] **Report** (`CampaignDetail.page.tsx`): funnel with drop-off, failed / opted out / cost, failure reasons with "can retry / won't retry", recipients with status tabs, search and the reason for each failure. Actions: Retarget unread, Retry failures, follow up on no-reply, edit, pause, resume, cancel. Updates every 10 s while sending.
- [x] **Overview** (`pages/WhatsappMarketing/index.tsx`, replaces the old dashboard): 7D / 30D / 90D switch (sliding highlight, kept in `?range=`), the WhatsApp number strip (quality rating, messaging limit used, reachable contacts), six KPIs with change vs the previous period (sent, delivered, read, replied, failed, opted out), sending / scheduled campaigns with progress, the sent → delivered → read → replied funnel, how fast people respond (time to read / reply, read within an hour, best hour and day), a chart per day, reads and replies by hour or weekday, why messages failed, campaigns in the period, templates that work, and estimated cost (per read, per reply).
- [x] **PDF reports** (`src/lib/pdf-report.ts`, shared; `ui/wa-report.ts`): "Download PDF" on the Overview (the period's numbers, funnel, daily table, hours, failures, campaigns, templates, cost) and on each campaign report (summary, funnel, failure reasons, every recipient with failed ones first). jsPDF is loaded only when asked.
- [x] **Templates** (`templates.page.tsx`, at Broadcast › Templates; replaces the old email-template page `pages/MessageTemplates` and `layouts/templates.layout`): approved / in review / needs action / best read rate, status tabs with counts, category filter, search, per template the campaigns, sent, read and reply rates and last use, preview sheet with the campaign results, and "Use in a campaign" for approved Marketing templates (opens Create with it chosen, `?template=<id>`). Cards on a phone. `/broadcast/templates/mytemplates` redirects.
- [x] **Sliding tabs** (`KyraSlidingTabs` in `components/kyra`): the highlight box slides to the chosen tab (arrow keys, follows resizes, no motion with reduced motion). Used on the campaign and template status tabs and the Create step bar.
- [x] **Create step bar** stays at the top while scrolling and marks the step being read (`hooks/useScrollSpy.ts`); clicking a step scrolls to it.
- [x] Light and dark, desktop and phone checked (`e2e/whatsapp-campaigns.spec.ts`).
- [x] Tests: `pages/WhatsappMarketing/__tests__/whatsapp-campaigns.test.tsx` (10), `whatsapp-overview.test.tsx` (9: overview, PDF, templates, sliding tabs), e2e (4).

### On `fix/settings-company-config`: Settings › Company details + Configuration (N11 settings frame), dev speed

- [x] **Dev server speed**: the first page load after `npm run dev` went from ~58 s to ~14 s (dependency cache cleared) and ~4 s on a normal restart, with 343 modules instead of 1,434. Route pages are `React.lazy` (`routes/*.tsx`, with `<Suspense>` in `root.layout` / `app.layout`); the React Compiler runs in `vite build` only; `server.warmup` compiles the entry and app shell at start. Sign-in and reset-password pages stay eager
- [x] **Company details** (`pages/Settings/company/CompanySettingsPage.tsx`, replaces `pages/Profile/CompanyDetails.tsx` and its components): one form in cards (Company + logo, Business details, Business address, Policies, Organization ID with copy), the onboarding fields and rules (`validateCompany`, `KyraAddressFields`, `KyraPhoneField`, `KyraSelectField`), GSTIN for India. Industry and size stay optional for older companies. A save bar sticks to the bottom only while there are unsaved changes (Discard / Save). View-only without `organization.edit`. Loading, error + retry, light and dark. Saving also updates the company name in the signed-in user
  - Fixed: every save failed on the server (`Unknown fields: logoUrl`, and an empty `slug` was required); errors were silent
- [x] **Configuration** (`pages/Settings/configuration/`): three pages in a "Configuration" group of the Settings menu (Lead statuses · Conversation statuses · Automations at `/settings/configuration/:section`; `/configuration` and old `?tab=` links redirect), no tab bar and no second sidebar. Company details and Configuration use the full width; the company cards lay fields out 1 → 2 → 3 across by the card's own width (container queries), since the docked menus change the page width
  - Statuses: one `StatusSection` for both lists (they were two copies). **Drag to reorder** (dnd-kit, also keyboard), saved at once. System statuses can be renamed and recoloured but not deleted. `StatusDialog`: name, the key it will be saved as, 15 swatches or any `#RRGGBB`, live preview, duplicate names caught before the API. Delete asks first. The fake "default status" checkbox and the "drag to reorder" tip that did nothing are gone
  - Automations: cards showing trigger, conditions and actions, Running / Paused / Draft, an on/off switch, a ⋯ menu (Publish / Move to drafts, Edit, Delete with confirmation)
  - Builder: a real dialog (focus kept inside, Esc closes) with a stepper; `KyraSelectField` everywhere (the shadcn `Select` is gone), `KyraCheckbox` value lists (replaces `ui/MultiSelect`), text values as chips, missing fields shown on Next, and a review that shows names instead of ids
  - Fixed: saving an edited automation switched a paused one back on; changing the trigger to the same one dropped its conditions; Add lead showed whichever status list Settings had open last (now always lead stages)
- Tests: `pages/Settings/__tests__/company-settings.test.tsx`, `configuration-settings.test.tsx`

### On `fix/whatsapp-connect`: WhatsApp connect page in the new design (Figma "N7 · WhatsApp settings · Number & connection", cut from `fix/chatbot-tracking`)

- [x] **Connect page = "Not connected" state of Number & connection:** `/settings/whatsapp` now opens inside the docked WhatsApp menu (it sat outside it, with the old glow, floating dots, "why connect" and steps blocks), with **Number & connection** marked as the current page (`aliases` in `whatsapp-settings-nav.ts`). Page header + dashed card "WhatsApp isn't connected to this account" + **Connect WhatsApp**, as in Figma; light and dark, desktop / tablet / phone tabs
- [x] Connecting: the button shows "Connecting…" while Meta's window is open and the number is linked; closing Meta's window just resets it; API errors and a blocked Facebook script (ad blocker) show a clear message instead of failing silently; success says "WhatsApp connected" and opens Overview. People without `whatsapp.edit` / `integrations.edit` see "Ask an admin to connect it" and no button (same rule as Register / Disconnect)
- [x] Removed `sections/WhatsAppConnect.tsx` (unused now). The shared old blocks stay for the Meta (Facebook) connect page, which has no new design yet
- Tests: `settings/__tests__/whatsapp-connect.test.tsx` (6), e2e `whatsapp connect page, not connected` at 3 sizes (screens `test-results/whatsapp-connect-*.png`)

### On `fix/whatsapp-credits`: WhatsApp Credits & spend (cut from `fix/whatsapp-connect`; needs backend `fix/whatsapp-credits` deployed first)

- [x] **Connect page guide:** under the Figma card, a short "How connecting works" (4 steps) and "What you'll need" (4 items + privacy note). The big marketing image stays on the website only
- [x] **New page `/settings/whatsapp/credits`** ("Credits & spend" in the docked WhatsApp menu): balance left (top-ups and Billing Hub balance checks minus Meta's spend since), days left at the 7-day average, Healthy / Low / Empty status with warning banners, spend per day stacked by message type (Marketing, Utility, Authentication, Service), 4 tiles (spent with change vs previous period, charged messages, average per message, free messages), By message type, By country, and the Top-ups and balance checks table (add / delete with confirm). 7 / 30 / 90 days, Refresh (skips the 15-min cache), Billing Hub link
- [x] Meta has no balance API, so the balance is counted from entries the customer adds from Billing Hub; spend comes from Meta `pricing_analytics` and can trail by a few hours. On a partner credit line Meta returns no cost: the page says so
- [x] `KyraDateTimePicker` / `KyraDateTimeField` take an optional `max`; chart colours `--ky-viz-1..4` / `--ky-viz-other` in `kyra-tokens.css` (light + dark)
- Tests: `settings/__tests__/whatsapp-credits.test.tsx` (9), e2e `whatsapp credits & spend` at 3 sizes (screens `test-results/whatsapp-credits-*.png`)

### On `fix/facebook`: Settings › Facebook in the new design (cut from `fix/whatsapp-credits`; needs backend `fix/facebook` deployed first)

- [x] **Docked Facebook menu** like Settings › WhatsApp (`layouts/facebook.layout.tsx`, `facebook/settings/facebook-settings-nav.ts`): Page (Overview, Page & connection, Insights), Lead Ads (Lead forms, Leads), Content (Posts); tabs below 1024px; subtitle = the Page being viewed. Before connecting, only Page & connection shows. Main sidebar › Meta gets "Page & connection" too, so the right item is highlighted
- [x] **Overview** (Figma N7 "Meta Overview"): Connected pages, Leads in 7 / 30 / 90 days with change vs the previous period, Active lead forms; Connected pages list (receiving leads or not, Instagram, leads per Page) and Lead forms list (status, leads in the period, Meta's all-time count); Leads per day chart; Newest leads; a banner when a Page isn't sending leads. Data from the new `GET /integration/meta/:accountId/overview`
- [x] **Connect page** = "Not connected" state of Page & connection, as on WhatsApp: dashed card + Connect Facebook + "How connecting works" / "What you'll need". Blocked pop-up, Meta errors (window closed, expired login) and success are spelled out; people without `facebook.edit` / `instagram.edit` see "Ask an admin". The Instagram page reuses it
- [x] **Page & connection**: connection status (connected since, leads arriving, Instagram), the connected Pages with View this Page, Page details, Instagram, and Disconnect with a confirm dialog (replaces the old Business Profile + Settings pages)
- [x] **Lead forms, Leads, Posts, Insights** restyled (tokens, light + dark, tables with sunken heads, state cards, Kyra pager); Page switcher in each header when more than one Page is connected; Leads shows form names and the real total
- [x] Fixed: the route guard decided on whatever integration the store still held (e.g. WhatsApp's) and blanked the page on every reload; it now waits for this workspace's Facebook answer once and keeps the page on screen after
- [x] Removed the old Facebook components, sections, tabs, `Setting.tsx`, `utils/format.ts` and `meta.store.ts` (unused now)
- Tests: `facebook/settings/__tests__/facebook-settings.test.tsx` (15), e2e `e2e/facebook-settings.spec.ts` at 3 sizes, light + dark (screens `test-results/facebook-*.png`)

### On `fix/careers`: Company › Careers (cut from `fix/facebook`; needs backend `fix/careers` deployed first)

- [x] New **Company › Careers** menu with docked sub-pages **Jobs** and **Applications**. Shown only in workspaces Kyra has switched Careers on for (stored per workspace in the database, set with the backend's `careers:enable` script for now, an admin dashboard later; asked once per visit via `GET /careers/:accountId/enabled`) and only with `careers.view`
- [x] **Jobs**: every opening with Live / Draft / Closed / Expired, team, type, location, closing date, applicants (with "new" count); open/close switch; filters (status, team, search); totals; General applications card; edit, see applications, view on website, delete (applications are kept)
- [x] **Job editor** (new / edit): title, team (pick or type), type, location, experience, salary; overview; six line lists (what they'll do, requirements, skills, good to have, benefits, hiring steps) with Enter-for-next-line; status, closing date (KyraDateTimeField), list position, web address. What's typed is what the website shows
- [x] **Applications**: table with stage tabs + counts, job filter (incl. General applications), search, paging, all kept in the address; CSV download of the same filter
- [x] **Settings**: the email addresses that receive applications (up to 10); empty means the workspace email
- [x] **Application**: contact links, LinkedIn / portfolio, cover note, stage dropdown, 1–5 stars, team notes, history (who moved it, when), where the resume was emailed (resumes aren't stored), source page / campaign / consent time, delete for "remove my data" requests
- [x] Light and dark via `--ky-*` tokens; `KyraButton`, `KyraSelectField`, `KyraCombobox`, `KyraRadioGroup`, `KyraDateTimeField`; tests `src/pages/Careers/__tests__/careers.test.tsx`
### Work plan (one area per day; UI and its API fixed together)

1. Login + registration (done on `fix/login`)
2. Sidebar + Settings (done on `fix/sidebar-settings`; notification settings restyle still open)
3. Leads Centre list (done on `fix/leads`)
4. Notification bell panel (done on `fix/notifications`)
5. Notification settings, sound, pop-ups and Notifications page (done on `fix/notification-settings`)
6. Lead detail, plus the N10 / N11 recheck (on `fix/lead-detail`)
7. Dashboard home + date range picker (on `fix/dashboard`)
8. Inbox, Email (compose + N8 marketing) and Contacts done; Settings › Company details + Configuration done; WhatsApp marketing done (overview, campaigns, templates, PDF reports; `fix/whatsapp-campaigns`); Automation done: Chatbots list + builder, Chatflows list + editor, AI Agent studio (`fix/chatbot`); Email templates and email PDF reports done (`fix/email-templates`). Each on its own `fix/<area>` branch, cut from the previous one

### Known issues (not changed yet)

- Add lead (`AddLead.page.tsx`) still uses native `<select>`s (left for the Leads pass)
- The auth token is in a JS-readable cookie (`CookieUtils`), not an httpOnly cookie
- `ApiService` clears **all** cookies on any 401
- Many `console.log` calls in services (`ProtectedOnly` is clean now)
- `use-import-job.test.tsx › falls back to polling…` can time out when the whole suite runs; it passes on its own (timing flake). Same for a few `onboarding.page.test.tsx` and `register.page.test.tsx` cases on a busy machine

## Package audit (Dec 2026)

| Package | Status | Note |
| --- | --- | --- |
| `react-joyride`, `swiper`, `react-resizable-panels`, `sass` | **Unused**, no imports in `src/` | Safe to remove in a cleanup PR |
| `quill` | Used indirectly | Peer of `react-quill-new`; keep |
| `immer` | Used indirectly | `zustand/middleware/immer`; keep |
| `@types/papaparse` | Wrong section | Move to `devDependencies` |
| `moment` (3 files) + `date-fns` (8 files) | Duplicate | Standardise on `date-fns` |
| `notistack` (2) + `sonner` (4) | Duplicate | Standardise on `sonner` |
| `react-icons` (37) + `@tabler/icons-react` (9) + `lucide-react` (275) | Duplicate | Design system uses Lucide only |
| `radix-ui` (1) + `@radix-ui/react-*` | Duplicate | Use the scoped `@radix-ui/react-*` packages |
| `framer-motion` (13 files) | In use | Standard animation library |
