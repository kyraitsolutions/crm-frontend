import { Code2, Eye, EyeOff, KeyRound, Link2, ListPlus, MapPin, Megaphone, Radar, Send } from "lucide-react";
import { useEffect, useState, type KeyboardEvent } from "react";

import { KyraButton } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { AuthField } from "@/pages/Auth/components/form/auth-field";
import { CopyButton } from "./TokenDialogs";
import { API_DOCS_URL } from "@/pages/Settings/settings-nav";
import { trackingScript } from "@/pages/LeadForms/lead-form.api";

// How to send leads to the incoming webhook: the address, code samples with a placeholder
// token (never the real one, so screen shares don't leak it) and a "send a test lead" box.

const CARD = "@container rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-4 sm:p-6";

export const SAMPLE_LEAD = {
  name: "Priya Sharma",
  email: "priya@example.com",
  phone: "+919876543210",
  message: "Interested in your service",
  customFields: { service: "Home visit" },
};

const LANGS = [
  { key: "curl", label: "cURL" },
  { key: "fetch", label: "JavaScript" },
  { key: "node", label: "Node.js" },
  { key: "html", label: "HTML form" },
] as const;
type TLang = (typeof LANGS)[number]["key"];

const PLACEHOLDER = "YOUR_API_TOKEN";

/**
 * Code samples. Browser samples send the page address and referrer (Basic tracking: Kyra adds
 * the place and device from the request) and open the thank-you page on success; the server
 * sample forwards the visitor's IP and browser, or the lead would be placed at the server.
 */
export const sampleFor = (lang: TLang, url: string) => {
  const body = JSON.stringify(SAMPLE_LEAD, null, 2);
  switch (lang) {
    case "curl":
      return `curl -X POST "${url}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${PLACEHOLDER}" \\
  -d '${JSON.stringify({ ...SAMPLE_LEAD, source_url: "https://yourwebsite.com/contact?utm_source=google&utm_medium=cpc&utm_campaign=winter-offer" })}'`;
    case "fetch":
      return `// In the browser. Kyra adds the visitor's city and device from the request.
const res = await fetch("${url}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer ${PLACEHOLDER}",
  },
  body: JSON.stringify({
    ...${body.replace(/\n/g, "\n    ")},
    source_url: window.location.href, // the page, and the campaign in its address
    referrer: document.referrer,       // the site that sent the visitor
    // With the optional tracking script: tracking: window.KyraTrack?.get(),
  }),
});
if (res.ok) window.location.href = "/thank-you"; // your thank-you page`;
    case "node":
      return `import axios from "axios";

// On your server: pass on who the visitor is, so Kyra can show their city and device.
app.post("/contact", async (req, res) => {
  await axios.post("${url}", {
    ...req.body, // name, email, phone… and source_url / referrer from the form
    ip_address: req.headers["x-forwarded-for"]?.split(",")[0] || req.socket.remoteAddress,
    user_agent: req.headers["user-agent"],
  }, {
    headers: { Authorization: \`Bearer \${process.env.KYRA_API_TOKEN}\` },
  });
  res.redirect("/thank-you");
});`;
    case "html":
      return `<form id="lead-form">
  <input name="name" placeholder="Name" required />
  <input name="email" type="email" placeholder="Email" />
  <input name="phone" placeholder="Phone" />
  <button type="submit">Send</button>
</form>

<script>
  // Tip: send from your server instead, so the token isn't visible in the page source.
  document.getElementById("lead-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const res = await fetch("${url}", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer ${PLACEHOLDER}" },
      // Every field is kept (extra ones as custom fields), plus where the visitor came from.
      body: JSON.stringify({ ...Object.fromEntries(form), source_url: location.href, referrer: document.referrer }),
    });
    if (res.ok) window.location.href = "/thank-you"; // your thank-you page
  });
</script>`;
  }
};

/** What a failed test means, from the API's error code. */
export const testFailure = (status: number, code?: string, message?: string) => {
  switch (code) {
    case "WEBHOOK_TOKEN_MISSING":
      return "No token was sent. Paste a token above.";
    case "WEBHOOK_TOKEN_MALFORMED":
      return "That isn't a complete token. Copy it again: tokens start with webhook_ and are 72 characters long.";
    case "WEBHOOK_TOKEN_INVALID":
      return "That token doesn't exist anymore (deleted), or it's from another Kyra account.";
    case "WEBHOOK_TOKEN_WRONG_WORKSPACE":
      return "That token belongs to a different workspace. Switch to that workspace, or create a token here.";
    case "WEBHOOK_TOKEN_PAUSED":
      return "This token is paused. Resume it and try again.";
  }
  if (status === 403) return message || "This token is paused. Resume it and try again.";
  if (status === 401) return "That token isn't valid for this workspace.";
  return message || `Didn't work${status ? ` (HTTP ${status})` : ""}.`;
};

type TTestResult = { ok: boolean; status: number; body: string; code?: string; message?: string } | null;

/** Where a lead came from. Basic (no setup) first; the tracking script is the optional extra. */
function TrackingCard() {
  const script = trackingScript();
  const basic = "source_url: window.location.href, referrer: document.referrer";
  return (
    <section aria-labelledby="webhook-tracking" className={CARD}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-500/15 text-sky-500">
          <Radar className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <h2 id="webhook-tracking" className="text-[15px] font-semibold text-[var(--ky-text)]">
            See where each lead came from
          </h2>
          <p className="mt-0.5 text-sm text-[var(--ky-text-secondary)]">
            No setup needed: a lead sent from the visitor&apos;s browser shows their city, state and country (from their IP address, which Kyra stores shortened) and
            their device. Add these two fields and the lead also shows the page it was sent from and the campaign in its address (Google Ads, Instagram…).
          </p>
        </div>
      </div>
      <div className="mt-4 flex min-w-0 items-center gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] py-1.5 pr-1.5 pl-3">
        <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-[var(--ky-text)]" title={basic}>
          {basic}
        </code>
        <CopyButton text={basic} label="Copy the two fields" />
      </div>
      <ul className="mt-3 grid gap-1.5 text-xs text-[var(--ky-text-secondary)] @2xl:grid-cols-2">
        <li className="flex gap-1.5">
          <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden /> Sending from a server (WordPress plugin, Zapier, your backend)? Add the visitor&apos;s <code className="font-mono">ip_address</code> and{" "}
          <code className="font-mono">user_agent</code>, or Kyra can&apos;t tell where they were.
        </li>
        <li className="flex gap-1.5">
          <ListPlus className="mt-0.5 size-3.5 shrink-0" aria-hidden /> Any other field you send (check-in date, budget…) is saved on the lead.
        </li>
      </ul>

      <details className="group mt-4 rounded-xl border border-[var(--ky-border)] px-3 py-2.5">
        <summary className="flex cursor-pointer select-none items-center gap-2 rounded text-sm font-medium text-[var(--ky-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
          <Megaphone className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Optional: the Kyra tracking script, for ads
        </summary>
        <p className="mt-2 text-xs leading-5 text-[var(--ky-text-secondary)]">
          Running ads that land on one page while the form is on another? The script remembers the first page, the site or ad that sent the visitor and the
          campaign tags while they move between pages, and counts their visits. Add it to every page and send{" "}
          <code className="rounded bg-[var(--ky-bg-surface-sunken)] px-1 py-0.5 font-mono">tracking: KyraTrack.get()</code> with the lead. It uses no cookies.
        </p>
        <div className="mt-2.5 flex min-w-0 items-center gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] py-1.5 pr-1.5 pl-3">
          <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-[var(--ky-text)]" title={script}>
            {script}
          </code>
          <CopyButton text={script} label="Copy tracking script" />
        </div>
      </details>
    </section>
  );
}

export function DeveloperGuide({ url, testToken }: { url: string; testToken: string }) {
  const [lang, setLang] = useState<TLang>("curl");
  const [token, setToken] = useState(testToken);
  const [showToken, setShowToken] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<TTestResult>(null);

  // A token just created or shown fills the test box.
  useEffect(() => {
    if (testToken) setToken(testToken);
  }, [testToken]);

  const code = sampleFor(lang, url);

  const onTabKey = (event: KeyboardEvent) => {
    const index = LANGS.findIndex((l) => l.key === lang);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = LANGS[(index + step + LANGS.length) % LANGS.length].key;
    setLang(next);
    document.getElementById(`lang-${next}`)?.focus();
  };

  const sendTest = async () => {
    setSending(true);
    setResult(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token.trim()}` },
        body: JSON.stringify(SAMPLE_LEAD),
      });
      const text = await res.text();
      let pretty = text;
      let code: string | undefined;
      let message: string | undefined;
      try {
        const json = JSON.parse(text);
        delete json.request;
        code = typeof json.code === "string" ? json.code : undefined;
        message = typeof json.responseMessage === "string" ? json.responseMessage : undefined;
        pretty = JSON.stringify(json, null, 2);
      } catch {
        /* not JSON */
      }
      setResult({ ok: res.ok, status: res.status, body: pretty, code, message });
    } catch {
      setResult({ ok: false, status: 0, body: "Couldn't reach the server. Check your connection." });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid gap-4">
      <section aria-labelledby="webhook-endpoint" className={CARD}>
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <Link2 className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 id="webhook-endpoint" className="text-[15px] font-semibold text-[var(--ky-text)]">
              Webhook address
            </h2>
            <p className="mt-0.5 text-sm text-[var(--ky-text-secondary)]">
              Send a <b className="font-semibold text-[var(--ky-text)]">POST</b> request with a JSON body and the header{" "}
              <code className="rounded bg-[var(--ky-bg-surface-sunken)] px-1 py-0.5 font-mono text-xs">Authorization: Bearer &lt;token&gt;</code>. Each request adds a
              lead to this workspace.
            </p>
          </div>
        </div>
        <div className="mt-4 flex min-w-0 items-center gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] py-1.5 pr-1.5 pl-3">
          <span className="shrink-0 rounded-md bg-[var(--ky-success-bg)] px-1.5 py-0.5 text-[11px] font-semibold text-ky-success">POST</span>
          <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-[var(--ky-text)]" title={url}>
            {url}
          </code>
          <CopyButton text={url} label="Copy webhook address" />
        </div>
      </section>

      <TrackingCard />

      <div className="@container">
        <div className="grid gap-4 @5xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @5xl:items-start">
          <section aria-labelledby="webhook-code" className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="webhook-code" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
                <Code2 className="size-[18px] text-[var(--ky-primary-text)]" aria-hidden /> Code samples
              </h2>
              <div role="tablist" aria-label="Language" onKeyDown={onTabKey} className="flex flex-wrap gap-1 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-1">
                {LANGS.map((l) => (
                  <button
                    key={l.key}
                    id={`lang-${l.key}`}
                    type="button"
                    role="tab"
                    aria-selected={lang === l.key}
                    aria-controls="webhook-code-panel"
                    tabIndex={lang === l.key ? 0 : -1}
                    onClick={() => setLang(l.key)}
                    className={cn(
                      "h-8 rounded-lg px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                      lang === l.key ? "bg-[var(--ky-bg-surface)] text-[var(--ky-text)] shadow-sm" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                    )}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
            <div id="webhook-code-panel" role="tabpanel" aria-labelledby={`lang-${lang}`} className="relative mt-4">
              {/* Fixed colours (inline): the legacy dark theme restyles pre/code. Same dark panel in both modes. */}
              <pre className="ky-code-scroll max-h-96 overflow-auto rounded-xl p-4 pr-12 font-mono text-[12.5px] leading-5" style={{ background: "#1e293b", color: "#e2e8f0", border: "1px solid #334155" }}>
                <code style={{ color: "#e2e8f0", background: "transparent" }}>{code}</code>
              </pre>
              <div className="absolute top-2 right-2">
                <CopyButton text={code} label="Copy code" className="bg-white/10 !text-slate-100 hover:!bg-white/20" />
              </div>
            </div>
            <p className="mt-3 text-xs text-[var(--ky-text-secondary)]">
              Replace <code className="font-mono">{PLACEHOLDER}</code> with one of your tokens. Fields: <code className="font-mono">name</code>,{" "}
              <code className="font-mono">email</code>, <code className="font-mono">phone</code>, <code className="font-mono">message</code>, and anything else in{" "}
              <code className="font-mono">customFields</code>. Full reference:{" "}
              <a href={`${API_DOCS_URL}#/Incoming%20webhook`} target="_blank" rel="noreferrer" className="font-medium text-[var(--ky-primary-text)] underline-offset-4 hover:underline">
                API docs
              </a>
              .
            </p>
          </section>

          <section aria-labelledby="webhook-test" className={CARD}>
            <h2 id="webhook-test" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
              <Send className="size-[18px] text-[var(--ky-primary-text)]" aria-hidden /> Send a test lead
            </h2>
            <p className="mt-0.5 text-sm text-[var(--ky-text-secondary)]">Adds “{SAMPLE_LEAD.name}” to your leads, so you can check a token works.</p>
            <form
              className="mt-4 grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (token.trim()) void sendTest();
              }}
            >
              <AuthField
                id="test-token"
                icon={<KeyRound />}
                label="API token"
                type={showToken ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                placeholder="Paste a token, or show one above"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="grid size-10 shrink-0 place-items-center rounded-[10px] text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                    aria-label={showToken ? "Hide test token" : "Show test token"}
                  >
                    {showToken ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  </button>
                }
              />
              <KyraButton type="submit" disabled={!token.trim()} loading={sending} loadingText="Sending…" className="justify-self-start">
                <Send className="size-4" aria-hidden /> Send test lead
              </KyraButton>
            </form>
            {result && (
              <div className="mt-4" aria-live="polite">
                <p className={cn("text-sm font-medium", result.ok ? "text-ky-success" : "text-ky-danger")}>
                  {result.ok ? "Lead added. Open Leads to see it, with where it came from." : testFailure(result.status, result.code, result.message)}
                </p>
                <pre className="mt-2 max-h-56 overflow-auto rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3 font-mono text-xs leading-5 text-[var(--ky-text)]">
                  {result.body}
                </pre>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
