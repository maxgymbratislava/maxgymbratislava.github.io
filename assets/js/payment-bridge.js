// Optional measurement only. No booking, payment, access-code or customer API calls.
(() => {
  'use strict';
  const SB = 'https://maxgymbratislava.simplybook.it';
  const PIXEL = '1122181130227280';
  const AGE = 180 * 86400000;
  const counted = new Set();
  if (location.origin !== 'https://maxgym.sk' || window.parent === window) return;
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; } };
  let delegated = null;
  const savedChoice = () => {
    const c = read('maxgym-consent-v1');
    return c && c.version === 1 && Number.isFinite(c.time) && Date.now() >= c.time &&
      Date.now() - c.time < AGE && typeof c.analytics === 'boolean' && typeof c.marketing === 'boolean'
      ? c : null;
  };
  const validDelegation = c => c && c.version === 1 && typeof c.analytics === 'boolean' &&
    typeof c.marketing === 'boolean' && Number.isFinite(c.time) && Number.isFinite(c.issued) &&
    Date.now() >= c.time && Date.now() >= c.issued && Date.now() - c.time < AGE &&
    Date.now() - c.issued < 30 * 60000;
  const consent = () => savedChoice() || (validDelegation(delegated) ? delegated : null) ||
    {analytics: false, marketing: false};
  const tag = s => typeof s === 'string' && /^[a-z0-9 _.,|:/-]{1,150}$/i.test(s) ? s : '';
  const ready = () => {
    const c = consent();
    const result = {event: 'maxgymBridgeReady', analytics: c.analytics, marketing: c.marketing};
    const saved = savedChoice();
    if (saved) result.consent = {...saved, issued: Date.now()};
    if (c.analytics) {
      const source = read('maxgym-source-v1');
      if (source && source.basis === 'tagged_click' && tag(source.campaign) && Number.isFinite(source.time) &&
          Date.now() >= source.time && Date.now() - source.time < 30 * 86400000) {
        result.context = {campaign: tag(source.campaign), content: tag(source.content),
          source: tag(source.source), medium: tag(source.medium), time: source.time, basis: 'tagged_click'};
      }
      const match = document.cookie.match(/(?:^|;\s*)_ga=GA\d+\.\d+\.(\d+\.\d+)(?:;|$)/);
      if (match) result.client = match[1];
    }
    window.parent.postMessage(result, SB);
  };
  window.addEventListener('message', event => {
    if (event.origin !== SB || event.source !== window.parent || !event.data) return;
    const p = event.data;
    if (p.event === 'maxgymBridgeHello') { ready(); return; }
    if (p.event !== 'maxgymStandalonePaid' || p.status !== 'paid' ||
        typeof p.reference !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(p.reference) ||
        typeof p.invoiceNumber !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(p.invoiceNumber) ||
        typeof p.processor !== 'string' || !/^[a-z0-9_-]{1,60}$/i.test(p.processor) ||
        /^(delay|pay_later|paylater|cash|manual|free|onsite|offline)$/i.test(p.processor) ||
        typeof p.amount !== 'number' || !Number.isFinite(p.amount) || p.amount <= 0 || p.amount > 100000 ||
        typeof p.currency !== 'string' || !/^[A-Z]{3}$/.test(p.currency)) return;
    // A category-specific choice handed over by the actual MAXGYM parent window.
    // No consent is accepted from a URL, referrer, booking status or general SB cookie.
    const c = p.consent;
    delegated = validDelegation(c) ? {version: 1, analytics: c.analytics,
      marketing: c.marketing, time: c.time, issued: c.issued} : null;
    const ack = () => window.parent.postMessage({event: 'maxgymBridgeAcknowledged', reference: p.reference}, SB);
    // The host's explicit advertising choice is authoritative; no consent is inferred from a URL.
    if (!consent().marketing) { ack(); return; }
    // The bridge is third-party to SimplyBook and can have partitioned storage.
    // Reuse identifiers from the consented MAXGYM visit instead of inventing a
    // new browser identity. Never accept these from an URL or another origin.
    const meta = p.meta;
    if (meta && typeof meta === 'object') {
      for (const name of ['fbc', 'fbp']) {
        const value = meta[name];
        const valid = name === 'fbc' ? /^fb\.\d+\.\d{10,16}\.[a-z0-9_-]{1,500}$/i : /^fb\.\d+\.\d{10,16}\.\d{1,40}$/;
        if (typeof value === 'string' && valid.test(value)) {
          document.cookie = '_' + name + '=' + value + '; Path=/; Max-Age=7776000; SameSite=None; Secure';
        }
      }
    }
    const key = 'maxgym-paid-v2-meta-purchase-' + p.reference;
    try { if (localStorage.getItem(key)) { ack(); return; } } catch (_) {}
    if (counted.has(key)) { ack(); return; }
    try {
      if (!window.fbq) {
        const fbq = function () {
          if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments); else fbq.queue.push(arguments);
        };
        fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
        window.fbq = fbq; window._fbq = fbq;
        window.fbq('consent', 'grant'); window.fbq('set', 'autoConfig', false, PIXEL);
        window.fbq('init', PIXEL);
        const script = document.createElement('script'); script.async = true;
        script.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.appendChild(script);
      }
      window.fbq('track', 'Purchase', {value: p.amount, currency: p.currency, order_id: p.invoiceNumber},
        {eventID: 'purchase-' + p.reference});
      counted.add(key);
      try { localStorage.setItem(key, String(Date.now())); } catch (_) {}
      ack();
    } catch (_) { /* Never interfere with the booking or payment page. */ }
  });
  ready();
})();

