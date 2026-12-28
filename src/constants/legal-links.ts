// The privacy policy, terms and data-deletion pages live on the company website, so Meta, Google
// and people signing up all read one copy. vercel.json also redirects /privacy-policy, /terms and
// /data-deletion on the CRM domain to these.
const WEBSITE = "https://www.kyraitsolutions.com";

export const LEGAL_LINKS = {
  privacy: `${WEBSITE}/privacy-policy`,
  terms: `${WEBSITE}/terms`,
  dataDeletion: `${WEBSITE}/data-deletion`,
} as const;
