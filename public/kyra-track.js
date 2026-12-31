/*! Kyra tracking: where a website visitor came from, for Kyra CRM leads.
 *
 * Put it on every page of the website (best in the shared header):
 *   <script src="https://<your Kyra app address>/kyra-track.js" async></script>
 *
 * - Remembers the first visit's landing page, referrer and campaign (utm_*, gclid, fbclid…), the
 *   latest campaign, and how many visits and pages, in this website's own localStorage
 *   ("kyra_attr"). No cookies, and nothing leaves the browser until the visitor sends a form.
 * - KyraTrack.get() returns it: send it as `tracking` with a lead to the Kyra webhook.
 * - Kyra lead forms embedded on the page get it on their own, grow to fit their content, and can
 *   send the visitor to your thank-you page after they submit.
 *
 * The Kyra chat widget's loader keeps the same record (chat-script widget/chatbot-script.js):
 * change both together.
 */
(function () {
  "use strict";
  if (window.KyraTrack && window.KyraTrack.version) return;

  var KEY = "kyra_attr";
  var VISIT_GAP_MS = 30 * 60 * 1000;
  var CAMPAIGN_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "gbraid", "wbraid", "fbclid", "msclkid", "ttclid", "li_fat_id"];

  // The Kyra app this script came from: only its lead forms are listened to.
  var appOrigin = "";
  try {
    var me = document.currentScript || document.querySelector('script[src*="kyra-track.js"]');
    appOrigin = new URL(me.src, location.href).origin;
  } catch (e) {
    /* unknown: lead forms are still matched by their /f/ address */
  }

  function campaignOf(search) {
    var out = null;
    try {
      var params = new URLSearchParams(search);
      CAMPAIGN_KEYS.forEach(function (k) {
        var v = params.get(k);
        if (v) (out = out || {})[k] = v.slice(0, 200);
      });
    } catch (e) {
      /* very old browser */
    }
    return out;
  }

  function bare(host) {
    return host.replace(/^www\./, "");
  }

  function outsideReferrer() {
    try {
      var r = document.referrer;
      if (!r) return "";
      return bare(new URL(r).hostname) === bare(location.hostname) ? "" : r.slice(0, 1000);
    } catch (e) {
      return "";
    }
  }

  /** Counts this page view once, even if the chat widget's loader is on the page too. */
  function recordVisit() {
    if (window.__kyraAttr) return window.__kyraAttr;
    var now = Date.now();
    var a = null;
    try {
      a = JSON.parse(localStorage.getItem(KEY) || "null");
    } catch (e) {
      /* storage blocked (private mode, settings) */
    }
    var campaign = campaignOf(location.search);
    var ref = outsideReferrer();
    if (!a || a.v !== 1) a = { v: 1, firstAt: now, landing: location.href.slice(0, 1000), referrer: ref, first: campaign, visits: 0, pages: 0, lastAt: 0 };
    var newVisit = now - (a.lastAt || 0) > VISIT_GAP_MS;
    if (newVisit) a.visits = (a.visits || 0) + 1;
    a.pages = (a.pages || 0) + 1;
    if (campaign || (newVisit && ref)) a.last = { c: campaign, referrer: ref, at: now };
    a.lastAt = now;
    try {
      localStorage.setItem(KEY, JSON.stringify(a));
    } catch (e) {
      /* kept for this page only */
    }
    window.__kyraAttr = a;
    return a;
  }

  function get() {
    var a = window.__kyraAttr || recordVisit();
    var first = a.first || {};
    var last = a.last || {};
    var c = last.c || first; // the latest campaign, else the first visit's
    var iso = function (t) {
      return t ? new Date(t).toISOString() : "";
    };
    var zone = "";
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (e) {
      /* no Intl */
    }
    return {
      pageUrl: location.href,
      pageTitle: document.title,
      referrer: last.referrer || a.referrer || "",
      landingPage: a.landing || "",
      utm: { source: c.utm_source || "", medium: c.utm_medium || "", campaign: c.utm_campaign || "", term: c.utm_term || "", content: c.utm_content || "" },
      clickIds: { gclid: c.gclid || "", gbraid: c.gbraid || "", wbraid: c.wbraid || "", fbclid: c.fbclid || "", msclkid: c.msclkid || "", ttclid: c.ttclid || "", li_fat_id: c.li_fat_id || "" },
      firstTouch: { source: first.utm_source || "", medium: first.utm_medium || "", campaign: first.utm_campaign || "", landingPage: a.landing || "", referrer: a.referrer || "", at: iso(a.firstAt) },
      firstVisitAt: iso(a.firstAt),
      visits: a.visits || 0,
      pagesViewed: a.pages || 0,
      language: navigator.language || "",
      timezone: zone,
      screen: window.screen ? window.screen.width + "x" + window.screen.height : "",
    };
  }

  recordVisit();
  window.KyraTrack = { version: 1, get: get };

  /* ---------- Embedded Kyra lead forms (<iframe src="…/f/<form id>?embed=1">) ---------- */

  function isFormFrame(frame) {
    try {
      var u = new URL(frame.src, location.href);
      return (!appOrigin || u.origin === appOrigin) && /^\/f\/[^/]+\/?$/.test(u.pathname);
    } catch (e) {
      return false;
    }
  }

  function frameOf(win) {
    var frames = document.getElementsByTagName("iframe");
    for (var i = 0; i < frames.length; i++) if (frames[i].contentWindow === win && isFormFrame(frames[i])) return frames[i];
    return null;
  }

  function sendContext(frame) {
    try {
      frame.contentWindow.postMessage({ type: "kyra-form-context", tracking: get() }, new URL(frame.src, location.href).origin);
    } catch (e) {
      /* not loaded yet: it asks when ready */
    }
  }

  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || typeof data !== "object" || typeof data.type !== "string" || data.type.indexOf("kyra-form-") !== 0) return;
    if (appOrigin && event.origin !== appOrigin) return;
    var frame = frameOf(event.source);
    if (!frame) return;
    if (data.type === "kyra-form-ready") {
      sendContext(frame);
    } else if (data.type === "kyra-form-height") {
      var h = Number(data.height);
      if (h > 0) frame.style.height = Math.min(Math.ceil(h), 6000) + "px";
    } else if (data.type === "kyra-form-redirect") {
      var url = String(data.url || "");
      if (!/^https?:\/\//i.test(url)) return;
      event.source.postMessage({ type: "kyra-form-redirecting" }, event.origin);
      location.href = url;
    }
  });

  // Forms already on the page when this script loads (it is async) get the context now.
  var frames = document.getElementsByTagName("iframe");
  for (var i = 0; i < frames.length; i++) if (isFormFrame(frames[i])) sendContext(frames[i]);
})();
