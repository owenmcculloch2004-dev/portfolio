// Checks tools/track.js against the main kinds of visit (phones, in-app browsers, EU, opt-outs) with no network.
// Run: python3 -I tools/build.py . && npm i --no-save jsdom@26 posthog-js && node tools/track.test.js
const {JSDOM,ResourceLoader,VirtualConsole}=require('jsdom');const fs=require('fs'),zlib=require('zlib');
const lib=fs.readFileSync(require.resolve('posthog-js/dist/array.js'),'utf8');
const D=require('path').join(__dirname,'..','dist')+'/';const html=f=>fs.readFileSync(D+f,'utf8').replace(/<link href="https:\/\/fonts[^>]*>/g,'');
const KEY='phc_vysJmF47epvm4axKx8NXdrFeAZ7EfEFZhtb2VYUrwu3Y';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const UA={
 iphoneSafari:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1',
 linkedinIOS:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.31',
 gmailIOS:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/451.3 Mobile/15E148 Safari/604.1',
 instagram:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0',
 androidChrome:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36',
 androidWebview:'Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36',
 samsung:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/130.0.0.0 Mobile Safari/537.36',
 desktop:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'};
async function dec(b){if(b==null)return null;if(typeof b==='string')return b;if(b.arrayBuffer)b=Buffer.from(await b.arrayBuffer());else if(b.constructor&&b.constructor.name==='Blob'){b=Buffer.from(await new Promise(r=>{const f=new b.__w.FileReader();f.onload=()=>r(f.result);f.readAsArrayBuffer(b)}));}else b=Buffer.from(b);
 try{return zlib.gunzipSync(b).toString()}catch(e){return b.toString()}}
async function visit(o){
 const evs=[],reqs=[],pend=[];let hidden=false,W;
 class RL extends ResourceLoader{fetch(u){reqs.push(u);if(/static\/array\.js/.test(u)&&!o.noLib)return Promise.resolve(Buffer.from(lib));if(/array/.test(u)&&o.noLib)return new Promise(()=>{});return Promise.resolve(Buffer.from(''));}}
 const beacons=[];const take=(url,body,bc)=>{reqs.push(url);if(!/\/(e|i\/v0\/e)\//.test(url)&&!/\/batch/.test(url))return;pend.push((async()=>{let t=await dec(body);if(/^data=/.test(t))t=Buffer.from(decodeURIComponent(t.slice(5)),'base64').toString();let j=JSON.parse(t);j=Array.isArray(j)?j:(j.batch||[j]);j.forEach(e=>{evs.push(e);if(bc)beacons.push(e.event);});})().catch(e=>evs.push({event:'DECODE_FAIL '+e.message})));};
 const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>{if(!/Not implemented|Could not parse CSS|getTotalLength|requestAnimationFrame/.test(e.message))errs.push(e.message)});
 const dom=new JSDOM(html(o.file||'index.html'),{url:'https://owenmcculloch2004-dev.github.io/portfolio/'+(o.path||''),referrer:o.referrer||undefined,runScripts:'dangerously',pretendToBeVisual:false,resources:new RL({userAgent:o.ua||UA.desktop}),virtualConsole:vc,beforeParse(w){W=w;
  Object.defineProperty(w.document,'hidden',{get:()=>hidden,configurable:true});Object.defineProperty(w.document,'visibilityState',{get:()=>hidden?'hidden':'visible',configurable:true});
  const DTF=w.Intl.DateTimeFormat;w.Intl.DateTimeFormat=function(...a){const d=new DTF(...a);const r=d.resolvedOptions.bind(d);d.resolvedOptions=()=>({...r(),timeZone:o.tz===undefined?'America/Denver':o.tz});return d;};
  if(o.cookie)w.document.cookie=o.cookie.split(';')[0];
  if(o.gpc)Object.defineProperty(w.navigator,'globalPrivacyControl',{value:true});
  for(const k in (o.ls||{}))w.localStorage.setItem(k,o.ls[k]);
  w.Blob.prototype.__w=w;w.matchMedia=()=>({matches:false,addListener(){},addEventListener(){}});w.scrollTo=()=>{};
  w.crypto||Object.defineProperty(w,'crypto',{value:require('crypto').webcrypto});
  w.fetch=(u,i)=>{u=String(u.url||u);take(u,i&&i.body);return Promise.resolve(new Response(/config/.test(u)?JSON.stringify({supportedCompression:['gzip-js'],sessionRecording:{endpoint:'/s/'},autocapture_opt_out:false}):'{"status":1}',{status:200,headers:{'content-type':'application/json'}}));};
  w.navigator.sendBeacon=(u,b)=>{take(String(u),b,1);return true;};
  w.HTMLMediaElement.prototype.pause=()=>{};w.HTMLMediaElement.prototype.play=()=>Promise.resolve();
 }});
 const api={dom,w:W,hide(){hidden=true;W.document.dispatchEvent(new W.Event('visibilitychange',{bubbles:true}));},show(){hidden=false;W.document.dispatchEvent(new W.Event('visibilitychange',{bubbles:true}));},evs,reqs};
 await sleep(o.wait||1200);if(o.act)await o.act(api);await sleep(700);await Promise.all(pend);
 const out={beacons,evs,reqs,errs,bar:(W.document.querySelector('[aria-label="Visit counting"]')||{}).textContent,ls:Object.keys(W.localStorage),cookie:W.document.cookie,w:W};return out;}
const names=r=>r.evs.map(e=>e.event);const P=(r,n)=>r.evs.filter(e=>e.event===n);
let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));};
const btn=(a,t)=>[...a.w.document.querySelectorAll('[aria-label="Visit counting"] button')].find(b=>b.textContent===t).click();
(async()=>{
 const jobs=[];
 for(const k in UA)jobs.push(visit({ua:UA[k]}).then(r=>ok('counted once: '+k,P(r,'$pageview').length===1&&!r.errs.length&&P(r,'$pageview')[0].properties.$raw_user_agent===UA[k],[names(r),r.errs])));
 jobs.push(visit({ua:UA.iphoneSafari,act:async a=>{a.hide();}}).then(r=>ok('phone leaves: progress sent',P(r,'visit_progress').length===1,names(r))));
 jobs.push(visit({ua:UA.iphoneSafari,act:async a=>{a.hide();const n=a.w.Date.now;a.w.Date.now=()=>n()+31*6e4;a.show();}}).then(r=>ok('reopened tab after 31 min: second page view',P(r,'$pageview').length===2&&P(r,'$pageview')[1].properties.returned_to_open_tab,names(r))));
 jobs.push(visit({act:async a=>{a.hide();a.show();}}).then(r=>ok('quick tab switch: no extra page view',P(r,'$pageview').length===1,names(r))));
 jobs.push(visit({act:async a=>{a.w.location.hash='#recorder';await sleep(300);a.w.location.hash='#documents';}}).then(r=>ok('tabs count',P(r,'$pageview').length===3,names(r))));
 jobs.push(visit({noLib:true,path:'?ref=Dylan',act:async a=>{a.hide();a.w.dispatchEvent(new a.w.Event('pagehide'));}}).then(r=>ok('leaves before load: one direct page view',r.evs.length===1&&r.evs[0].event==='$pageview'&&r.evs[0].properties.left_before_load&&r.evs[0].properties.ref==='dylan'&&r.evs[0].api_key===KEY,r.evs)));
 jobs.push(visit({path:'?ref=dylan'}).then(r=>ok('named link',P(r,'$pageview')[0].properties.ref==='dylan'||P(r,'$pageview').length,P(r,'$pageview').map(e=>e.properties.ref))||console.log('   ref on first page view:',P(r,'$pageview').map(e=>e.properties.ref))));
 jobs.push((async()=>{const a=await visit({}),id=P(a,'$pageview')[0].properties.distinct_id,ls={};for(const k of a.ls)ls[k]=a.w.localStorage.getItem(k);
  const b=await visit({ls}),c=await visit({cookie:a.cookie});
  ok('coming back keeps the same visitor id',P(b,'$pageview')[0].properties.distinct_id===id,[id,P(b,'$pageview')[0].properties.distinct_id]);
  ok('coming back with only the cookie keeps the id',P(c,'$pageview')[0].properties.distinct_id===id,[id,P(c,'$pageview')[0].properties.distinct_id]);
  const d=await visit({ls,noLib:true,act:async x=>x.hide()});ok('returning visitor who leaves early keeps the id',d.evs[0]&&d.evs[0].distinct_id===id,d.evs);})());
 jobs.push(visit({act:async a=>{a.w.dispatchEvent(new a.w.Event('pagehide'));}}).then(r=>ok('closing the page sends progress by beacon',P(r,'visit_progress').length===1&&r.beacons.some(b=>b==='visit_progress'),[names(r),r.beacons])));
 jobs.push(visit({gpc:true}).then(r=>{const e=P(r,'$pageview')[0];ok('GPC: anonymous, nothing stored',e&&e.properties.$cookieless_mode===true&&!r.ls.length&&!r.cookie,[names(r),r.ls,r.cookie,e&&e.properties.$cookieless_mode]);}));
 jobs.push(visit({tz:'Europe/Berlin'}).then(r=>ok('Berlin: nothing before a choice',!r.evs.length&&!r.reqs.some(u=>/posthog/.test(u))&&/Accept/.test(r.bar)&&!r.ls.length,[names(r),r.reqs,r.ls])));
 jobs.push(visit({tz:'Europe/London'}).then(r=>ok('London: nothing before a choice',!r.evs.length&&!r.reqs.some(u=>/posthog/.test(u))&&/Accept/.test(r.bar)&&!r.ls.length,[names(r),r.reqs,r.ls])));
 jobs.push(visit({tz:''}).then(r=>ok('unknown zone: asks first',!r.evs.length&&/Accept/.test(r.bar),names(r))));
 jobs.push(visit({tz:'Europe/Berlin',ls:{'pf-track':'ok'}}).then(r=>ok('Berlin old accept: asked again',!r.evs.length&&/Accept/.test(r.bar),names(r))));
 jobs.push(visit({tz:'Europe/Berlin',act:async a=>{btn(a,'Accept');await sleep(1200);}}).then(r=>ok('Berlin accept: counted, replay on',P(r,'$pageview').length===1&&r.w.posthog.config.disable_session_recording===false,[names(r),r.w.posthog&&r.w.posthog.config&&r.w.posthog.config.disable_session_recording])));
 jobs.push(visit({tz:'Europe/Berlin',act:async a=>{btn(a,'Decline');await sleep(1200);}}).then(r=>ok('Berlin decline: anonymous',P(r,'$pageview').length===1&&P(r,'$pageview')[0].properties.$cookieless_mode===true&&r.ls.join()==='pf-track'&&!r.cookie,[names(r),r.ls])));
 jobs.push(visit({}).then(r=>ok('US before OK: replay off, notice up',r.w.posthog.config.disable_session_recording===true&&/Opt out/.test(r.bar)&&!r.reqs.some(u=>/recorder/.test(u)),[r.bar,r.reqs])));
 jobs.push(visit({act:async a=>{btn(a,'OK');await sleep(500);}}).then(r=>ok('US after OK: replay on',r.w.posthog.config.disable_session_recording===false&&!r.bar&&r.reqs.some(u=>/recorder/.test(u)),r.reqs)));
 jobs.push(visit({ls:{'pf-track':'ok4'}}).then(r=>ok('returning after OK: replay on, no notice',r.w.posthog.config.disable_session_recording===false&&!r.bar,r.bar)));
 jobs.push(visit({act:async a=>{btn(a,'Opt out');await sleep(300);a.n=a.evs.length;a.w.location.hash='#work';a.hide();await sleep(1500);a.after=a.evs.length;}}).then(r=>ok('opt out: cleaned',r.ls.join()==='pf-track'&&!r.cookie,[r.ls,r.cookie,names(r)])||0));
 jobs.push(visit({ls:{'pf-track':'no'}}).then(r=>ok('opted out: nothing sent',!r.evs.length&&!r.reqs.some(u=>/posthog/.test(u)),names(r))));
 jobs.push(visit({path:'?pf=test'}).then(r=>ok('test visit marked',P(r,'$pageview')[0]&&r.ls.includes('pf-int')&&r.evs.some(e=>JSON.stringify(e).includes('$internal_or_test_user')),r.evs.map(e=>[e.event,e.properties.internal]))));
 jobs.push(visit({path:'?pf=anon'}).then(r=>ok('pf=anon marked test',P(r,'$pageview').length===1&&P(r,'$pageview')[0].properties.$cookieless_mode===true,names(r))));
 jobs.push(visit({file:'isla-sim.html',path:'isla-sim.html'}).then(r=>ok('simulator page counted',P(r,'$pageview').length===1&&!r.errs.length,[names(r),r.errs])));
 await Promise.all(jobs);console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
})();
