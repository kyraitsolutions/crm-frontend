import { expect, type Page } from "@playwright/test";

/**
 * A made-up business website with the real Kyra chat widget on it, for the chatbot pictures.
 *
 * The widget is chat-script run locally with its API set to a `.invalid` host, which can never
 * resolve: every call it makes is answered here, so nothing reaches a real server. Start it with:
 *   cd chat-script && NEXT_PUBLIC_API_URL=https://api.demo.invalid NEXT_PUBLIC_WS_URL=wss://api.demo.invalid npx next dev -p 3100 -H 127.0.0.1
 * The site gets a made-up public name; specs using it need WIDGET_BROWSER, since Chrome otherwise
 * won't let a public site load the widget from 127.0.0.1.
 */
export const WIDGET_APP = "http://127.0.0.1:3100";
export const WIDGET_BROWSER = {
  launchOptions: { args: ["--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests"] },
};
const DEAD_API = "https://api.demo.invalid";

type Node = { id: string; type: string; position: { x: number; y: number }; data: { label: string; type: string; payload: unknown } };
const at = (i: number) => ({ x: 0, y: i * 120 });
export const say = (id: string, i: number, text: string): Node => ({ id, type: "send_message", position: at(i), data: { label: "Send Message", type: "send_message", payload: [{ id: `${id}t`, type: "text", content: text }] } });
export const ask = (id: string, i: number, text: string, inputType: "text" | "email" | "phone" | "date" = "text"): Node => ({ id, type: "question", position: at(i), data: { label: "Question", type: "question", payload: { type: "question", question: { inputType, text } } } });
export const buttons = (id: string, i: number, text: string, titles: string[]): Node => ({
  id,
  type: "button",
  position: at(i),
  data: {
    label: "Buttons",
    type: "button",
    payload: { type: "interactive", interactive: { type: "button", header: { type: "text", text: "" }, body: { text }, footer: { type: "text", text: "" }, action: { buttons: titles.map((title, n) => ({ type: "reply", reply: { id: `${id}b${n}`, title } })) } } },
  },
});
/** Straight line through the nodes; a buttons node continues from its first button. */
export const chain = (nodes: Node[]) =>
  nodes.slice(1).map((n, i) => ({ id: `e${i}`, source: nodes[i].id, target: n.id, sourceHandle: nodes[i].type === "button" ? `${nodes[i].id}b0` : null, targetHandle: null }));

export type Bot = { name: string; color: string; greeting: string; sub: string; nodes: Node[] };

/** Sunrise Dental's booking bot (website chatbot page). */
export const CLINIC: Bot = {
  name: "Sunrise Dental",
  color: "#0F766E",
  greeting: "Hi there 👋",
  sub: "Questions about treatments or prices? We reply in seconds.",
  nodes: [
    say("n1", 0, "Hi! Welcome to Sunrise Dental 😊"),
    buttons("n2", 1, "What can we help you with today?", ["Book appointment", "Pricing", "Talk to us"]),
    ask("n3", 2, "Great! What's your name?"),
    ask("n4", 3, "Thanks, Priya. What's the best number to reach you on?", "phone"),
    say("n5", 4, "Perfect. Our team will call you within 30 minutes to fix a time. 🦷"),
  ],
};

/** Urban Leaf's assistant, answering like the AI agent would (AI chatbot page). */
export const SHOP: Bot = {
  name: "Maya · Urban Leaf",
  color: "#15803D",
  greeting: "Hi, I'm Maya 🌿",
  sub: "Ask me anything about plants, delivery or your order.",
  nodes: [
    say("n1", 0, "Hi! I'm Maya, Urban Leaf's assistant 🌿"),
    ask("n2", 1, "What can I help you with today?"),
    say("n3", 2, "Yes, we deliver to Pune! 🚚 Orders placed before 2 pm arrive in 2–3 days, and delivery is free above ₹999.\n\nSource: Shipping policy.pdf"),
    ask("n4", 3, "Want our free balcony plant guide? Share your email and I'll send it over.", "email"),
    say("n5", 4, "Sent! 📩 Check your inbox in a minute."),
  ],
};

export async function stubWidget(page: Page, bot: Bot) {
  const doc = {
    id: "b1",
    name: bot.name,
    status: true,
    theme: { backgroundColor: bot.color, typeface: "Inter", fontSize: 14, roundedCorners: true, showAvatar: true, showLauncher: true, widgetPosition: "bottom-right", showTimestamps: true, animationStyle: "fade", customCSS: "nextjs-portal{display:none!important}" },
    config: { showTypingIndicator: true, responseInterval: 0, showBranding: true, widgetMessageOnline: { content: bot.greeting, subHeading: bot.sub } },
    conversation: { showWelcomeMessage: false },
    flow: { nodes: bot.nodes, edges: chain(bot.nodes) },
  };
  const ok = (result: unknown) => ({ success: true, responseStatusCode: 200, responseMessage: "ok", result });
  await page.context().route(`${DEAD_API}/**`, (route) => {
    const url = route.request().url();
    if (url.includes("/flow")) return route.fulfill({ json: ok({ doc }), headers: { "access-control-allow-origin": "*" } });
    return route.fulfill({ json: ok({ doc: { id: "x1", conversationId: "x1", visitorId: "v1" } }), headers: { "access-control-allow-origin": "*" } });
  });
  // The live connection: accepted here and kept quiet.
  await page.context().routeWebSocket(/demo\.invalid/, () => undefined);
}

const SITES = {
  plants: {
    origin: "https://urbanleaf.example",
    title: "Urban Leaf — plants delivered",
    brand: "🌿 Urban Leaf",
    accent: "#15803d",
    nav: ["Shop", "Balcony makeovers", "Plant care", "Delivery"],
    eyebrow: "Free delivery above ₹999",
    headline: "Bring the outdoors in.",
    text: "Hand-picked indoor and balcony plants, potted and delivered to your door in 2–3 days across Mumbai, Pune and Bengaluru.",
    cta: "Shop plants",
    photo: "https://images.unsplash.com/photo-1463936575829-25148e1db1b8?w=1400",
    cards: [
      ["Monstera deliciosa", "₹1,299", "https://images.unsplash.com/photo-1614594975525-e45190c55d0b?w=600"],
      ["Snake plant", "₹649", "https://images.unsplash.com/photo-1593482892290-f54927ae1bb6?w=600"],
      ["Fiddle leaf fig", "₹1,899", "https://images.unsplash.com/photo-1597055181300-e3633a207519?w=600"],
    ],
  },
  dental: {
    origin: "https://sunrisedental.example",
    title: "Sunrise Dental Clinic",
    brand: "🦷 Sunrise Dental",
    accent: "#0f766e",
    nav: ["Treatments", "Our dentists", "Prices", "Visit us"],
    eyebrow: "Open Mon–Sat · Andheri West, Mumbai",
    headline: "Gentle dental care for the whole family.",
    text: "Check-ups, cleaning, braces and whitening, with same-week appointments and clear prices up front.",
    cta: "Book a check-up",
    photo: "https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=1400",
    cards: [
      ["Check-up and cleaning", "from ₹499", "https://images.unsplash.com/photo-1606811841689-23dfddce3e95?w=600"],
      ["Teeth whitening", "from ₹6,999", "https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=600"],
      ["Clear aligners", "from ₹49,000", "https://images.unsplash.com/photo-1598256989800-fe5f95da9787?w=600"],
    ],
  },
} as const;
export type SiteKind = keyof typeof SITES;

function siteHtml(kind: SiteKind) {
  const s = SITES[kind];
  return `<!doctype html><html><head><meta charset="utf-8"><title>${s.title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fraunces:wght@600&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}body{font-family:'DM Sans',system-ui,sans-serif;color:#1c2421;background:#fbfaf7}
header{display:flex;align-items:center;justify-content:space-between;padding:22px 56px}
.brand{font-weight:700;font-size:20px;color:${s.accent}}nav{display:flex;gap:30px;font-size:15px;color:#4b5563}
.btn{background:${s.accent};color:#fff;border-radius:999px;padding:12px 22px;font-weight:700;font-size:15px;display:inline-block}
.hero{display:grid;grid-template-columns:1.05fr 1fr;gap:48px;align-items:center;padding:28px 56px 40px}
.eyebrow{display:inline-block;background:${s.accent}18;color:${s.accent};font-weight:700;font-size:13px;border-radius:999px;padding:6px 12px}
h1{font-family:Fraunces,serif;font-size:56px;line-height:1.05;margin:18px 0 16px;letter-spacing:-.5px}
.lead{font-size:18px;line-height:1.6;color:#4b5563;max-width:520px;margin-bottom:28px}
.photo{height:420px;border-radius:28px;background:url('${s.photo}') center/cover}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;padding:8px 56px 56px}
.card{background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 1px 2px #0000000d,0 8px 24px #0000000a}
.card div{height:150px;background-size:cover;background-position:center}.card p{padding:14px 18px 2px;font-weight:700}.card span{display:block;padding:0 18px 16px;color:${s.accent};font-weight:500}
</style>
<script>window.kyraChatbotConfig={accountId:"acc1",chatbotId:"b1"}</script>
<script src="${WIDGET_APP}/widget/chatbot-script.js" async></script>
</head><body>
<header><span class="brand">${s.brand}</span><nav>${s.nav.map((n) => `<span>${n}</span>`).join("")}</nav><span class="btn">${s.cta}</span></header>
<section class="hero"><div><span class="eyebrow">${s.eyebrow}</span><h1>${s.headline}</h1><p class="lead">${s.text}</p><span class="btn">${s.cta}</span></div><div class="photo"></div></section>
<section class="cards">${s.cards.map(([t, p, img]) => `<div class="card"><div style="background-image:url('${img}')"></div><p>${t}</p><span>${p}</span></div>`).join("")}</section>
</body></html>`;
}

/** Opens the site with the widget's chat open, on the first step of the flow. */
export async function openSite(page: Page, kind: SiteKind, bot: Bot) {
  const s = SITES[kind];
  await stubWidget(page, bot);
  await page.context().route(`${s.origin}/**`, (route) => route.fulfill({ contentType: "text/html", body: siteHtml(kind) }));
  await page.goto(`${s.origin}/`);
  const frame = page.frameLocator('iframe[title="Chat with us"]');
  await expect(page.locator('iframe[title="Chat with us"]')).toBeVisible({ timeout: 45_000 });
  return frame;
}

type Chat = ReturnType<Page["frameLocator"]>;

/** Opens the chat from the launcher and starts a conversation. */
export async function startChat(page: Page, chat: Chat) {
  await chat.getByRole("button").last().click();
  await chat.getByText("Send us a message").click();
  await page.waitForTimeout(400);
}

/** Waits for the bot's question (the input opens a moment before it shows), then answers it. */
export async function reply(page: Page, chat: Chat, question: string, text: string) {
  await expect(chat.getByText(question).last()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(300);
  const box = chat.getByRole("textbox").last();
  await expect(box).toBeEnabled({ timeout: 15_000 });
  await box.fill(text);
  await box.press("Enter");
  await page.waitForTimeout(300);
}

/** A small "New lead" notice in the corner of the site, as the team would see it arrive. */
export async function leadToast(page: Page, name: string, detail: string, color: string) {
  await page.evaluate(
    ({ name, detail, color }) => {
      const el = document.createElement("div");
      el.innerHTML = `<div style="display:flex;gap:12px;align-items:center"><span style="width:40px;height:40px;border-radius:12px;background:${color}1a;color:${color};display:grid;place-items:center;font-size:20px">✓</span><div><div style="font:700 15px 'DM Sans',sans-serif;color:#111827">New lead captured</div><div style="font:500 13px 'DM Sans',sans-serif;color:#6b7280;margin-top:2px">${name} · ${detail}</div></div></div>`;
      Object.assign(el.style, { position: "fixed", left: "56px", bottom: "40px", background: "#fff", borderRadius: "16px", padding: "14px 18px 14px 14px", boxShadow: "0 12px 40px #0000001f, 0 1px 3px #00000014", zIndex: "5" });
      document.body.appendChild(el);
    },
    { name, detail, color },
  );
}
