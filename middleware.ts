// Vercel Routing Middleware: runs before every request to the CRM (Vercel loads this root file for
// any framework). Nothing should crawl the CRM, so AI crawlers, headless browsers, scraping
// libraries and any other bot get 403. Google's and Meta's crawlers (and LinkedIn's link preview)
// are let through; they only see the sign-in page, which says noindex anyway.
// Keep the lists in step with product-website/src/proxy.ts.

const AI_AND_SCRAPERS = new RegExp(
  [
    "GPTBot", "ChatGPT", "OAI-SearchBot", "OpenAI", "ClaudeBot", "Claude-User", "Claude-SearchBot", "Claude-Web", "anthropic",
    "Perplexity", "CCBot", "Bytespider", "TikTokSpider", "meta-externalagent", "meta-externalfetcher", "FacebookBot",
    "Amazonbot", "Applebot", "cohere", "Diffbot", "YouBot", "MistralAI", "DuckAssistBot", "AI2Bot", "omgili", "webzio",
    "ImagesiftBot", "PetalBot", "Timpibot", "PanguBot", "Kangaroo Bot", "iaskspider", "ChatGLM", "PhindBot", "Brightbot",
    "Firecrawl", "Crawl4AI", "Tavily", "Scrapy", "img2dataset", "Novellum", "bigsur\\.ai", "Google-CloudVertexBot",
    // Headless browsers and scraping libraries (browser agents, scripts).
    "HeadlessChrome", "PhantomJS", "Puppeteer", "Playwright", "Selenium", "python-requests", "python-urllib", "aiohttp",
    "httpx", "Go-http-client", "Java/", "libwww-perl", "Wget", "node-fetch", "undici",
  ].join("|"),
  "i",
);

/** Any other robot: blocked unless it is one of the allowed ones below. */
const ANY_BOT = /bot|crawl|spider|slurp|scrape|fetch|preview/i;
const ALLOWED = /Googlebot|AdsBot-Google|Mediapartners-Google|Google-InspectionTool|Storebot-Google|Google-Site-Verification|APIs-Google|FeedFetcher-Google|GoogleOther|facebookexternalhit|facebookcatalog|Facebot|LinkedInBot|Chrome-Lighthouse/i;

export function isBlockedAgent(userAgent: string | null) {
  if (!userAgent) return false;
  if (/Chrome-Lighthouse/i.test(userAgent)) return false; // PageSpeed Insights runs headless Chrome
  if (AI_AND_SCRAPERS.test(userAgent)) return true;
  return ANY_BOT.test(userAgent) && !ALLOWED.test(userAgent);
}

export default function middleware(request: Request) {
  if (isBlockedAgent(request.headers.get("user-agent"))) {
    return new Response("Forbidden", { status: 403, headers: { "Content-Type": "text/plain", "X-Robots-Tag": "noindex, nofollow" } });
  }
  // No answer: Vercel carries on and serves the app.
  return undefined;
}

// Skip the hashed build files and the lead tracking script client websites load for visitors.
export const config = {
  matcher: ["/((?!assets/|kyra-track\\.js).*)"],
};
