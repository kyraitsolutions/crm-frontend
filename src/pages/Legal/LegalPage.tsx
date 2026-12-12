import { useEffect } from "react";

import { KyraBareFrame } from "@/components/shell/kyra-bare-frame";

// Terms & Privacy (Figma N1 "04"): public, at /legal (also /terms, /privacy, /privacy-policy).
// The approved legal text isn't written yet: each section shows a placeholder and the banner says
// so. Replace the `body` strings below with the approved copy, then remove `LEGAL_DRAFT`.

export const LEGAL_DRAFT = true;

export const LEGAL_SECTIONS: { id: string; title: string; items: { id: string; title: string; body: string }[] }[] = [
  {
    id: "terms",
    title: "Terms of Service",
    items: [
      { id: "using-kyra", title: "1. Using Kyra", body: "[Approved terms for access, account eligibility, and acceptable use.]" },
      { id: "workspace-responsibilities", title: "2. Workspace responsibilities", body: "[Approved terms for workspace administration, user permissions, and subscription responsibilities.]" },
    ],
  },
  {
    id: "privacy",
    title: "Privacy Policy",
    items: [
      { id: "information-handled", title: "3. Information handled", body: "[Approved policy for the personal and business information Kyra processes, and why.]" },
      { id: "privacy-requests", title: "4. Privacy requests", body: "[Approved policy for access, correction and deletion requests, and how to contact us.]" },
    ],
  },
];

export const LegalPage = ({ section }: { section?: "terms" | "privacy" }) => {
  // /terms and /privacy open at their section.
  useEffect(() => {
    const id = window.location.hash.replace(/^#/, "") || section;
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [section]);

  const LINK = "rounded text-[var(--ky-primary-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";

  return (
    <KyraBareFrame action="back">
      <div className="mx-auto w-full max-w-[1072px] px-6 py-10 sm:py-14">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-primary-text)]">Kyra legal</p>
        <h1 className="mt-2 text-[26px] font-semibold leading-tight sm:text-[32px]">Terms &amp; Privacy</h1>
        <p className="mt-2 text-sm text-[var(--ky-text-secondary)]">Terms of Service and Privacy Policy</p>

        {LEGAL_DRAFT && (
          <div role="note" className="mt-8 rounded-2xl border border-[color-mix(in_oklab,var(--ky-warning)_30%,var(--ky-border))] bg-[var(--ky-warning-bg)] px-4 py-4">
            <p className="text-sm font-medium text-[var(--ky-warning)]">Draft layout · approved legal copy required</p>
            <p className="mt-1 text-xs text-[var(--ky-text)]">This is a preview, not a published policy.</p>
          </div>
        )}

        <div className="mt-8 grid items-start gap-5 md:grid-cols-[210px_minmax(0,1fr)]">
          <nav aria-label="On this page" className="rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-4 md:sticky md:top-6">
            <p className="text-base font-semibold">On this page</p>
            <ul className="mt-3 space-y-3">
              {LEGAL_SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className={`${LINK} text-sm`}>
                    {s.title}
                  </a>
                  <ul className="mt-2.5 space-y-2.5">
                    {s.items.map((item) => (
                      <li key={item.id}>
                        <a href={`#${item.id}`} className={`${LINK} text-xs`}>
                          {item.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-5">
            {LEGAL_SECTIONS.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-6 rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-5 py-6 sm:px-7">
                <h2 id={`${s.id}-title`} className="text-2xl font-semibold">
                  {s.title}
                </h2>
                {s.items.map((item) => (
                  <div key={item.id} id={item.id} className="mt-5 scroll-mt-6">
                    <h3 className="text-lg font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-[var(--ky-text-secondary)]">{item.body}</p>
                  </div>
                ))}
              </section>
            ))}
          </div>
        </div>
      </div>
    </KyraBareFrame>
  );
};

export default LegalPage;
