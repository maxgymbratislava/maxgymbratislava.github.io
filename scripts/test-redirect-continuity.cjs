const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const privacy = fs.readFileSync(process.env.MAXGYM_TEST_PRIVACY || 'assets/js/privacy.js','utf8');
const relay = fs.readFileSync(process.env.MAXGYM_TEST_RELAY || 'scripts/simplybook-paid-gtm.html','utf8').replace(/^<script[^>]*>\s*|\s*<\/script>\s*$/g,'');
const sourceKey='maxgym-source-v1';
class Store extends Map {getItem(k){return this.get(k)||null}setItem(k,v){this.set(k,String(v))}removeItem(k){this.delete(k)}key(i){return [...this.keys()][i]}get length(){return this.size}}
class El {constructor(tag){this.tagName=tag;this.children=[];this.events={}}append(...c){this.children.push(...c)}appendChild(c){this.append(c)}setAttribute(k,v){this[k]=v}addEventListener(k,v){this.events[k]=v}focus(){}click(){this.events.click()}}
const consent=(a,m)=>({version:1,analytics:a,marketing:m,time:Date.now()});
function host({a=false,m=false,saved=true,url='https://maxgym.sk/rezervacia/?utm_source=instagram&utm_medium=paid_social&utm_campaign=maxgym_pro_sparing_03&utm_content=posli_to_sparingovi',store=new Store()}={}){
  if(saved)store.setItem('maxgym-consent-v1',JSON.stringify(consent(a,m)));
  const nodes=[],listeners={},sent=[],frame={contentWindow:{postMessage:(d,o)=>sent.push({d,o})}},head=new El('head');
  const links=[{href:'https://maxgymbratislava.simplybook.it/v2/book/'},{href:'https://example.com'}];
  const document={documentElement:{lang:'sk'},head,body:new El('body'),referrer:'https://instagram.com/',cookie:'',
    createElement:t=>{const e=new El(t);nodes.push(e);return e},createTextNode:t=>({textContent:t}),
    getElementById:id=>head.children.find(x=>x.id===id),querySelector:()=>frame,querySelectorAll:()=>links};
  const window={addEventListener:(k,v)=>listeners[k]=v};
  vm.runInNewContext(privacy,{window,document,location:{href:url,hostname:'maxgym.sk',reload(){}},URL,Date,localStorage:store});
  const send=(d,origin='https://maxgymbratislava.simplybook.it',source=frame.contentWindow)=>listeners.message({data:d,origin,source});
  const ga=()=>window.dataLayer?window.dataLayer.map(x=>Array.from(x)).filter(x=>x[0]==='event'):[];
  const meta=()=>window.fbq?window.fbq.queue:[];
  return{window,document,nodes,store,links,sent,send,ga,meta,click:t=>nodes.find(n=>n.textContent===t).click()};
}
const paid={event:'maxgymPaymentAccepted',reference:'42',processor:'stripe',invoiceNumber:'SI-2026000042',amount:10,currency:'EUR',email:'secret@example.com'};
function child({standalone=false,cookie=true,url='https://maxgymbratislava.simplybook.it/v2/invoice/pay/private-token/',referrer='https://maxgym.sk/rezervacia/',lateRequire=false,ss=new Store(),ls=new Store(),currentInvoice=null}={}){
 const listeners={},posts=[],attrs={},head=new El('head'),body=new El('body'),bridgePosts=[];let observe;
 const parent=standalone?null:{postMessage:(d,o)=>posts.push({d,o})};
 const window={addEventListener:(k,v)=>(listeners[k]||(listeners[k]=[])).push(v),removeEventListener:(k,v)=>{listeners[k]=(listeners[k]||[]).filter(f=>f!==v)}};window.parent=standalone?window:parent;
 const document={cookie:cookie?'cookies_accepted=yes':'allowCookies=yes',documentElement:{setAttribute:(k,v)=>attrs[k]=v},head,body,getElementById:id=>head.children.find(x=>x.id===id),createElement:t=>{const el=new El(t);if(t==='iframe')el.contentWindow={postMessage:(data,origin)=>bridgePosts.push({data,origin})};return el},referrer:referrer};
 let timers=[];
 const context={window,document,location:{origin:'https://maxgymbratislava.simplybook.it',href:url},URL,Date,Number,sessionStorage:ss,localStorage:ls,setTimeout:f=>{timers.push(f);return timers.length},clearTimeout(){},require:(names,cb)=>cb({getInstance:()=>({on:(name,fn)=>{assert.equal(name,'perform:event');observe=fn},getPlugin:()=>({_controller:{_invoiceModel:currentInvoice}})})})};
 if(lateRequire){const loader=context.require;delete context.require;timers.unshift(()=>context.require=loader)}
 vm.runInNewContext(relay,context);
 const finish=(overrides={},info={payment_processor:'stripe'})=>observe('onFinishPayment',[null,info,{get:k=>({id:42,number:'SI-2026000042',status:'paid',amount:'10.00',currency:'EUR',...overrides})[k]}]);
 const ga=()=>window.dataLayer?window.dataLayer.map(x=>Array.from(x)).filter(x=>x[0]==='event'):[];
 return{attrs,posts,ss,finish,ga,context,window,document,bridgePosts,flush:()=>{if(!standalone)return;let n=0;while(timers.length&&n++<300){const batch=timers;timers=[];batch.forEach(fn=>fn())}},emit:(data,origin,source)=>[...(listeners.message||[])].forEach(fn=>fn({data,origin,source}))};
}

// Reproduce vendor path navigation: ordinary utm/_gl fields are dropped;
// host_url survives because SimplyBook lists it in nav_sticky_params.
let h=host({a:true,m:true});
for(const command of h.window.dataLayer) {
  if(command[0]==='get' && command[2]==='client_id')command[3]('12345.67890');
  if(command[0]==='get' && command[2]==='session_id')command[3]('1796500000');
}
h.send({event:'maxgymMeasurementReady'});
const decorated=new URL(h.links[0].href);
assert(decorated.searchParams.has('host_url'),'REGRESSION: handover must survive vendor router before GTM loads');
const route=new URL('https://maxgymbratislava.simplybook.it/v2/book/service/2/');
route.searchParams.set('host_url',decorated.searchParams.get('host_url'));
let c=child({standalone:true,url:route.href});c.finish();c.flush();
let p=c.ga().find(x=>x[1]==='purchase')[2];
assert.equal(p.mg_campaign,'maxgym_pro_sparing_03');assert.equal(p.mg_content,'posli_to_sparingovi');
const config=c.window.dataLayer.map(x=>Array.from(x)).find(x=>x[0]==='config')[2];
assert.equal(config.client_id,'12345.67890');assert.equal(config.session_id,'1796500000');
assert.equal(config.campaign_source,'instagram');
assert(!JSON.stringify(c.ga()).includes('mg_client'));assert(!JSON.stringify(c.ga()).includes('host_url'));
console.log('PASS: router-stripped UTM, ad content, client and session continuity.');
// Payment opens in another same-origin tab: sessionStorage is new.
const durable=new Store();
child({standalone:true,ls:durable,url:route.href}).flush();
c=child({standalone:true,ls:durable});c.finish();c.flush();
assert.equal(c.ga().find(x=>x[1]==='purchase')[2].mg_campaign,'maxgym_pro_sparing_03');
assert(!JSON.stringify([...durable.values()]).includes('hostConsent'),'Do not persist a marketing consent delegation across tabs');
const deniedStore=new Store();c=child({standalone:true,cookie:false,ls:deniedStore,url:route.href});c.finish();c.flush();
assert.equal(c.ga().length,0);assert.equal(deniedStore.size,0);
const foreign=new URL(route);foreign.searchParams.set('host_url','https://foreign.example/?utm_campaign=spoof&mg_client=1.2');
c=child({standalone:true,url:foreign.href});c.finish();c.flush();
assert.equal(c.ga().find(x=>x[1]==='purchase')[2].mg_campaign,'unknown');
console.log('PASS: new-tab payment return, refusal and foreign handover protection.');
// Model is already paid before asynchronous GTM has installed its listener.
const model=(status='paid',processor='stripe')=>({get:k=>({id:'fixture-late-91',number:'SI-FIXTURE-91',status,payment_processor:processor,amount:'20',currency:'EUR'})[k]});
c=child({standalone:true,currentInvoice:model()});c.flush();
assert.equal(c.ga().filter(x=>x[1]==='purchase').length,1,'REGRESSION: already rendered paid return must not be missed');
for(const m of [model('pending'),model('paid','delay')]){
 c=child({standalone:true,currentInvoice:m});c.flush();assert.equal(c.ga().filter(x=>x[1]==='purchase').length,0);
}
c=child({standalone:true,url:'https://maxgymbratislava.simplybook.it/v2/invoice/list/',currentInvoice:model()});c.flush();
assert.equal(c.ga().filter(x=>x[1]==='purchase').length,0,'Never backfill an invoice list/history');
console.log('PASS: late GTM subscription, paid-only model, no invoice history replay.');
// Forward original Meta click/browser identity only with explicit marketing choice.
h=host({a:true,m:true});
h.document.cookie='_fbc=fb.1.1796500000000.fixture_click_91; _fbp=fb.1.1796500000000.123456789';
h.send({event:'maxgymMeasurementReady'});
let msg=h.sent.at(-1).d;
assert.equal(msg.meta.fbc,'fb.1.1796500000000.fixture_click_91');
c=child();c.emit(msg,'https://maxgym.sk',c.window.parent);
let ret=child({standalone:true,ss:c.ss});ret.finish();ret.flush();
assert.equal(ret.bridgePosts[0].data.meta.fbc,msg.meta.fbc);
assert.equal(ret.bridgePosts[0].data.consent.marketing,true);
h=host({a:true,m:false});h.document.cookie='_fbc=fb.1.1796500000000.fixture_click_91';h.send({event:'maxgymMeasurementReady'});
assert.equal(h.sent.at(-1).d.meta,null);
console.log('PASS: Meta click identity handover, category separation. NO NETWORK, NO PAYMENT.');
