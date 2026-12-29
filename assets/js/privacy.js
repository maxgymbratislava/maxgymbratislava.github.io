// MAXGYM visit attribution 20261216. Keep purchase validation and consent independent.
(() => {
  'use strict';
  const freshVisit = (time,age=30*60000) => Number.isFinite(time) && Date.now() >= time && Date.now()-time < age;
  let visitForBinding = () => null;
// Optional measurement is loaded only after an explicit, category-specific consent.
(() => {
  'use strict';
  const GA = 'G-CLP2PW76E6';
  // Only a verified MAXGYM Google Ads destination may enable this feature.
  const ADS = 'AW-18640260566';
  const adsEnabled = /^AW-[1-9]\d{5,19}$/.test(ADS);
  const ADS_KEY = 'maxgym-google-ads-v1';
  const DENY_KEY = 'maxgym-withdrawn-v1';
  const PIXEL = '1122181130227280';
  const KEY = 'maxgym-consent-v1';
  const MAX_AGE = 180 * 24 * 60 * 60 * 1000;
  const en = document.documentElement.lang === 'en';
  const copy = en ? {
    title: 'Your privacy', text: 'With your permission, we use Google Analytics to measure website use and Meta Pixel to evaluate advertising and completed bookings. Booking works even if you refuse optional cookies.',
    accept: 'Accept all', reject: 'Reject optional', settings: 'Choose cookies', save: 'Save choices',
    analytics: 'Analytics (Google Analytics)', marketing: 'Advertising (Meta Pixel)',
    necessary: 'Necessary storage is always enabled. Your choice is stored for 180 days.',
    policy: 'Privacy policy', reopen: 'Cookie settings', close: 'Close'
  } : {
    title: 'Vaše súkromie', text: 'S vaším súhlasom používame Google Analytics na meranie návštevnosti a Meta Pixel na vyhodnotenie reklamy a dokončených rezervácií. Rezervácia funguje aj pri odmietnutí nepovinných cookies.',
    accept: 'Prijať všetko', reject: 'Odmietnuť nepovinné', settings: 'Vybrať cookies', save: 'Uložiť výber',
    analytics: 'Analytické (Google Analytics)', marketing: 'Reklamné (Meta Pixel)',
    necessary: 'Nevyhnutné úložisko je vždy povolené. Voľbu uchovávame 180 dní.',
    policy: 'Ochrana osobných údajov', reopen: 'Nastavenie cookies', close: 'Zavrieť'
  };
  if (adsEnabled) {
    copy.text = en
      ? 'With your permission, Google Analytics measures visits and bookings, Meta Pixel measures advertising and bookings, and Google Ads uses your visit to show you personalised MAXGYM ads on other sites and apps. You can book even if you refuse.'
      : 'S vaším súhlasom Google Analytics meria návštevy a rezervácie, Meta Pixel vyhodnocuje reklamu a rezervácie a Google Ads využíva návštevu na zobrazovanie personalizovanej reklamy MAXGYM na iných weboch a v aplikáciách. Rezervovať môžete aj bez súhlasu.';
    copy.googleAds = en ? 'Personalised ads (Google Ads)' : 'Personalizovaná reklama (Google Ads)';
  }
  // Separate from the original Meta/analytics decision, which SimplyBook also reads.
  // The key version identifies this notice; an older "accept all" never opts in.
  const adsChoice = choice => {
    if (!adsEnabled || choice?.version !== 1 || typeof choice.analytics !== 'boolean' ||
        typeof choice.marketing !== 'boolean') return false;
    try {
      const record = JSON.parse(localStorage.getItem(ADS_KEY));
      return record?.granted === true && record.time === choice.time &&
        record.destination === ADS && freshVisit(record.time, MAX_AGE);
    } catch (_) { return false; }
  };
  let consent = { analytics: false, marketing: false, googleAds: false };
  const readChoice = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY));
      if (value?.version === 1 && typeof value.analytics === 'boolean' &&
          typeof value.marketing === 'boolean' && freshVisit(value.time, MAX_AGE)) return value;
    } catch (_) {}
    return null;
  };
  // An old grant must not return on a reload if storage became read-only.
  const readBlocked = () => {
    try { return sessionStorage.getItem(DENY_KEY) === '1'; } catch (_) { return false; }
  };
  const stored = readBlocked() ? null : readChoice();
  if (stored) consent = { ...stored, googleAds: adsChoice(stored) };

  let gaStarted = false;
  let googleStarted = false, adsStarted = false, adsGranted = false;
  let metaStarted = false;
  const countedPayments = new Set();
  const countedPurchases = new Set();
  // Only an active visit may supply the source of a conversion.
  // Keep the last marked paid link separately for 30 days, never as a fallback.
  const SOURCE_KEY = 'maxgym-source-v1';
  const VISIT_KEY = 'maxgym-visit-v2';
  const HISTORY_KEY = 'maxgym-paid-touch-v2';
  const SOURCE_AGE = 30 * 86400000;
  let sourceContext = null;
  let gaClient, gaSession;
  const cleanTag = value => typeof value === 'string' && /^[a-z0-9 _.,|:/-]{1,150}$/i.test(value) ? value.trim() : '';
  const isPaid = s => !!(s && s.campaign && s.medium === 'paid_social' &&
    ['ig', 'fb', 'instagram', 'facebook'].includes(s.source) && s.content.toLowerCase() !== 'link_in_bio');
  const pastTouch = v => {
    if (!v || !['tagged_click','paid_visit'].includes(v.basis) || !freshVisit(v.time,SOURCE_AGE)) return null;
    const touch = {campaign:cleanTag(v.campaign), content:cleanTag(v.content),
      source:cleanTag(v.source).toLowerCase(), medium:cleanTag(v.medium).toLowerCase(), time:v.time, basis:'paid_visit'};
    return isPaid(touch) ? touch : null;
  };
  const lastPaid = () => {
    try {
      const current = pastTouch(JSON.parse(localStorage.getItem(HISTORY_KEY)));
      const legacy = pastTouch(JSON.parse(localStorage.getItem(SOURCE_KEY)));
      localStorage.removeItem(SOURCE_KEY);
      const touch = current || legacy;
      if (touch) localStorage.setItem(HISTORY_KEY, JSON.stringify(touch));
      else localStorage.removeItem(HISTORY_KEY);
      return touch;
    } catch (_) { return null; }
  };
  const readSource = () => {
    if (!consent.analytics) return null;
    const params = new URL(location.href).searchParams;
    const get = k => cleanTag(params.get('utm_'+k));
    const tagged = Array.from(params.keys()).some(k => /^utm_/i.test(k));
    let ref = null, nav = '';
    try { if (document.referrer) ref = new URL(document.referrer); } catch (_) {}
    try { nav = performance.getEntriesByType('navigation')[0].type; } catch (_) {}
    const inside = ref && ref.origin === 'https://maxgym.sk';
    const returning = ref && (ref.origin === 'https://maxgymbratislava.simplybook.it' ||
      /(^|\.)stripe\.com$/i.test(ref.hostname)) && /\/rezervacia\/?$/.test(location.pathname);
    const prev = lastPaid();
    let v;
    try { v = JSON.parse(sessionStorage.getItem(VISIT_KEY)); } catch (_) {}
    const same = v && freshVisit(v.time) && ['paid_visit','tagged_visit','referral','unknown'].includes(v.basis);
    // A new untagged entry never inherits the last paid visit.
    if (!tagged && !params.has('fbclid') && !params.has('gclid') &&
        (inside || returning || nav === 'reload' || nav === 'back_forward') && same) {
      sourceContext = {campaign:cleanTag(v.campaign), content:cleanTag(v.content),
        source:cleanTag(v.source), medium:cleanTag(v.medium), time:v.time, basis:v.basis, prior:pastTouch(v.prior)};
    } else {
      const source = get('source').toLowerCase(), medium = get('medium').toLowerCase();
      const entry = {campaign:get('campaign'), content:get('content'), source, medium,
        time:Date.now(), basis:'unknown', prior:prev};
      if (tagged) {
        entry.basis = isPaid(entry) ? 'paid_visit' : 'tagged_visit';
      } else if (ref && !inside && !returning) {
        entry.basis = 'referral';
        // Never forward an arbitrary referrer URL or path.
        entry.source = /(^|\.)instagram\.com$/i.test(ref.hostname) ? 'instagram' :
          /(^|\.)facebook\.com$/i.test(ref.hostname) ? 'facebook' : 'external';
        entry.medium = 'referral';
      }
      if (entry.basis === 'paid_visit') {
        if (same && v.basis === 'paid_visit' && v.campaign === entry.campaign &&
            v.content === entry.content && (nav === 'reload' || nav === 'back_forward')) {
          entry.time = v.time; entry.prior = pastTouch(v.prior);
        }
        try { localStorage.setItem(HISTORY_KEY,JSON.stringify(pastTouch(entry))); } catch (_) {}
      }
      sourceContext = entry;
    }
    try { sessionStorage.setItem(VISIT_KEY,JSON.stringify(sourceContext)); } catch (_) {}
    return sourceContext;
  };
  const currentVisit = () => consent.analytics && sourceContext && freshVisit(sourceContext.time) ? sourceContext : null;
  visitForBinding = currentVisit;
  const attribution = () => {
    const s = currentVisit();
    const previous = s && pastTouch(s.prior);
    const fields = {mg_attribution:s?.basis || 'unknown', mg_campaign:s?.campaign || 'unknown',
      mg_content:s?.content || 'unknown', mg_source:s?.source || 'unknown', mg_medium:s?.medium || 'unknown'};
    if (previous) {
      fields.mg_prior_campaign = previous.campaign;
      if (previous.content) fields.mg_prior_content = previous.content;
    }
    return fields;
  };
  const metaContext = () => {
    if (!consent.marketing) return null;
    const cookie = name => {
      const found = document.cookie.split(';').map(x => x.trim()).find(x => x.startsWith(name + '='));
      return found ? found.slice(name.length + 1) : '';
    };
    const fbc = cookie('_fbc'), fbp = cookie('_fbp');
    return {fbc: /^fb\.\d+\.\d{10,16}\.[a-z0-9_-]{1,500}$/i.test(fbc) ? fbc : '',
      fbp: /^fb\.\d+\.\d{10,16}\.\d{1,40}$/.test(fbp) ? fbp : ''};
  };
  // Context goes only to the embedded widget. Never write booking URLs.
  let handover = 0;
  const sendContext = () => {
    if (!consent.analytics && !consent.marketing) return;
    const saved = readBlocked() ? null : readChoice();
    if (!saved || saved.time !== consent.time || (consent.analytics && !saved.analytics) ||
        (consent.marketing && !saved.marketing)) return;
    const sourceContext = currentVisit();
    const frame = document.querySelector('#maxgym-booking iframe');
    if (frame) frame.contentWindow.postMessage({ event: 'maxgymMeasurementContext',
      analytics: consent.analytics, context: consent.analytics ? sourceContext : null, meta: metaContext(),
      client: consent.analytics ? gaClient : undefined, session: consent.analytics ? gaSession : undefined,
      consent: {version: 1, analytics: consent.analytics, marketing: consent.marketing,
        time: consent.time, issued: Date.now()}, issued: Date.now() }, 'https://maxgymbratislava.simplybook.it');
  };
  const cleanLocation = () => {
    const url = new URL(location.href);
    const clean = new URL(url.origin + url.pathname);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(key => {
      const value = url.searchParams.get(key);
      if (value && value.length <= 150 && !value.includes('@')) clean.searchParams.set(key, value);
    });
    return clean.href;
  };
  const script = (src, id) => {
    if (document.getElementById(id)) return;
    const element = document.createElement('script');
    element.id = id; element.async = true; element.src = src;
    document.head.append(element);
  };
  // Only public top-level pages. Exclude payment returns, embedded pages, free
  // text parameters and fragments. No URL/transaction identifiers in Ads config.
  const adsPage = () => {
    if (!adsEnabled || !consent.googleAds || window.top !== window) return '';
    try {
      const url = new URL(location.href);
      if (url.origin !== 'https://maxgym.sk' || url.hash ||
          !/^\/(?:en\/)?(?:(?:cennik|rezervacia|galeria|vybavenie|uzitocne-info)\/)?$/.test(url.pathname)) return '';
      for (const [k,v] of url.searchParams) {
        if (!/^(?:utm_(?:source|medium|campaign|content|term)|gclid|fbclid|gbraid|wbraid)$/.test(k) ||
            !/^[a-zA-Z0-9._~-]{1,250}$/.test(v)) return '';
      }
      if (document.referrer && /(^|\.)(stripe\.com|simplybook\.it|simplybook\.me)$/i.test(new URL(document.referrer).hostname)) return '';
      // Do not enrol future pages with first-party customer forms. The
      // SimplyBook booking document remains isolated on its own origin.
      if (document.querySelectorAll('form,textarea,input:not([type="checkbox"]),[contenteditable="true"]').length) return '';
      return url.origin + url.pathname;
    } catch (_) { return ''; }
  };
  const googlePermissions = grant => {
    const ads = grant ? 'granted' : 'denied';
    return { analytics_storage: consent.analytics ? 'granted' : 'denied',
      ad_storage: ads, ad_user_data: ads, ad_personalization: ads };
  };
  const startGoogle = page => {
    if (!consent.analytics && !page) return;
    const first = !googleStarted;
    if (first) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', googlePermissions(false));
      googleStarted = true;
    }
    if (Boolean(page) !== adsGranted || (!first && consent.analytics && !gaStarted)) {
      adsGranted = Boolean(page);
      window.gtag('consent', 'update', googlePermissions(adsGranted));
    }
    if (first) {
      window.gtag('js', new Date());
      script('https://www.googletagmanager.com/gtag/js?id=' + (consent.analytics ? GA : ADS), 'maxgym-ga');
    }
    if (consent.analytics && !gaStarted) {
      readSource();
      gaStarted = true;
      window.gtag('config', GA, {
        page_location: cleanLocation(), page_referrer: document.referrer.split('?')[0].split('#')[0],
        linker: { domains: ['maxgymbratislava.simplybook.it'] },
        allow_google_signals: false, allow_ad_personalization_signals: false
      });
      const request = ++handover;
      window.gtag('get', GA, 'client_id', value => {
        if (!consent.analytics || !gaStarted || request !== handover) return;
        if (typeof value === 'string' && /^\d+\.\d+$/.test(value)) gaClient = value;
        sendContext();
      });
      window.gtag('get', GA, 'session_id', value => {
        if (!consent.analytics || !gaStarted || request !== handover) return;
        if (/^\d{1,16}$/.test(String(value))) gaSession = String(value);
        sendContext();
      });
    }
    if (page && !adsStarted) {
      adsStarted = true;
      window.gtag('config', ADS, {
        groups: 'maxgymads', page_location: page, page_referrer: '',
        allow_enhanced_conversions: false, allow_ad_personalization_signals: true
      });
    }
  };
  const apply = () => {
    // A blocked tag must never prevent the other consent choices or booking.
    try { startGoogle(adsPage()); } catch (_) { /* Optional measurement unavailable. */ }
    if (consent.marketing && !metaStarted) {
      metaStarted = true;
      if (!window.fbq) {
        const fbq = function () {
          if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
          else fbq.queue.push(arguments);
        };
        fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
        window.fbq = fbq; window._fbq = fbq;
      }
      window.fbq('consent', 'grant');
      window.fbq('set', 'autoConfig', false, PIXEL);
      window.fbq('init', PIXEL);
      window.fbq('track', 'PageView');
      script('https://connect.facebook.net/en_US/fbevents.js', 'maxgym-meta');
    }
  };

  // SimplyBook's paid confirmation and the GTM relay carry the same invoice ID.
  window.addEventListener('message', event => {
    const frame = document.querySelector('#maxgym-booking iframe');
    if (!frame || event.source !== frame.contentWindow ||
        event.origin !== 'https://maxgymbratislava.simplybook.it' || !event.data) return;

    const message = event.data;
    if (message.event === 'maxgymMeasurementReady') {
      sendContext();
      // A clearly labelled non-purchase smoke check; never a synthetic paid conversion.
      if (message.relayVersion === 9 && new URL(location.href).searchParams.get('mg_measurement_check') === '1' &&
          !countedPayments.has('diagnostic-v9')) {
        countedPayments.add('diagnostic-v9');
        if (consent.analytics && gaStarted) window.gtag('event', 'maxgym_measurement_check',
          {send_to: GA, measurement_version: 9, test_kind: 'non_purchase', ...attribution()});
        if (consent.marketing && metaStarted) window.fbq('trackCustom', 'MAXGYMMeasurementCheck',
          {measurement_version: 9, test_kind: 'non_purchase'});
      }
      return;
    }
    let reference, processor;
    if (message.event === 'bookingDone') {
      reference = message.id;
      processor = message.payment_processor;
    } else if (message.event === 'maxgymPaymentAccepted') {
      reference = message.reference;
      processor = message.processor;
    } else return;

    // A generic bookingDone carries neither field. Pay Later uses the delay processor.
    if (typeof processor !== 'string' || !/^[a-z0-9_-]{1,60}$/i.test(processor) ||
        /^(delay|pay_later|paylater|cash|manual|free|onsite|offline)$/i.test(processor)) return;
    if (Number.isSafeInteger(reference) && reference > 0) reference = String(reference);
    if (typeof reference !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(reference)) return;

    // Acknowledge even a duplicate or a declined measurement choice. The sender
    // retries briefly when the host page is still loading after a payment return.
    if (message.event === 'maxgymPaymentAccepted') frame.contentWindow.postMessage({
      event: 'maxgymPaymentAcknowledged', reference
    }, event.origin);
    const transaction = typeof message.invoiceNumber === 'string' &&
      /^[a-z0-9_-]{1,80}$/i.test(message.invoiceNumber) ? message.invoiceNumber : 'SB-' + reference;
    const payload = { send_to: GA, booking_provider: 'simplybook', transaction_id: transaction,
      invoice_id: reference, page_location: cleanLocation(), ...attribution() };
    const mark = channel => {
      const key = channel + '-' + reference;
      if (countedPayments.has(key)) return false;
      try { if (localStorage.getItem('maxgym-paid-v2-' + key)) return false; } catch (_) {}
      countedPayments.add(key);
      try { localStorage.setItem('maxgym-paid-v2-' + key, String(Date.now())); } catch (_) {}
      return true;
    };
    if (consent.analytics && gaStarted && mark('ga')) window.gtag('event', 'booking_paid', payload);
    if (consent.marketing && metaStarted && mark('meta')) window.fbq('trackCustom', 'PaidBooking',
      { transaction_id: transaction }, { eventID: 'paid-' + reference });

    // Value is supplied by SimplyBook's paid invoice model, never inferred from a price list.
    if (message.event !== 'maxgymPaymentAccepted' || typeof message.amount !== 'number' ||
        !Number.isFinite(message.amount) || message.amount <= 0 || message.amount > 100000 ||
        typeof message.currency !== 'string' || !/^[A-Z]{3}$/.test(message.currency)) return;
    const purchase = { ...payload, currency: message.currency, value: message.amount,
      items: [{ item_id: 'maxgym-booking', item_name: 'MAXGYM rezervacia',
        price: message.amount, quantity: 1 }] };
    if (consent.analytics && gaStarted && !countedPurchases.has('ga-' + reference) && mark('ga-purchase')) {
      countedPurchases.add('ga-' + reference);
      window.gtag('event', 'purchase', purchase);
    }
    if (consent.marketing && metaStarted && !countedPurchases.has('meta-' + reference) && mark('meta-purchase')) {
      countedPurchases.add('meta-' + reference);
      window.fbq('track', 'Purchase', { value: message.amount, currency: message.currency,
        order_id: transaction }, { eventID: 'purchase-' + reference });
    }
  });

  const clearMeasurementCookies = () => {
    sourceContext = null;
    try { sessionStorage.removeItem(VISIT_KEY); } catch (_) {}
    try { localStorage.removeItem(HISTORY_KEY); } catch (_) {}
    try {
      localStorage.removeItem(SOURCE_KEY);
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.startsWith('maxgym-paid-v2-')) localStorage.removeItem(key);
      }
    } catch (_) {}
    clearCookies(/^(_ga(?:_|$)|_gid$|_gat|_fbp$|_fbc$)/);
  };
  const clearCookies = pattern => {
    document.cookie.split(';').forEach(part => {
      const name = part.split('=')[0].trim();
      if (!pattern.test(name)) return;
      ['', location.hostname, '.' + location.hostname, '.maxgym.sk'].forEach(domain => {
        document.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax' + (domain ? '; domain=' + domain : '');
      });
    });
  };

  const withdrawAds = () => {
    consent.googleAds = false;
    if (adsGranted) {
      try { window.gtag('consent', 'update', googlePermissions(false)); } catch (_) {}
    }
    adsStarted = adsGranted = false;
    try { clearCookies(/^_gcl_[a-zA-Z0-9_]+$/); } catch (_) {}
  };
  const panel = document.createElement('section');
  panel.className = 'mg-consent'; panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'mg-consent-title');
  panel.hidden = Boolean(stored);
  const title = document.createElement('h2'); title.id = 'mg-consent-title'; title.textContent = copy.title;
  const text = document.createElement('p'); text.textContent = copy.text;
  const policy = document.createElement('a'); policy.href = '/ochrana-osobnych-udajov/#meranie'; policy.textContent = copy.policy;
  const choices = document.createElement('div'); choices.className = 'mg-consent-choices'; choices.hidden = true;
  const checkbox = (key, label) => {
    const row = document.createElement('label');
    const input = document.createElement('input'); input.type = 'checkbox'; input.checked = consent[key];
    row.append(input, document.createTextNode(label)); choices.append(row); return input;
  };
  const analytics = checkbox('analytics', copy.analytics);
  const marketing = checkbox('marketing', copy.marketing);
  const googleAds = adsEnabled ? checkbox('googleAds', copy.googleAds) : null;
  const notice = document.createElement('p'); notice.textContent = copy.necessary; choices.append(notice);
  const buttons = document.createElement('div'); buttons.className = 'mg-consent-actions';
  const button = (label, action) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.addEventListener('click', action); buttons.append(b); return b;
  };
  const persist = (a, m, g = false) => {
    if (!m || (consent.analytics && !a)) { try { window.dispatchEvent(new Event('mg-capi-revoke')); } catch {} }
    const revoked = (consent.analytics && !a) || (consent.marketing && !m);
    const wasGranted = consent.googleAds || consent.analytics || consent.marketing;
    const choice = { version: 1, analytics: a, marketing: m, time: Date.now() };
    consent = { ...choice, googleAds: false };
    if (adsEnabled) { try { localStorage.removeItem(ADS_KEY); } catch (_) {} }
    try {
      localStorage.setItem(KEY, JSON.stringify(choice));
      if (adsEnabled && g === true) {
        localStorage.setItem(ADS_KEY, JSON.stringify({granted: true, time: choice.time, destination: ADS}));
        consent.googleAds = adsChoice(choice) && adsChoice(JSON.parse(localStorage.getItem(KEY)));
      }
    } catch (_) { /* No Ads if a separate decision could not be stored. */ }
    const saved = readChoice();
    const saveFailed = saved?.time !== choice.time || saved.analytics !== a || saved.marketing !== m ||
      (adsEnabled && adsChoice(saved) !== g);
    if (saveFailed && wasGranted) {
      try { sessionStorage.setItem(DENY_KEY, '1'); } catch (_) {}
      consent.googleAds = false;
    } else if (!saveFailed) {
      try { sessionStorage.removeItem(DENY_KEY); } catch (_) {}
    }
    if (adsEnabled && !consent.googleAds) withdrawAds();
    panel.hidden = true;
    if (revoked && !consent.analytics) {
      ++handover;
      gaClient = gaSession = null;
    }
    if (saveFailed && wasGranted) {
      // Keep booking usable, but warn instead of silently restoring the old grant.
      if (window.fbq && !m) window.fbq('consent', 'revoke');
      if (googleStarted) window.gtag('consent', 'update', googlePermissions(false));
      if (revoked) clearMeasurementCookies();
      reopen.textContent = en ? 'Settings not saved. Clear site data.' : 'Voľba sa neuložila. Vymažte údaje webu.';
      reopen.setAttribute('aria-live','polite');
      return;
    }
    reopen.textContent = copy.reopen;
    if (revoked) {
      if (window.fbq) window.fbq('consent', 'revoke');
      clearMeasurementCookies();
      // Unload third-party libraries rather than leaving active listeners after withdrawal.
      location.reload(); return;
    }
    apply(); reopen.focus();
    sendContext();
  };
  button(copy.reject, () => persist(false, false));
  button(copy.accept, () => persist(true, true, true));
  const settings = button(copy.settings, () => {
    choices.hidden = false; save.hidden = false; settings.hidden = true; analytics.focus();
  });
  const save = button(copy.save, () => persist(analytics.checked, marketing.checked, googleAds?.checked)); save.hidden = true;
  panel.append(title, text, policy, choices, buttons);
  const reopen = document.createElement('button'); reopen.type = 'button';
  reopen.className = 'mg-consent-reopen'; reopen.textContent = copy.reopen;
  reopen.addEventListener('click', () => {
    analytics.checked = consent.analytics; marketing.checked = consent.marketing;
    if (googleAds) googleAds.checked = consent.googleAds;
    panel.hidden = false; choices.hidden = false; save.hidden = false; settings.hidden = true;
    analytics.focus();
  });
  // Match visual and keyboard order. The gallery viewer depends on the fixed panel.
  const slot = !document.getElementById('gallery-viewer') &&
    (document.querySelector('.mg-book .booking-choices, body > .hero') || document.querySelector('body > header'));
  if (slot) {
    panel.classList.add('mg-consent-inline');
    slot.after(panel, reopen);
  } else {
    document.body.append(panel, reopen);
  }
  if (adsEnabled) {
    const syncWithdrawal = () => {
      const choice = readBlocked() ? null : readChoice();
      // Other tabs may withdraw, never grant permission in this document.
      if (consent.analytics && !choice?.analytics) {
        consent.analytics = analytics.checked = false;
        sourceContext = gaClient = gaSession = null;
        try { sessionStorage.removeItem(VISIT_KEY); } catch (_) {}
        if (googleStarted) window.gtag('consent', 'update', googlePermissions(adsGranted && adsChoice(choice)));
        gaStarted = false;
      }
      if (consent.marketing && !choice?.marketing) {
        consent.marketing = marketing.checked = false;
        if (window.fbq) window.fbq('consent', 'revoke');
        metaStarted = false;
      }
      if (!adsChoice(choice)) {
        googleAds.checked = false;
        withdrawAds();
      }
    };
    if (!consent.googleAds) withdrawAds();
    window.addEventListener('pageshow', event => { if (event.persisted) syncWithdrawal(); });
    window.addEventListener('storage', event => {
      if (event.key === ADS_KEY || event.key === KEY || event.key === null) syncWithdrawal();
    });
  }
  if (!stored) clearMeasurementCookies();
  apply();
  // Optional booking-link analytics. A click is intent, not a reservation or payment.
  // Do not delay, alter or cancel link navigation, and do not send link parameters.
  const clickOrigins = new Set(['https://maxgym.sk', 'https://www.maxgym.sk']);
  const clickPages = new Set(['/rezervacia/', '/en/rezervacia/', '/cennik/', '/en/cennik/']);
  const clickEvents = new Map([
    ['/v2/book/service/2/', 'mg_click_pro_75'],
    ['/v2/book/service/4/', 'mg_click_pro_150'],
    ['/v2/book/service/3/', 'mg_click_solo_75'],
    ['/v2/book/service/5/', 'mg_click_solo_150'],
    ['/v2/packages/5/', 'mg_click_solo_pack_3'],
    ['/v2/packages/6/', 'mg_click_solo_pack_8'],
    ['/v2/packages/7/', 'mg_click_solo_pack_12'],
    ['/v2/packages/8/', 'mg_click_solo_pack_20'],
    ['/v2/packages/9/', 'mg_click_pro_pack_3'],
    ['/v2/packages/10/', 'mg_click_pro_pack_8'],
    ['/v2/packages/11/', 'mg_click_pro_pack_12'],
    ['/v2/packages/12/', 'mg_click_pro_pack_20'],
    ['/v2/packages/', 'mg_click_packages_list']
  ]);
  const measureBookingClick = event => {
    try {
      if (!event.isTrusted || event.defaultPrevented ||
          !(event.type === 'click' && event.button === 0 || event.type === 'auxclick' && event.button === 1)) return;
      if (!clickOrigins.has(location.origin) || !clickPages.has(location.pathname)) return;
      // A revoked, expired, corrupt or inaccessible decision must fail closed.
      // Explicit access also fails closed if sessionStorage itself is unavailable.
      if (!consent.analytics || !gaStarted || readBlocked() ||
          sessionStorage.getItem(DENY_KEY) === '1' || readChoice()?.analytics !== true ||
          typeof window.gtag !== 'function') return;
      const a = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!a || a.hasAttribute('download')) return;
      const target = new URL(a.href);
      if (target.origin !== 'https://maxgymbratislava.simplybook.it' || target.username || target.password) return;
      const name = clickEvents.get(target.pathname);
      if (!name) return;
      window.gtag('event', name, { send_to: GA, page_location: location.origin + location.pathname });
    } catch (_) { /* Optional analytics must never obstruct booking. */ }
  };
  if (clickOrigins.has(location.origin) && clickPages.has(location.pathname)) {
    document.addEventListener('click', measureBookingClick, { passive: true });
    document.addEventListener('auxclick', measureBookingClick, { passive: true });
  }
  // Recheck the stored decision before handing context to a restored widget.
  window.addEventListener('pageshow', event => { if (event.persisted && consent.analytics) sendContext(); });
  window.addEventListener('storage', event => {
    if (event.key !== KEY) return;
    try { if (JSON.parse(event.newValue)?.analytics === true) return; } catch (_) {}
    sourceContext = null;
    try { sessionStorage.removeItem(VISIT_KEY); } catch (_) {}
  });
})();


;// Optional, non-blocking booking reconciliation. V2, no changes to payment or Pixel.
(() => {
  'use strict';
  if (location.origin !== 'https://maxgym.sk' || window.mgBinding1) return;
  window.mgBinding1 = true;
  const live = false; // no browser IDs sent by the control build
  const key = 'maxgym-capi-cancel-v1', consentKey = 'maxgym-consent-v1';
  const read = k => {try{return JSON.parse(localStorage.getItem(k));}catch{return null;}};
  const post = data => fetch('https://meranie.maxgym.sk/?op=bind', {mode:'cors',
    method:'POST', credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer',
    redirect:'error', keepalive:true, headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data)
  });
  const revoke = () => {
    try {
      const t=read(key);
      if (!t || !/^[a-f0-9]{64}$/.test(t.id)) return;
      if (Date.now() - t.time < 10800000) post({action:'revoke',cancel:t.id}).catch(()=>{});
      localStorage.removeItem(key);
    } catch {}
  };
  window.addEventListener('mg-capi-revoke',revoke);
  window.addEventListener('storage',e=>{if((e.key===consentKey||e.key===null)&&!read(consentKey)?.marketing)revoke();});
  const tag = name => (document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))||'').slice(name.length+1);
  function source(c){
    if(c.analytics!==true)return null;
    const s=visitForBinding();
    if(!s||s.basis!=='paid_visit'||!s.campaign||!freshVisit(s.time)||
       s.medium!=='paid_social'||!['ig','fb','instagram','facebook'].includes(s.source))return null;
    if(/^[1-9]\d{9,19}$/.test(s.content))return s.content;
    const ids = new Map([
      ['maxgym_ako_sparing_20261216/ako_to_funguje','52635903166045'],
      ['maxgym_navstevnost_20261216/ako_vznikol','52637035790445'],
      ['maxgym_navstevnost_20261216/vojdes_37b','52637036460045'],
      ['maxgym_rezervacie_20261216/2_sukromne_posilnovne','52637035189245']
    ]);
    if(s.campaign.includes('/')||typeof s.content!=='string'||s.content.includes('/'))return null;
    return ids.get(s.campaign+'/'+s.content) || null;
  }
  const done=new Set();
  window.addEventListener('message', e=>{
    try {
      const p=e.data;
      if(e.origin!=='https://maxgymbratislava.simplybook.it'||!e.source||!p)return;
      const embedded=window.parent===window;
      if(embedded ? e.source!==document.querySelector('#maxgym-booking iframe')?.contentWindow :
        (e.source!==window.parent || location.pathname!=='/meranie-potvrdenia/'))return;
      const paid=p.event===(embedded?'maxgymPaymentAccepted':'maxgymStandalonePaid');
      const proof=p.event==='mgPaidInvoice2';
      if(!paid&&!proof&&p.event!=='mgPreInvoice1')return;
      // The display label in SimplyBook can vary. Only the server verifies the signed Stripe receipt.
      if(paid&&((!embedded&&p.status!=='paid')||typeof p.processor!=='string'||!/^[a-z0-9_-]{1,60}$/i.test(p.processor)||
          /^(delay|pay_later|paylater|cash|manual|free|onsite|offline)$/i.test(p.processor)||
          typeof p.amount!=='number'||!Number.isFinite(p.amount)||Math.abs(100*p.amount-Math.round(100*p.amount))>0.0001))return;
      if(typeof sessionStorage!=='undefined'&&sessionStorage.getItem('maxgym-withdrawn-v1')==='1')return;
      const now=Date.now(),c=read(consentKey);
      if(c?.version!==1||c.marketing!==true||typeof c.analytics!=='boolean'||!Number.isFinite(c.time)||c.time>now||now-c.time>=180*86400000)return;
      const ref=paid?p.reference:p.ref,invoice=paid?p.invoiceNumber:p.invoice;
      const cents=paid?Math.round(p.amount*100):p.cents;
      if(typeof ref!=='string'||typeof invoice!=='string'||!/^[1-9]\d{0,15}$/.test(ref)||!/^SI-\d{8,18}$/.test(invoice)||
         p.currency!=='EUR'||!Number.isInteger(cents)||cents<1||cents>100000||
         (!paid&&(typeof p.digest!=='string'||!/^[a-f0-9]{64}$/.test(p.digest))))return;
      const action=paid?'confirm':proof?'proof':'reserve',id=action+':'+ref;
      if(done.has(id))return;
      const fbc=tag('_fbc'),fbp=tag('_fbp'),ids={};
      if(/^fb\.\d{1,2}\.\d{10,16}\.\d{1,40}$/.test(fbp))ids.fbp=fbp;
      if(/^fb\.\d{1,2}\.\d{10,16}\.[A-Za-z0-9_-]{1,500}$/.test(fbc))ids.fbc=fbc;
      const matchable=!!(ids.fbp||ids.fbc);
      if(!matchable&&!paid)return;
      let t=read(key);
      if(!t||!/^[a-f0-9]{64}$/.test(t.id)||!Number.isFinite(t.time)||now-t.time>=10800000||now<t.time){
        t={id:Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')};
      }
      t.time=now;localStorage.setItem(key,JSON.stringify(t));
      const data={action,ref,invoice,currency:'EUR',cents,matchable,marketing:true,analytics:c.analytics===true,
        version:2,issued:Math.floor(now/1000),consented:Math.floor(c.time/1000),ad:source(c),cancel:t.id};
      if(!paid){data.digest=p.digest;if(live&&c.serverMeta===true)Object.assign(data,ids);}
      done.add(id);
      post(data).catch(()=>{});
    } catch {}
  });
})();
})();
