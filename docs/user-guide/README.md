# Kyra CRM user guide (for clients)

`Kyra-CRM-User-Guide.pdf` is the client guide: how to sign in, work leads, use the inbox, contacts,
lead forms, WhatsApp and email marketing, automation and settings, and how to add files from a computer.

All screenshots use **demo data** (no backend, no real customers). The signed-in user's name, every
phone number and every email address are blurred in each picture.

## Regenerate after the app changes

```bash
npx playwright test -c docs/user-guide/guide.config.ts   # builds the app, serves it on :4173, saves shots/*.jpg + *.json
node docs/user-guide/build-pdf.mjs                        # guide.html + shots → Kyra-CRM-User-Guide.pdf
```

| File | What it is |
| --- | --- |
| `guide.html` | The guide text. `<figure data-shot="name">` places `shots/name.jpg`; `data-nomenu` cuts off the left menu, `data-crop="top,bottom"` crops the height, `data-marks="1,3"` keeps only some callouts |
| `capture/*.spec.ts` | Opens each screen with demo data and takes the screenshots |
| `capture/shot.ts` | Screenshot helper: blurs personal details, records numbered callouts (`marks`) |
| `capture/demo-data.ts` | Demo workspace: dashboard, leads, inbox, notifications, search |
| `capture/stubs/*.ts` | Data and API stubs copied from the e2e specs (`e2e/*.spec.ts`) |
| `build-pdf.mjs` | Draws the callouts, builds the contents page and prints the A4 PDF |

A new screen: add a `test()` that opens it and calls `shot(page, "name", { marks: [...] })`, then a
`<figure data-shot="name">` with its text in `guide.html`.
