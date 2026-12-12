# Notes for Claude (and any AI assistant) working in crm-frontend

## Deploys
- When anyone mentions deploying, releasing, going live, merging to `main` or pushing for DevOps,
  **first read `DEPLOY.md` and `../crm-backend/DEPLOY.md`** and list, in plain words, every open item
  in their section 2 before doing anything else. The backend deploys first.
- When a change needs something at deploy time (a new `VITE_*` key, a backend-first order, a manual
  step), add it to `DEPLOY.md` section 2 in the same commit, and the key to `.env.example`.

## Where work stands
- `README.md` › "Status tracker", "Work plan" and "Known issues" say what is done and what comes
  next. Read them at the start of a task and update them when work completes.
- Work happens on stacked `fix/<area>` branches (each cut from the previous one); never push to `main`.
- Shared controls: `KyraButton`, `KyraSelectField` / `KyraCombobox`, `KyraDateTimePicker` /
  `KyraDateRangePicker`, `KyraCheckbox`, `KyraPhoneField` (`src/components/kyra`). Icons from
  `lucide-react` (react-icons for brand logos). New screens use the `--ky-*` tokens and must work in
  Light and Dark.
