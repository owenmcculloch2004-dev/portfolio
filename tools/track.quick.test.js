// Checks tools/track.js without any package or network: the page and PostHog are stand-ins. tools/track.test.js runs the real PostHog script.
// Run: node tools/track.quick.test.js
const fs=require('fs'),vm=require('vm'),path=require('path');
const code=fs.readFileSync(path.join(__dirname,'track.js'),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));};
function page(o={}){
  const store=new Map(Object.entries(o.ls||{})),caps=[],beacons=[],bars=[];let opts=null,recording=0,super_={},person={},io=null,eye=null,shift=0,scripts=0;
  const doc=new EventTarget(),win=new EventTarget();
  const el=t=>({tagName:t,style:{},kids:[],attrs:{},setAttribute(k,v){this.attrs[k]=v},appendChild(k){this.kids.push(k);if(k.attrs&&k.attrs['aria-label']==='Visit counting')bars.push(k);return k},remove(){const i=bars.indexOf(this);if(i>=0)bars.splice(i,1)},parentNode:{insertBefore(){scripts++}}});
  const sections=(o.sections||['litlab','privacy']).map(id=>({id})),leaf={},viewer={getAttribute:()=>'docs/cv.pdf',querySelectorAll:()=>[leaf]},video={currentSrc:'https://x/vid/tour.mp4',currentTime:0,duration:10,paused:false,muted:!!o.muted,hasAttribute:()=>!!o.muted,volume:1,on:{},addEventListener(k,f){this.on[k]=f}};
  Object.assign(doc,{hidden:false,referrer:o.referrer||'',title:'T',cookie:'',readyState:'complete',body:el('body'),documentElement:{scrollHeight:2000,classList:{add(){}}},createElement:el,getElementsByTagName:()=>[el('script')],
    getElementById:id=>o.sim&&/^(scene|wxSlider)$/.test(id)?{}:/^rad/.test(id)?{closest:()=>({id:'radiation'})}:null,activeElement:null,
    querySelectorAll:q=>q==='video'?[video]:q==='.viewer'?[viewer]:sections});
  const RealDate=Date;class D extends RealDate{static now(){return RealDate.now()+shift}}
  const DTF=function(){return{resolvedOptions:()=>({timeZone:o.tz===undefined?'America/Denver':o.tz})}};
  Object.assign(win,{document:doc,location:{search:o.search||'',hash:'',host:'me.github.io',hostname:'me.github.io',pathname:'/portfolio/',href:'https://me.github.io/portfolio/',reload(){}},innerHeight:500,pageYOffset:500,devicePixelRatio:2,
    performance:{getEntriesByType:k=>k==='navigation'?[{responseStart:80.4,domContentLoadedEventEnd:300,loadEventEnd:900,transferSize:2048,type:'reload'}]:[{transferSize:1024},{}]},navigator:{userAgent:o.ua||'UA',globalPrivacyControl:o.gpc,hardwareConcurrency:8,deviceMemory:16,maxTouchPoints:0,languages:['en-US','es'],connection:{effectiveType:'4g'},sendBeacon(u,b){beacons.push(b);return true}},
    screen:{width:1,height:1},crypto:require('crypto').webcrypto,localStorage:new Proxy({},{get:(_,k)=>({getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>{store.set(k,String(v))},removeItem:k=>{store.delete(k)}})[k],ownKeys:()=>[...store.keys()],getOwnPropertyDescriptor:()=>({enumerable:true,configurable:true})}),getSelection:()=>'me@example.com',sessionStorage:{},
    matchMedia:q=>({matches:/dark/.test(q)}),IntersectionObserver:function(f){io?eye=f:io=f;return{observe(){},unobserve(){}}},Intl:{DateTimeFormat:DTF},Date:D,URL,URLSearchParams,Blob,setTimeout,clearTimeout,Promise,Object,JSON,Math,Uint8Array,RegExp,isFinite,encodeURIComponent,decodeURIComponent,console,
    __PH:{key:'phc_x',host:'https://us.i.posthog.com',version:'v',home:''}});
  // keys of what is stored, as PostHog's own script would leave them
  const ctx=vm.createContext(win);vm.runInContext('var window=this;',ctx);vm.runInContext(code,ctx);
  const load=()=>{const q=win.posthog&&win.posthog._i&&win.posthog._i[0];if(!q||opts)return;opts=q[1];if(opts.persistence!=='memory')store.set('ph_phc_x_posthog',JSON.stringify({distinct_id:'d'}));
    win.posthog={__loaded:true,capture(n,p,x){const e=opts.before_send({event:n});if(e)caps.push({n,p:{...super_,...p},x})},register(p){Object.assign(super_,p)},register_for_session(p){Object.assign(super_,p)},setPersonProperties(p){Object.assign(person,p)},
      startSessionRecording(){recording++},stopSessionRecording(){recording=0},opt_out_capturing(){this.out=true},set_config(c){Object.assign(opts,c)}};
    opts.loaded(win.posthog);if(opts.capture_pageview)win.posthog.capture('$pageview',{});};
  load();
  const api={win,doc,caps,store,bars,video,leaf,super_,person,get opts(){return opts},get recording(){return recording},get scripts(){return scripts},names:()=>caps.map(c=>c.n),of:n=>caps.filter(c=>c.n===n),load,
    skip(ms){for(let i=ms;i>0;i-=6e4){shift+=Math.min(i,6e4);win.dispatchEvent(new Event('pointermove'))}},idle(ms){shift+=ms},auto(n){win.posthog.capture(n,{})},press(t){const b=bars[0].kids[1].kids.find(b=>b.textContent===t);b.onclick();load();},text:()=>bars[0]?bars[0].kids[0].innerHTML:'',
    hide(){doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'))},show(){doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'))},
    look(on){eye([{target:leaf,isIntersecting:on}])},scroll(y){win.pageYOffset=y;win.dispatchEvent(new Event('scroll'))},press_on(sel,el){const e=new Event('click');Object.defineProperty(e,'target',{value:{closest:q=>q===sel?el:null}});doc.dispatchEvent(e)},
    see(id,on){io([{target:{id},isIntersecting:on}])},go(h){win.location.hash=h;win.dispatchEvent(new Event('hashchange'))},
    click(href){const u=new URL(href,'https://me.github.io/portfolio/'),a={href:u.href,protocol:u.protocol,host:u.host,hostname:u.hostname,pathname:u.pathname,hasAttribute:()=>false};const e=new Event('click');Object.defineProperty(e,'target',{value:{closest:q=>/^a/.test(q)?a:null}});doc.dispatchEvent(e)}};
  return api;
}
(async()=>{
  let p=page();await sleep(5);
  ok('US: counted from the start with a notice and a way out',p.names().join()==='$pageview,page_speed'&&/Opt out|device/.test(p.text())&&p.opts.disable_session_recording===true,[p.names(),p.text()]);
  p.doc.dispatchEvent(new Event('copy'));ok('US before OK: copied text is not taken',!p.of('text_copied').length,p.names());
  ok('US: errors of the page and web vitals on',p.opts.capture_exceptions===true&&p.opts.capture_performance.web_vitals===true,p.opts);
  ok('device and visit number go with every event',p.super_.cpu_cores===8&&p.super_.memory_gb===16&&p.super_.connection==='4g'&&p.super_.dark_mode===true&&p.super_.languages==='en-US,es'&&p.super_.visit_number===1&&p.super_.days_since_first_visit===0,p.super_);
  p.press('OK');p.doc.dispatchEvent(new Event('copy'));ok('US after OK: replay and copied text on',p.recording===1&&p.of('text_copied')[0]?.p.text==='me@example.com'&&p.store.get('pf-track')==='ok4',[p.recording,p.names()]);
  p=page({ls:{'pf-track':'ok2'}});await sleep(5);ok('an OK from before does not cover copied text: notice again, no replay',p.opts.disable_session_recording===true&&!!p.text(),p.text());
  p=page({ls:{'pf-track':'ok4'}});await sleep(5);ok('OK remembered: replay on, no notice',p.opts.disable_session_recording===false&&!p.text(),p.opts);

  for(const tz of ['Europe/London','Europe/Berlin','Africa/Ceuta','UTC','']){p=page({tz});await sleep(5);ok('asked first, nothing loaded or stored: '+(tz||'unknown zone'),!p.opts&&!p.scripts&&!p.store.size&&/May I count/.test(p.text()),[p.text(),[...p.store.keys()]]);}
  p=page({tz:'Europe/London',ls:{'pf-track':'ok2'}});await sleep(5);ok('UK with an OK from before: asked again',!p.opts&&/May I count/.test(p.text()),p.text());
  p=page({tz:'Europe/London'});await sleep(5);p.press('Accept');ok('UK accept: everything on',p.names().join()==='$pageview'&&p.opts.disable_session_recording===false,p.opts);
  p=page({tz:'Europe/London'});await sleep(5);p.press('Decline');p.skip(9000);p.click('https://www.linkedin.com/in/x');p.go('#work');p.doc.dispatchEvent(new Event('copy'));p.hide();
  ok('UK decline: anonymous, none of the new data, nothing stored',p.opts.cookieless_mode==='always'&&p.opts.capture_exceptions===false&&!p.of('text_copied').length&&!p.of('tab_time').length&&!p.of('contact_clicked').length&&p.super_.cpu_cores===undefined&&[...p.store.keys()].join()==='pf-track',[p.names(),p.super_,[...p.store.keys()]]);
  p=page({gpc:true});await sleep(5);ok('privacy signal: anonymous',p.opts.cookieless_mode==='always'&&p.super_.visit_number===undefined&&!p.store.size,p.super_);

  p=page();p.skip(12000);p.go('#recorder');p.skip(5000);p.hide();
  let t=p.of('tab_time').map(c=>[c.p.tab,c.p.seconds]);ok('time on each tab',JSON.stringify(t)==='[["home",12],["recorder",5]]'&&p.of('tab_time')[1].x.transport==='sendBeacon',t);
  p.skip(6e4);p.show();p.skip(4000);p.hide();t=p.of('tab_time').map(c=>c.p.seconds);ok('time while hidden does not count',t.join()==='12,5,4',t);
  p=page();p.see('litlab',true);p.skip(20000);p.see('litlab',false);p.skip(9000);p.hide();t=p.of('section_time').map(c=>[c.p.section,c.p.seconds]);ok('seconds in a section',JSON.stringify(t)==='[["litlab",20]]',t);
  p=page();p.see('litlab',true);p.skip(8000);p.hide();p.skip(9e4);p.show();p.skip(5000);p.hide();t=p.of('section_time').map(c=>c.p.seconds);ok('a section stays open over a tab switch, without the time away',t.join()==='8,5',t);
  p=page();p.click('mailto:a@b.c');p.click('https://www.linkedin.com/in/x/');p.click('https://doi.org/10.1/x');p.click('docs/cv.pdf');t=p.caps.slice(1).map(c=>[c.n,c.p.how||c.p.file]);
  ok('contact, links out and files',JSON.stringify(t)==='[["contact_clicked","mailto"],["contact_clicked","linkedin.com"],["outbound_click","doi.org"],["file_opened","cv.pdf"]]'&&!JSON.stringify(p.caps).includes('a@b.c'),t);
  p=page();p.video.on.timeupdate();for(let i=1;i<=5;i++){p.video.currentTime=i;p.video.on.timeupdate();}p.video.paused=true;p.video.on.pause();t=p.of('video_watched')[0];ok('video: share watched and sound',t&&t.p.percent===50&&t.p.sound===true&&t.p.seconds===5,t);
  p=page();p.win.dispatchEvent(new Event('afterprint'));ok('printing',p.of('page_printed').length===1,p.names());

  p=page();const first=Object.fromEntries(p.store);let v=JSON.parse(first['pf-seen']);v.last-=36e5;v.first-=3*864e5;p=page({ls:{...first,'pf-seen':JSON.stringify(v)}});ok('coming back: second visit, three days later, same visitor',p.super_.visit_number===2&&p.super_.days_since_first_visit===3&&!p.opts.bootstrap,p.super_);
  p=page();await sleep(5);p.press('Opt out');const n=p.caps.length;p.skip(9000);p.go('#work');p.hide();await sleep(10);ok('opt out: silent, everything erased',p.caps.length===n&&[...p.store.keys()].join()==='pf-track'&&p.store.get('pf-track')==='no',[p.names(),[...p.store.keys()]]);
  p.auto('$autocapture');p.auto('$exception');ok('opt out: what PostHog catches by itself is dropped too',p.caps.length===n,p.names());
  p=page({gpc:true});p.win.pfPrivacy();await sleep(5);p.press('Stop counting');const g=p.caps.length;p.auto('$autocapture');ok('Stop counting ends the anonymous count too',p.caps.length===g,p.names());
  p=page({ls:{'pf-track':'ok4'},tz:'Europe/Berlin'});p.win.pfPrivacy();await sleep(5);p.press('Count anonymously');const f=p.caps.length;p.go('#work');p.hide();ok('from full to anonymous: nothing more is sent in full',p.caps.length===f,p.names());
  p=page({ls:{'pf-track':'cl'}});ok('a Decline from Europe holds in the US',p.opts.cookieless_mode==='always'&&!p.text(),p.opts);
  p=page();p.idle(9*36e5);p.hide();ok('a page left open for nine hours counts five minutes',p.of('tab_time')[0].p.seconds===300&&p.of('visit_progress')[0].p.seconds_visible===300,p.caps);
  p=page();p.idle(36e5);p.skip(1000);p.skip(60000);p.hide();ok('back at an idle page: goes on from there',p.of('tab_time')[0].p.seconds>=360&&p.of('tab_time')[0].p.seconds<=362,p.of('tab_time'));
  p=page();p.skip(60000);p.hide();p.idle(31*6e4);p.show();ok('a tab opened again after half an hour is the second visit',p.super_.visit_number===2,p.super_);
  p=page();p.skip(40*6e4);p.hide();const later=Object.fromEntries(p.store);ok('reading for 40 minutes is one visit',JSON.parse(later['pf-seen']).n<=2,later);
  p=page();p.click('mailto:?subject=x');p.click('https://www.linkedin.com/sharing/share-offsite/?url=x');ok('sharing is not contacting',!p.of('contact_clicked').length&&p.of('outbound_click').length===1,p.names());
  p=page();p.go('#rad-ref-4');p.skip(5000);p.hide();ok('a footnote belongs to its tab',p.of('tab_time').at(-1).p.tab==='radiation',p.of('tab_time'));
  // ---- the second round of January 1
  p=page();p.win.pageYOffset=0;p.win.dispatchEvent(new Event('scroll'));ok('no depth before anybody scrolls',!p.of('scroll_depth').length,p.names());
  p.scroll(600);p.scroll(700);p.scroll(1500);p.go('#work');p.scroll(600);p.go('');p.scroll(1500);t=p.of('scroll_depth').map(c=>[c.p.tab,c.p.percent]);ok('each quarter of a tab once',JSON.stringify(t)==='[["home",50],["home",100],["work",50]]',t);
  p=page();p.video.on.timeupdate();for(let i=1;i<=10;i++){p.video.currentTime=i;p.video.on.timeupdate();}t=p.caps.slice(1).map(c=>[c.n,c.p.percent||0]);ok('a video: started, quarters, finished',JSON.stringify(t)==='[["video_started",0],["video_progress",25],["video_progress",50],["video_progress",75],["video_finished",100]]',t);
  p=page();p.press_on('button.share:not(.pchoices),[data-share]',{getAttribute:()=>'cv',closest:()=>null});p.press_on('.smenu [role=menuitem]',{textContent:'Copy link'});t=p.caps.slice(1).map(c=>[c.n,c.p.what||c.p.how]);ok('sharing: which button, which way',JSON.stringify(t)==='[["share_opened","cv"],["share_used","copy link"]]',t);
  p=page({ua:'Mozilla/5.0 (iPhone) Mobile/15E148 [LinkedInApp]/9.31'});await sleep(20);t=p.of('page_speed')[0];ok('speed of the page, and the app it is open in',t&&t.p.first_byte_ms===80&&t.p.loaded_ms===900&&t.p.kilobytes===3&&t.p.arrived_by==='reload'&&p.super_.opened_in_app==='LinkedIn',[t,p.super_]);
  p=page();p.look(true);await sleep(2100);t=p.of('document_page_read')[0];ok('a page of a document after two seconds',t&&t.p.file==='cv.pdf'&&t.p.page===1,p.names());
  p=page();for(let i=0;i<20;i++){p.idle(2000);p.win.dispatchEvent(new Event('pointermove'));}p.go('#work');p.see('litlab',true);p.click('docs/cv.pdf');p.hide();t=p.of('visit_progress')[0].p;
  ok('what a visit came to',p.of('visit_engaged').length===1&&t.active_seconds===40&&t.tabs_seen===2&&t.files_opened===1&&t.clicks===1&&t.times_left===1,t);
  p=page({sim:true});for(const id of ['btnPause','btnPause','wxSlider'])p.press_on('button[id],input[id],select[id]',{id});t=p.of('simulator_used').map(c=>c.p.control);ok('the simulator: each control once',t.join()==='btnPause,wxSlider',t);
  p=page({muted:true});p.video.on.timeupdate();for(let i=1;i<=10;i++){p.idle(1e5);p.video.currentTime=i;p.video.on.timeupdate();}p.hide();ok('a silent clip that plays by itself keeps nobody there',!p.of('visit_engaged').length&&p.of('visit_progress')[0].p.active_seconds===0&&p.of('visit_progress')[0].p.seconds_visible===300&&p.of('video_started')[0].p.by_itself===true,p.caps);
  p=page();p.press_on('button[id],input[id],select[id]',{id:'x'});ok('no simulator, no controls',!p.of('simulator_used').length,p.names());
  p=page({tz:'Europe/London'});await sleep(5);p.press('Decline');p.scroll(1500);p.video.on.timeupdate();for(let i=1;i<=10;i++){p.video.currentTime=i;p.video.on.timeupdate();}p.press_on('button.share:not(.pchoices),[data-share]',{getAttribute:()=>'cv',closest:()=>null});for(let i=0;i<20;i++){p.idle(2000);p.win.dispatchEvent(new Event('pointermove'));}await sleep(20);p.hide();
  t=p.names().filter(n=>!/^(\$pageview|visit_progress|video_watched)$/.test(n));ok('UK decline: none of the second round',!t.length&&p.of('visit_progress')[0].p.active_seconds===undefined&&[...p.store.keys()].join()==='pf-track',[t,p.of('visit_progress')]);
  p=page();await sleep(5);p.press('Opt out');const z=p.caps.length;p.scroll(1500);p.look(true);p.press_on('button.share:not(.pchoices),[data-share]',{getAttribute:()=>'cv',closest:()=>null});await sleep(2100);p.hide();ok('opt out: none of it either',p.caps.length===z,p.names().slice(z));

  p=page({search:'?pf=owner'});ok('own visits marked',p.super_.internal==='owner'&&p.person.$internal_or_test_user===true,[p.super_,p.person]);
  console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
})();
