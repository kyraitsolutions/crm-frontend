import { Code2, Eye, EyeOff, KeyRound, Link2, Send } from "lucide-react";
import { useEffect, useState, type KeyboardEvent } from "react";

import { KyraButton } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { AuthField } from "@/pages/Auth/components/form/auth-field";
import { CopyButton } from "./TokenDialogs";
import { API_DOCS_URL } from "@/pages/Settings/settings-nav";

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

export const sampleFor = (lang: TLang, url: string) => {
  const body = JSON.stringify(SAMPLE_LEAD, null, 2);
  switch (lang) {
    case "curl":
      return `curl -X POST "${url}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${PLACEHOLDER}" \\
  -d '${JSON.stringify(SAMPLE_LEAD)}'`;
    case "fetch":
      return `await fetch("${url}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer ${PLACEHOLDER}",
  },
  body: JSON.stringify(${body.replace(/\n/g, "\n  ")}),
});`;
    case "node":
      return `import axios from "axios";

await axios.post("${url}", ${body}, {
  headers: { Authorization: \`Bearer \${process.env.KYRA_API_TOKEN}\` },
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
    await fetch("${url}", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer ${PLACEHOLDER}" },
      body: JSON.stringify(Object.fromEntries(form)),
    });
  });
</script>`;
  }
};

type TTestResult = { ok: boolean; status: number; body: string } | null;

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
      try {
        const json = JSON.parse(text);
        delete json.request;
        pretty = JSON.stringify(json, null, 2);
      } catch {
        /* not JSON */
      }
      setResult({ ok: res.ok, status: res.status, body: pretty });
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
                  {result.ok
                    ? "Lead added. Open Leads to see it."
                    : result.status === 403
                      ? "This token is paused. Resume it and try again."
                      : result.status === 401
                        ? "That token isn't valid for this workspace."
                        : `Didn't work${result.status ? ` (HTTP ${result.status})` : ""}.`}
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
