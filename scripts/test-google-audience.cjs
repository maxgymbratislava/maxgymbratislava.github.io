'use strict';
// Offline only: scripts are inert objects, messages stay in memory, no network APIs.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const raw = require('node:fs').readFileSync(require('node:path').join(__dirname, '../assets/js/privacy.js'), 'utf8');
const GA = 'G-CLP2PW76E6', AW = 'AW-18640260566', KEY = 'maxgym-consent-v1';
const declaration = /const ADS\s*=\s*['"](?:AW-\d+)?['"]\s*;/;
assert.equal(raw.match(declaration)?.[0], "const ADS = '" + AW + "';", 'Expected verified MAXGYM Google Ads destination');
const source = id => id === AW ? raw : raw.replace(declaration, "const ADS = '" + id + "';");
const sb = 'https://maxgymbratislava.simplybook.it';
const adsSignals = ['ad_storage','ad_user_data','ad_personalization'];
function boot({ path = '/', store = new Map(), tab = new Map(), framed = false, id = AW,
  referrer = '', blockGoogle = false, withForm = false } = {}) {
  const nodes = [], messages = [], listeners = {}, scripts = [], cookieWrites = [];
  function element(tag) {
    const el = { tag, children: [], append(...xs) { this.children.push(...xs); }, focus() {},
      setAttribute(k,v) { this[k] = v; }, addEventListener(k,fn) { this[k] = fn; } };
    nodes.push(el); return el;
  }
  const location = new URL(path, 'https://maxgym.sk/');
  let reloads = 0;
  location.reload = () => ++reloads;
  const storage = m => ({ getItem: k => m.get(k) ?? null, setItem: (k,v) => m.set(k,String(v)),
    removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } });
  const frame = {contentWindow: {postMessage: (msg,origin) => { assert.equal(origin,sb); messages.push(msg); }}};
  const document = { documentElement: {lang: location.pathname.startsWith('/en/') ? 'en' : 'sk'},
    get cookie() { return '_gcl_au=old; _ga=old; _fbp=old; session=keep'; },
    set cookie(v) { cookieWrites.push(v); }, referrer, body: element('body'),
    head: { append(s) {
      if (blockGoogle && s.src.includes('/gtag/js')) throw Error('Google tag blocked');
      scripts.push(s);
    } },
    createElement: element, createTextNode: textContent => ({textContent}),
    getElementById: name => scripts.find(s => s.id === name),
    querySelectorAll: s => withForm && s.includes('form') ? [{}] : [],
    querySelector: q => q === '#maxgym-booking iframe' ? frame : null };
  const emit = e => (listeners[e.type] || []).forEach(fn => fn(e));
  const window = { location, document, dispatchEvent: emit, addEventListener(k,f) { (listeners[k] ??= []).push(f); } };
  window.self = window; window.parent = window.top = framed ? {} : window;
  vm.runInNewContext(source(id), {window, self: window, top: window.top, document, location, URL,
    URLSearchParams, Event, localStorage: storage(store), sessionStorage: storage(tab)}, {timeout: 1000});
  const click = name => nodes.find(x => x.tag === 'button' && x.textContent === name).click();
  function choose(a,m,g) {
    click('Nastavenie cookies');
    const inputs = nodes.filter(x => x.tag === 'input');
    assert.equal(inputs.length, 3);
    inputs.forEach((el,i) => { el.checked = [a,m,g][i]; });
    click('Uložiť výber');
  }
  const calls = () => Array.from(window.dataLayer || [], args => Array.from(args));
  const meta = () => Array.from(window.fbq?.queue || [], args => Array.from(args));
  const pay = () => emit({ type: 'message', source: frame.contentWindow, origin: sb, data: {
    event: 'maxgymPaymentAccepted', reference: 'offline-123', amount: 10, currency: 'EUR', processor: 'stripe'} });
  return {calls, meta, choose, click, scripts, messages, store, pay, cookieWrites, emit, reloads: () => reloads};
}

function check(b,a,m,g) {
  const calls = b.calls(), configs = calls.filter(c => c[0] === 'config');
  assert.deepEqual(configs.map(c => c[1]).sort(), [a && GA, g && AW].filter(Boolean).sort());
  const libs = b.scripts.map(s => s.src);
  assert.equal(libs.length, +(a || g) + +m);
  if (a || g) assert(libs.includes('https://www.googletagmanager.com/gtag/js?id=' + configs[0][1]));
  if (m) assert(libs.includes('https://connect.facebook.net/en_US/fbevents.js'));
  assert.equal(b.meta().filter(c => c[1] === 'PageView').length, +m);
  const state = {};
  for (const [command,target,options] of calls) {
    if (command === 'consent') Object.assign(state, options);
    if (command === 'config' && target === AW) {
      for (const k of adsSignals) assert.equal(state[k],'granted',k);
      assert.match(options.page_location, /^https:\/\/maxgym\.sk\/[a-z/-]*$/);
      assert.equal(options.page_referrer, '');
      assert.equal(options.allow_enhanced_conversions, false);
      assert.doesNotMatch(JSON.stringify(options), /@|%40|offline-123|simplybook|invoice_id/i);
    }
    if (!g) for (const k of adsSignals) assert.notEqual(state[k],'granted',k);
    if (!a) assert.notEqual(state.analytics_storage,'granted');
  }
  if (a || g) assert.equal(state.analytics_storage, a ? 'granted' : 'denied');
  if (!g) assert.doesNotMatch(JSON.stringify([b.scripts,calls]),/AW-\d+/);
  assert.doesNotMatch(JSON.stringify(b.messages),/googleAds|AW-\d+/);
}

const empty = boot();
check(empty,false,false,false);
empty.click('Odmietnuť nepovinné'); check(empty,false,false,false);
const old = {version:1, time:Date.now(), analytics:true, marketing:true};
check(boot({store:new Map([[KEY,JSON.stringify(old)]])}),true,true,false);
for (const id of ['', 'AW-0', 'G-1234567890', 'AW-1234567890/Conversion']) {
  const disabled = boot({id});
  disabled.click('Prijať všetko'); check(disabled,true,true,false);
}

for (let mask = 0; mask < 8; mask++) {
  const flags = [1,2,4].map(bit => Boolean(bit & mask));
  const b = boot({path:'/rezervacia/'});
  b.choose(...flags); b.choose(...flags); check(b,...flags);
  check(boot({store:new Map(b.store)}),...flags);
  b.pay(); b.pay();
  assert.equal(b.messages.filter(v => v.event === 'maxgymPaymentAcknowledged').length,2);
  const events = b.calls().filter(c => c[0] === 'event');
  assert.deepEqual(events.map(c => c[1]), flags[0] ? ['booking_paid','purchase'] : []);
  assert.equal(b.meta().filter(c => c[1] === 'Purchase').length,+flags[1]);
  const group = b.calls().find(c => c[0] === 'config' && c[1] === AW)?.[2]?.groups;
  if (flags[2]) for (const e of events)
    assert(e[2].send_to === GA || (!e[2].send_to && group && !String(group).includes('default')), 'No booking data to Ads');
  check(b,...flags);
}
for (const first of [[true,false,false],[false,false,true]]) {
  const b = boot(); b.choose(...first); check(b,...first);
  b.choose(true,false,true); check(b,true,false,true);
}
const all = boot(); all.click('Prijať všetko'); check(all,true,true,true);
const stored = () => new Map(all.store);
const adKey = 'maxgym-google-ads-v1';
const grant = JSON.parse(all.store.get(adKey));
assert.equal(grant.destination,AW); assert.equal(grant.granted,true);
// A privacy blocker must not interrupt the provider acknowledgment or Meta.
for (const failure of ['write','storage','tag']) {
  const store = new Map(), blocked = () => { throw Error('Storage disabled'); };
  if (failure === 'write') store.set = blocked;
  if (failure === 'storage') store.get = store.set = store.delete = blocked;
  const b = boot({store, path:'/rezervacia/',blockGoogle:failure === 'tag'});
  b.click('Prijať všetko');
  if (failure === 'tag') assert(!b.scripts.some(s => s.src.includes('/gtag/js')));
  else check(b,true,true,false);
  b.pay(); b.pay();
  assert.equal(b.messages.filter(v => v.event === 'maxgymPaymentAcknowledged').length,2,failure);
  assert.equal(b.meta().filter(c => c[1] === 'Purchase').length,1,failure);
  assert.equal(b.reloads(),0);
}
for (const diff of [{time:grant.time-1},{destination:'AW-9876543210'},{granted:'true'}])
  check(boot({store:stored().set(adKey,JSON.stringify({...grant,...diff}))}),true,true,false);
const staleTime = Date.now() - 181 * 86400000;
check(boot({store:stored().set(KEY,JSON.stringify({...old,time:staleTime}))
  .set(adKey,JSON.stringify({...grant,time:staleTime}))}),false,false,false);
check(boot({store:stored(),path:'/rezervacia/?utm_source=ig&fbclid=opaque',referrer:'https://example.org/?private=1'}),true,true,true);
for (const referrer of ['https://checkout.stripe.com/',sb+'/','https://clients.simplybook.me/'])
  check(boot({store:stored(),path:'/rezervacia/',referrer}),true,true,false);
for (const path of ['/en/','/cennik/','/vybavenie/','/galeria/','/uzitocne-info/','/en/rezervacia/'])
  check(boot({store:stored(),path}),true,true,true);
for (const path of ['/test/','/obchodne-podmienky/','/reklamacny-poriadok/','/ochrana-osobnych-udajov/',
  '/meranie-potvrdenia/','/new-page/','http://maxgym.sk/','https://maxgym.sk.example/',
  '/?unknown=1','/rezervacia/?email=a%40example.org','/?utm_source=a%40example.org','/#a@example.org']) {
  const b = boot({store:stored(),path});
  assert.doesNotMatch(JSON.stringify([b.scripts,b.calls()]), /AW-\d+/, path);
  for (const c of b.calls().filter(c => c[0] === 'consent'))
    for (const k of adsSignals) assert.notEqual(c[2][k],'granted',path);
}
check(boot({store:stored(),framed:true}),true,true,false);
check(boot({store:stored(),withForm:true}),true,true,false);
for (const type of ['storage','pageshow']) {
  const b = boot({store:stored()});
  b.store.delete(adKey);
  b.store.set(KEY,JSON.stringify({...old,analytics:false,marketing:false}));
  b.emit({type,key:KEY,persisted:true,newValue:b.store.get(KEY)});
  b.pay();
  const update = b.calls().findLast(c => c[0] === 'consent' && c[1] === 'update');
  for (const k of [...adsSignals,'analytics_storage']) assert.equal(update[2][k],'denied',k);
  assert.equal(b.calls().filter(c => c[0] === 'event').length,0);
  assert.equal(b.meta().filter(c => c[1] === 'Purchase').length,0);
  assert.equal(b.messages.filter(v => v.event === 'maxgymPaymentAcknowledged').length,1);
  assert.equal(b.reloads(),0);
}
{
  const store=stored(), tab=new Map(), b=boot({store,tab});
  store.set = store.delete = () => { throw Error('Read-only storage'); };
  b.choose(false,false,false);
  assert.equal(b.reloads(),0);
  check(boot({store,tab}),false,false,false);
}
for (const mode of ['Ads only','Keep GA/Meta','storage','pageshow']) {
  const keep = mode !== 'Ads only';
  const b = boot({path:'/rezervacia/'}); b.choose(keep,keep,true);
  b.cookieWrites.length = 0;
  if (mode === 'storage' || mode === 'pageshow') {
    b.store.delete(adKey);
    b.emit({type:mode,key:adKey,persisted:true});
  } else b.choose(keep,keep,false);
  assert.equal(b.reloads(),0,'Ads withdrawal must not interrupt booking');
  const update = b.calls().findLast(c => c[0] === 'consent' && c[1] === 'update');
  for (const k of adsSignals) assert.equal(update[2][k],'denied',k);
  assert(b.cookieWrites.some(s => s.startsWith('_gcl_au=')));
  assert(!b.cookieWrites.some(s => /^(_ga|_fbp|session)=/.test(s)));
  check(boot({store:b.store}),keep,keep,false);
}
console.log('PASS: offline Google Ads consent matrix, scope, routing, deduplication, persistence and withdrawal');
