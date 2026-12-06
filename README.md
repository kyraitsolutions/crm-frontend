# Kyra AI CRM — Frontend

React 19 + TypeScript + Vite 7, Tailwind CSS v4, shadcn/ui (Radix), zustand, react-router 7, axios, framer-motion.

- **Designs:** [Figma — Kyra AI CRM](https://www.figma.com/design/vD3WNMYeUAhM6aSMMz7Qxm/Untitled?node-id=0-1) (design system, Theme Matrix, all screens)
- **Backend:** `crm-backend` (Express + MongoDB). The API base URL comes from `VITE_API_URL`.

## Getting started

```bash
npm install
# .env (not committed)
#   VITE_API_URL=http://localhost:<backend-port>
npm run dev          # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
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
    layout/   auth-layout (shell, theme) · brand-panel · benefit-showcase · product-previews · form-backdrop · theme-toggle
    form/     auth-heading · auth-alert · auth-field (+ PasswordToggle) · auth-buttons (primary, link, Google, back, divider)
    login/    password-sign-in-step · otp-request-step · otp-code-step   (each owns its fields, errors and API call)
    register/ register-form · account-card-preview · member-id-card · setup-progress
    recovery/ forgot-email-step · check-inbox-step · set-password-step · password-updated · reset-link-problem · recovery-illustration
  ForgotPassword/forgotPassword.page.tsx   email → check inbox (link or code) → new password → done
  ResetPassword/reset-password.page.tsx    opened from the email link (#token=…), public even when signed in
  hooks/      use-auth-theme · use-send-login-code · use-send-reset-email · use-register-form (all sign-up state and rules)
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

### Next

- [ ] Verify email after sign-up (Figma 12 · 7:136): needs a backend endpoint first
- [ ] Terms and Privacy links: no pages yet (Figma "04 · Terms & Privacy")
- [ ] "Remember me" sets the cookie lifetime only; the backend JWT expiry still decides the real session length
- [ ] Account locked / Email not verified states are ready in the UI, but the backend does not send those codes yet
- [ ] Phone OTP (SMS) needs a phone field on users and an SMS provider
- [ ] Code-split routes (`React.lazy`): the main bundle is over 500 kB, which slows the first load of every page, including login
- [ ] Settings → Appearance (brand swatches + Light/Dark/System) using `ThemeUtils`
- [ ] App shell: sidebar and top bar on the `ky-*` tokens
- [ ] Migrate modules to the `ky-*` tokens one by one, then retire the legacy `--primary` (78% alpha pink) and `--radius: 0`
- [ ] Unify icons on Lucide (Tabler is used in 9 files, react-icons in 37)

### Work plan (one area per day; UI and its API fixed together)

1. Login + registration (done on `fix/login`)
2. Sidebar + Settings (profile incl. phone, appearance, notifications)
3. Then one module per day (Leads, Inbox, Campaigns, …), each on its own `fix/<area>` branch

### Known issues (not changed yet)

- The auth token is in a JS-readable cookie (`CookieUtils`), not an httpOnly cookie
- `ApiService` clears **all** cookies on any 401
- Many `console.log` calls in services and route guards (`ProtectedOnly`)
- `use-import-job.test.tsx › falls back to polling…` can time out when the whole suite runs; it passes on its own (timing flake)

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
