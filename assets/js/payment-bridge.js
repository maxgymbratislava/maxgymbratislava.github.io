// MAXGYM visit attribution 20261216. Keep purchase validation and consent independent.
(() => {
  'use strict';
  const freshVisit = (time,age=30*60000) => Number.isFinite(time) && Date.now() >= time && Date.now()-time < age;
  let visitForBinding = () => null;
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
      // Provide earlier contact only for the same tab, never as the current landing.
      try {
        const v=JSON.parse(sessionStorage.getItem('maxgym-visit-v2'));
        if (v && freshVisit(v.time) && v.prior && freshVisit(v.prior.time,30*86400000)) {
          result.priorVisitTime=v.time;
          result.prior={campaign:tag(v.prior.campaign),content:tag(v.prior.content),
            source:tag(v.prior.source),medium:tag(v.prior.medium),time:v.prior.time};
        }
      } catch (_) {}
      const match = document.cookie.match(/(?:^|;\s*)_ga=GA\d+\.\d+\.(\d+\.\d+)(?:;|$)/);
      if (match) result.client = match[1];
    }
    window.parent.postMessage(result, SB);
  };
  window.addEventListener('message', event => {
    if (event.origin !== SB || event.source !== window.parent || !event.data) return;
    const p = event.data;
    if (p.event === 'maxgymBridgeHello') { ready(); return; }
    if (p.event === 'maxgymCheckoutSource') {
      const v = p.context;
      const current = consent().analytics && v && v.basis==='paid_visit' && freshVisit(v.time) ?
        {time:v.time,basis:v.basis,campaign:tag(v.campaign),content:tag(v.content),
          source:tag(v.source),medium:tag(v.medium)} : null;
      visitForBinding = () => current;
      return;
    }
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
