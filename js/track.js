// Visit counting for the public copy of the portfolio. tools/build.py writes this into the head of every page.
// Three modes, picked in the browser (the site is static, so the time zone stands in for location):
//  1. Opt-in regions (EU, EEA, United Kingdom, Switzerland and nearby, or a hidden time zone): nothing loads, is stored or is sent until a choice.
//     Accept turns on full counting and replays. Decline (or a privacy signal) counts the visit only anonymously
//     with PostHog's cookieless mode. "Stop counting" turns everything off.
//  2. Everywhere else (US and the rest): visits are counted from the start with a short notice and an
//     Opt out button. Replays and copied text start only after OK, because US wiretap suits target recording without consent.
//  3. Browsers sending Global Privacy Control or Do Not Track: counted anonymously with cookieless mode
//     (no cookies or storage, a server-side hash that changes daily). Needs "Cookieless tracking" on in PostHog.
// The UK lets plain counting go without a yes since 2026, but not following one visitor from visit to visit (ICO guidance, April 2026).
// A stored "no" turns everything off.
// Marking your own visits: open the site once with ?pf=owner (or ?pf=test) in that browser. PostHog's
// "Internal / Test users" filter then leaves them out. ?pf=anon forces the anonymous mode for one page load.
(function(){
  var cfg=window.__PH||{};
  if(!cfg.key) return;
  document.documentElement.classList.add('has-pf');
  var LS='pf-track';
  var nav=navigator||{};
  var gpc=nav.globalPrivacyControl===true||nav.doNotTrack==='1'||window.doNotTrack==='1'||nav.msDoNotTrack==='1';
  var tz=''; try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){}
  // Opt-in regions: every Europe/* zone, plus European islands and outermost regions. An unknown zone, or UTC, which browsers that hide it say, counts as opt-in.
  var OPTIN_EXTRA=/^(UTC|GMT|GB|Etc\/.*|Africa\/Ceuta|Atlantic\/(Canary|Madeira|Azores|Reykjavik|Faroe)|Arctic\/Longyearbyen|Asia\/(Nicosia|Famagusta)|Indian\/(Reunion|Mayotte)|America\/(Guadeloupe|Martinique|Cayenne|St_Barthelemy|Marigot))$/;
  var optin=!tz||/^Europe\//.test(tz)||OPTIN_EXTRA.test(tz);
  window.__PF_MODE=optin?'optin':(gpc?'signal':'optout');
  function get(){try{return localStorage.getItem(LS);}catch(e){return null;}}
  function set(v){try{localStorage.setItem(LS,v);}catch(e){}}
  var ref=null,pf=null,via=null;
  try{var q=new URLSearchParams(location.search);ref=q.get('ref');pf=q.get('pf');via=q.get('via');}catch(e){}
  if(!/^(owner|test|anon|early)$/.test(pf||''))pf=null;
  if(via)via=via.replace(/[^A-Za-z0-9._\/-]/g,'').slice(0,120)||null;
  if(ref) ref=ref.toLowerCase().replace(/[^a-z0-9._-]/g,'').slice(0,64)||null;
  var loaded=false, bar=null, anon=false, replay=false, off=false;
  // PostHog forgets an opt out once its storage is cleared, so this has the last word: nothing after a no, nothing in full after a Decline.
  function live(){var g=get();return !off&&g!=='no'&&(anon||g!=='cl');}
  function on(){return window.posthog&&posthog.__loaded&&live();}
  // leaving: use a beacon, because the browser cancels an ordinary request when the page goes away.
  function send(name,props,leaving){if(on())try{posthog.capture(name,props,{send_instantly:true,transport:leaving||document.hidden?'sendBeacon':undefined});}catch(e){}}
  function more(name,props,leaving){if(!anon)send(name,props,leaving);} // not for visits that are counted anonymously
  // Time-ordered UUID, the format PostHog uses for visitor and session ids.
  function uuid7(){var b=new Uint8Array(16),t=Date.now(),i;crypto.getRandomValues(b);for(i=5;i>=0;i--){b[i]=t%256;t=Math.floor(t/256);}
    b[6]=b[6]&15|112;b[8]=b[8]&63|128;var h='';for(i=0;i<16;i++){h+=(b[i]+256).toString(16).slice(1);if(i===3||i===5||i===7||i===9)h+='-';}return h;}
  // Phones rarely tell a page that it is closing. Hiding is the last moment that is reliable, so report there.
  function watchVisit(){
    var seen=document.hidden?0:Date.now(), total=0, sent=0, hiddenAt=0, top=0, told={};
    // What this visit came to. It goes along with visit_progress, so that one event tells how much somebody took in.
    var did=fresh();function fresh(){return {active:0,tabs:{},read:{},files:0,videos:{},clicks:0,away:0,engaged:false};}
    // The tab, also when the address names a place inside it, such as a footnote.
    function tab(){var h=location.hash.slice(1),x=h&&document.getElementById(h),v=x&&x.closest&&x.closest('.view');return v?v.id:h||'home';}
    // Somebody who has not moved, scrolled, pressed or watched anything for five minutes is taken to be gone until they do.
    var IDLE=3e5, used=Date.now(), pulse=used;
    function now(){return Math.min(Date.now(),used+IDLE);}
    function active(){var t=Date.now(),gap=t-used-IDLE;used=t;
      // Active: the seconds around each move, press or scroll, ten at most for one. Thirty of them make a visit that counts.
      if(seen&&t-pulse>=500){did.active+=Math.min(1e4,t-pulse)/1000;pulse=t;if(did.active>=30&&!did.engaged){did.engaged=true;more('visit_engaged',{tab:here,tabs_seen:count(did.tabs)});}}
      if(gap>0&&seen){seen+=gap;since+=gap;Object.keys(reads).forEach(function(id){if(reads[id].t)reads[id].t+=gap;});}}
    ['pointermove','pointerdown','touchstart','keydown','scroll'].forEach(function(k){window.addEventListener(k,active,{passive:true,capture:true});});
    function count(o){return Object.keys(o).length;}
    var here=tab(), since=seen, reads={};did.tabs[here]=1;
    // Seconds on the tab that is being left, and in each section (3 seconds or more since the last report).
    function tabTime(leaving){var s=since?Math.round((now()-since)/1000):0;since=document.hidden?0:now();if(s>=1)more('tab_time',{tab:here,seconds:s},leaving);}
    function readTime(leaving){Object.keys(reads).forEach(function(id){var x=reads[id];if(x.t){x.s+=Math.max(0,now()-x.t)/1000;x.t=document.hidden?0:now();}
      if(x.s>=3){more('section_time',{section:id,seconds:Math.round(x.s)},leaving);x.s=0;}});}
    function depth(){var d=document.documentElement,h=d.scrollHeight;if(h)top=Math.max(top,Math.min(100,Math.round(100*(window.pageYOffset+window.innerHeight)/h)));}
    // The furthest quarter of each tab, each once, and only after somebody has scrolled there.
    window.addEventListener('scroll',function(){depth();var q=top>=98?100:Math.floor(top/25)*25;if(q>(told[here]||0)&&window.pageYOffset>0){told[here]=q;more('scroll_depth',{tab:here,percent:q});}},{passive:true});
    window.addEventListener('hashchange',function(){active();tabTime();here=tab();top=0;did.tabs[here]=1;send('$pageview');});
    function hide(){if(!seen)return;total+=Math.max(0,now()-seen);seen=0;did.away++;if(!anon&&live())seenBefore();hiddenAt=Date.now();depth();videos(true);tabTime(true);readTime(true);since=0;
      if(total-sent>=1000){sent=total;var p={seconds_visible:Math.round(total/1000),max_scroll_percent:top,tab:tab()};
        if(!anon){p.active_seconds=Math.round(did.active);p.tabs_seen=count(did.tabs);p.sections_read=count(did.read);p.files_opened=did.files;p.videos_watched=count(did.videos);p.clicks=did.clicks;p.times_left=did.away;}
        send('visit_progress',p,true);}}
    function back(){if(seen)return;seen=since=used=pulse=Date.now();Object.keys(reads).forEach(function(id){if(reads[id].on)reads[id].t=seen;});
      // A phone keeps the tab open for days. Coming back to it loads nothing, so count it here after 30 minutes.
      if(hiddenAt&&Date.now()-hiddenAt>18e5){total=sent=0;top=0;told={};did=fresh();did.tabs[here]=1;if(!anon)try{posthog.register(seenBefore());}catch(e){}send('$pageview',{returned_to_open_tab:true});}}
    document.addEventListener('visibilitychange',function(){document.hidden?hide():back();});
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',function(e){if(e.persisted)back();});
    // Files, opened sections, sections read for two seconds and videos watched.
    document.addEventListener('click',function(e){did.clicks++;var t=e.target.closest?e.target:null,b;
      // Sharing: which button, and which way in the small menu. Our own words on both, never an address.
      if(t&&(b=t.closest('.smenu [role=menuitem]')))more('share_used',{how:b.textContent.toLowerCase().slice(0,30),tab:here},true);
      else if(t&&(b=t.closest('button.share:not(.pchoices),[data-share]')))more('share_opened',{what:b.getAttribute('data-share')||(b.closest('details')||{}).id||here,tab:here});
      tried(t);
      var a=t&&t.closest('a[href]');if(!a)return;
      if(/^(mailto:[^?]+@|tel:)/.test(a.href))more('contact_clicked',{how:a.protocol.slice(0,-1)},true);
      else if(/^https?:/.test(a.protocol)&&a.host!==location.host)more(/(^|\.)linkedin\.com\/in\//.test(a.hostname+a.pathname)?'contact_clicked':'outbound_click',{how:a.hostname.replace(/^www\./,''),to:a.hostname+a.pathname},true);
      if(/\.pdf([?#]|$)/i.test(a.href)&&++did.files)send('file_opened',{file:a.href.split(/[?#]/)[0].split('/').pop(),download:a.hasAttribute('download')});},true);
    document.addEventListener('toggle',function(e){var d=e.target;if(d.tagName==='DETAILS'&&d.open&&d.id)send('section_opened',{section:d.id});},true);
    // Only with a yes, like replays, and only text of the page, never out of a field.
    document.addEventListener('copy',function(){var f=document.activeElement,t=replay&&!(f&&/^(INPUT|TEXTAREA)$/.test(f.tagName))?String(window.getSelection()||'').trim():'';if(t)more('text_copied',{text:t.slice(0,200),tab:tab()});});
    window.addEventListener('afterprint',function(){more('page_printed',{tab:tab()});});
    // The dosing simulator: each of its controls once. Sliders moved by touch or key send no click.
    var sim=null;function tried(t){var b=sim&&t&&t.closest&&t.closest('button[id],input[id],select[id]');if(b&&!sim[b.id]){sim[b.id]=1;more('simulator_used',{control:b.id,controls_used:count(sim)});}}
    document.addEventListener('input',function(e){tried(e.target);},true);
    var clips=[];
    function videos(flush){clips.forEach(function(c){if((flush||c.v.paused)&&c.s-c.d>=3){c.d=c.s;did.videos[c.n]=1;send('video_watched',{video:c.n,seconds:Math.round(c.s),percent:!anon&&c.v.duration>0&&isFinite(c.v.duration)?Math.min(100,Math.round(100*c.s/c.v.duration)):undefined,sound:anon?undefined:!!c.a},flush);}});}
    // The start of a video (two seconds of it), then each quarter of it that was really watched.
    function quarter(c){var l=c.v.duration,q=l>0&&isFinite(l)?Math.min(100,Math.floor((100*c.s/l+1)/25)*25):0;
      if(!c.q&&c.s>=2){c.q=1;more('video_started',{video:c.n,sound:!!c.a,by_itself:c.auto&&c.v.muted,tab:here});}
      if(c.q&&q>c.q){c.q=q;more(q===100?'video_finished':'video_progress',{video:c.n,percent:q,sound:!!c.a,by_itself:c.auto&&c.v.muted});}}
    // How fast this page came, and how: opened, reloaded, or back from another page.
    function speed(){var n,p=window.performance;try{n=p.getEntriesByType('navigation')[0];}catch(e){}if(!n||!(n.loadEventEnd>0))return;
      var kb=0;p.getEntriesByType('resource').forEach(function(x){kb+=x.transferSize||0;});
      more('page_speed',{first_byte_ms:Math.round(n.responseStart),ready_ms:Math.round(n.domContentLoadedEventEnd),loaded_ms:Math.round(n.loadEventEnd),kilobytes:Math.round((kb+(n.transferSize||0))/1024),arrived_by:n.type});}
    if(document.readyState==='complete')setTimeout(speed,0);else window.addEventListener('load',function(){setTimeout(speed,1500);});
    function ready(){here=tab();if(document.getElementById('scene')&&document.getElementById('wxSlider'))sim={};
      document.querySelectorAll('video').forEach(function(v){var c={v:v,s:0,d:0,t:null,auto:v.hasAttribute('data-auto'),n:(v.currentSrc||v.src||(v.querySelector('source')||{}).src||'').split('/').pop()};clips.push(c);
        v.addEventListener('timeupdate',function(){var x=v.currentTime;if(c.t!==null&&x>c.t&&x-c.t<2){c.s+=x-c.t;if(!c.auto||!v.muted)active();if(!c.n)c.n=(v.currentSrc||'').split('/').pop();quarter(c);if(!v.muted&&v.volume>0)c.a=true;}c.t=x;if(!c.n)c.n=(v.currentSrc||'').split('/').pop();});
        v.addEventListener('pause',function(){videos(false);});
        function full(){if(document.fullscreenElement===v||v.webkitDisplayingFullscreen)more('video_fullscreen',{video:c.n});}
        v.addEventListener('fullscreenchange',full);v.addEventListener('webkitbeginfullscreen',full);});
      if(!('IntersectionObserver' in window))return;
      var timers={},done={};
      var io=new IntersectionObserver(function(es){es.forEach(function(e){var id=e.target.id,x=reads[id]=reads[id]||{s:0,t:0};
        if(e.isIntersecting&&!x.on){x.on=true;x.t=document.hidden?0:now();}else if(!e.isIntersecting&&x.on){if(x.t)x.s+=Math.max(0,now()-x.t)/1000;x.on=false;x.t=0;}
        if(done[id])return;
        if(e.isIntersecting&&!timers[id])timers[id]=setTimeout(function(){timers[id]=0;if(document.hidden||done[id])return;done[id]=1;did.read[id]=1;send('section_read',{section:id});},2000);
        else if(!e.isIntersecting&&timers[id]){clearTimeout(timers[id]);timers[id]=0;}});},{rootMargin:'-35% 0px -35% 0px'});
      document.querySelectorAll('section[id],article[id],details[id]').forEach(function(x){if(x.id!=='privacy')io.observe(x);});
      // Pages of the documents that are shown here, each after two seconds in view.
      document.querySelectorAll('.viewer').forEach(function(w){var all=w.querySelectorAll('.vpages img'),file=(w.getAttribute('data-pdf')||'').split('/').pop();
        var eye=new IntersectionObserver(function(es){es.forEach(function(e){var x=e.target,k=file+x.__page;clearTimeout(timers[k]);
          if(e.isIntersecting&&!done[k])timers[k]=setTimeout(function(){if(document.hidden||done[k])return;done[k]=1;more('document_page_read',{file:file,page:x.__page,pages_shown:all.length});},2000);});},{rootMargin:'-35% 0px -35% 0px'});
        [].forEach.call(all,function(x,i){x.__page=i+1;eye.observe(x);});});
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready);else ready();
  }
  function wipe(){
    try{Object.keys(localStorage).forEach(function(k){if(/^ph_|^__ph|posthog|^pf-(ref|seen)$/i.test(k))localStorage.removeItem(k);});}catch(e){}
    try{Object.keys(sessionStorage).forEach(function(k){if(/^ph_|^__ph|posthog/i.test(k))sessionStorage.removeItem(k);});}catch(e){}
    try{document.cookie.split(';').forEach(function(c){var n=c.split('=')[0].trim();if(/^ph_|posthog/i.test(n)){
      var h=location.hostname.split('.');for(var i=0;i<h.length-1;i++){var d=h.slice(i).join('.');
        document.cookie=n+'=; Max-Age=0; path=/; domain=.'+d;document.cookie=n+'=; Max-Age=0; path=/; domain='+d;}
      document.cookie=n+'=; Max-Age=0; path=/';}});}catch(e){}
  }
  // The id PostHog already gave this browser, if it has been here before.
  function visitor(){
    var k='ph_'+cfg.key+'_posthog',v=null;
    try{v=(JSON.parse(localStorage.getItem(k))||{}).distinct_id;}catch(e){}
    if(!v)try{document.cookie.split(';').forEach(function(c){c=c.trim();if(c.indexOf(k+'=')===0)v=(JSON.parse(decodeURIComponent(c.slice(k.length+1)))||{}).distinct_id;});}catch(e){}
    return v||null;
  }
  // Which visit of this browser it is, and how many days after its first one. A new visit begins after 30 minutes.
  function seenBefore(){
    var k='pf-seen',v=null,t=Date.now();try{v=JSON.parse(localStorage.getItem(k));}catch(e){}
    if(!v||!(v.first>0)||!(v.n>0))v={first:t,n:0,last:0};
    if(t-v.last>18e5)v.n++;v.last=t;try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}
    return {visit_number:v.n,days_since_first_visit:Math.floor((t-v.first)/864e5)};
  }
  function device(){var c=nav.connection||{},m=function(q){try{return window.matchMedia(q).matches;}catch(e){return undefined;}};
    var app=/\b(Instagram|FBAN|FBAV|Snapchat|TikTok|LinkedInApp|Twitter|Discord|GSA|Slack|Reddit)(?![a-zA-Z])/.exec(nav.userAgent||'');
    return {opened_in_app:app?{FBAN:'Facebook',FBAV:'Facebook',LinkedInApp:'LinkedIn',GSA:'Google'}[app[1]]||app[1]:undefined,portrait:m('(orientation: portrait)'),cpu_cores:nav.hardwareConcurrency,memory_gb:nav.deviceMemory,connection:c.effectiveType,saves_data:c.saveData||undefined,touch:nav.maxTouchPoints>0,pixel_ratio:window.devicePixelRatio,dark_mode:m('(prefers-color-scheme: dark)'),reduced_motion:m('(prefers-reduced-motion: reduce)'),languages:(nav.languages||[]).join(',').slice(0,80)};}
  function load(cookieless){
    if(loaded) return; loaded=true; anon=cookieless;
    var id=uuid7(), sid=uuid7(), early=false, known=visitor();
    if(!cookieless){ if(ref){try{localStorage.setItem('pf-ref',ref);}catch(e){}} else {try{ref=localStorage.getItem('pf-ref');}catch(e){}} }
    // PostHog loader (standard snippet)
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset identify setPersonProperties group alias set_config startSessionRecording stopSessionRecording getFeatureFlag isFeatureEnabled onFeatureFlags".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    // Someone who leaves before PostHog has loaded still counts: send the page view by itself on the way out.
    function leave(){
      if(early||cookieless||!live()||(window.posthog&&posthog.__loaded)||!navigator.sendBeacon)return; early=true;
      var who=mark(),p={distinct_id:known||id,$session_id:sid,$window_id:sid,$host:location.host,$pathname:location.pathname,$current_url:location.href,
        $referrer:document.referrer||'$direct',$referring_domain:document.referrer?new URL(document.referrer).host:'$direct',$raw_user_agent:nav.userAgent,
        $screen_width:screen.width,$screen_height:screen.height,$timezone:tz,$lib:'web',title:document.title,consent_mode:window.__PF_MODE,left_before_load:true};
      if(ref)p.ref=ref;if(via)p.via=via;if(who){p.internal=who;p.$set={$internal_or_test_user:true};}
      navigator.sendBeacon((cfg.host||'https://us.i.posthog.com')+'/i/v0/e/',new Blob([JSON.stringify({api_key:cfg.key,event:'$pageview',distinct_id:p.distinct_id,properties:p,timestamp:new Date().toISOString()})],{type:'text/plain'}));
    }
    document.addEventListener('visibilitychange',function(){if(document.hidden)leave();});
    window.addEventListener('pagehide',leave);
    if(pf==='early')return;
    var opts={
      api_host:cfg.host||'https://us.i.posthog.com',
      capture_pageview:true,
      capture_pageleave:true,             // carries max scroll depth for each page view
      autocapture:true,
      capture_exceptions:!cookieless,     // errors of the page, for PostHog's error tracking
      rageclick:true,
      capture_dead_clicks:!cookieless,
      enable_heatmaps:!cookieless,
      capture_performance:{web_vitals:true},
      request_queue_config:{flush_interval_ms:250}, // a phone can drop the page before the usual 3 seconds
      disable_session_recording:!replay,
      session_recording:{maskAllInputs:true},
      before_send:function(e){if(!live())return null;if(early&&e&&e.event==='$pageview'){early=false;return null;}return e;},
      disable_surveys:true,
      loaded:function(ph){
        if(!live())return;
        if(ref){ph.register({ref:ref});}
        var who=mark(),p={site_version:cfg.version||'',consent_mode:cookieless?'anonymous':window.__PF_MODE};
        if(who)p.internal=who;
        if(!cookieless){var d=Object.assign(seenBefore(),device());for(var k in d)if(d[k]!==undefined)p[k]=d[k];}
        ph.register(p);if(via)ph.register_for_session({via:via});
        if(!cookieless){if(who)ph.setPersonProperties({$internal_or_test_user:true});if(ref)ph.setPersonProperties({ref:ref},{first_ref:ref});}
        // The site is one page with tabs (#work, #recorder and so on), so each tab counts as its own page view.
        watchVisit();
      }
    };
    if(cookieless){opts.cookieless_mode='always';opts.person_profiles='never';opts.persistence='memory';}
    else{opts.persistence='localStorage+cookie';opts.person_profiles='always';opts.cookie_expiration=395;
      // Only for a first visit: a bootstrap id replaces the saved one and would make every return look like a new person.
      if(!known)opts.bootstrap={distinctID:id,sessionID:sid};}
    posthog.init(cfg.key,opts);
  }
  function mark(){var k='pf-int',v=null;if(pf==='owner'||pf==='test'){if(!anon)try{localStorage.setItem(k,pf);}catch(e){}return pf;}
    if(pf)return 'test';if(anon)return null;try{v=localStorage.getItem(k);}catch(e){}return v;}
  function agree(){set('ok4');replay=true;if(!loaded){load(false);return;}if(window.posthog&&posthog.startSessionRecording)try{posthog.startSessionRecording();}catch(e){}}
  function stop(){
    off=true;set('no');
    if(window.posthog){try{posthog.stopSessionRecording();}catch(e){}try{posthog.opt_out_capturing();}catch(e){}try{posthog.set_config({persistence:'memory',disable_persistence:true});}catch(e){}}
    // PostHog can write its storage once more as it shuts down, so clear again after that and when the page goes away.
    wipe(); setTimeout(wipe,300); setTimeout(wipe,1500); window.addEventListener('pagehide',wipe);
  }
  function show(text,buttons){
    if(bar){bar.remove();bar=null;}
    bar=document.createElement('div');
    bar.setAttribute('role','region');bar.setAttribute('aria-label','Visit counting');
    bar.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9999;max-width:560px;margin:0 auto;background:#fff;color:#15291f;border:1px solid #c9cfc8;font:15px/1.45 system-ui,sans-serif;padding:14px 16px;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.18)';
    var p=document.createElement('p');p.style.cssText='margin:0 0 10px';
    p.innerHTML=text+' <a href="'+(cfg.home||'')+'#privacy" style="color:#1f6b4a">Privacy</a>';
    var row=document.createElement('div');row.style.cssText='display:flex;gap:10px';
    buttons.forEach(function(b){var x=document.createElement('button');x.type='button';x.textContent=b[0];
      x.style.cssText='flex:1 1 0;border:1px solid #15291f;border-radius:6px;padding:9px 12px;font:600 15px system-ui,sans-serif;cursor:pointer;background:#15291f;color:#fff';
      x.onclick=function(){b[1]();if(bar){bar.remove();bar=null;}};row.appendChild(x);});
    bar.appendChild(p);bar.appendChild(row);
    (document.body?Promise.resolve():new Promise(function(r){document.addEventListener('DOMContentLoaded',r);})).then(function(){if(bar)document.body.appendChild(bar);});
  }
  function decline(){ replay=false; wipe(); set('cl'); load(true); }
  function askOptin(){
    show('May I count your visit with PostHog analytics? Accept sets a cookie and records the pages you open, what you click, read and copy, your type of device and a replay of how you move through the site, never what you type. If you decline, your visit is counted only anonymously, with no cookies. Nothing is sold or used for ads.',
      [['Accept',function(){agree();}],['Decline',function(){decline();}]]);
  }
  function noticeOptout(){
    show('This site counts visits with PostHog analytics, using a cookie, to see how it is read and on what device. OK also lets me see what you copy and replay how you move through it, never what you type. Nothing is sold or used for ads.',
      [['OK',function(){agree();}],['Opt out',function(){stop();}]]);
  }
  function noticeSignal(){
    show('Your browser sends a privacy signal, so this site counts your visit only anonymously, with no cookies.',
      [['OK',function(){}],['Stop counting',function(){stop();}]]);
  }
  // Reopened by the "Privacy choices" button on the page.
  window.pfPrivacy=function(){
    var c=get();
    if(window.__PF_MODE==='optin'){
      if(c==='no'){ show('You chose Stop counting, so nothing is counted.',[['Count anonymously',function(){set('cl');location.reload();}],['Keep it off',function(){}]]); return; }
      if(gpc){ noticeSignal(); return; }
      if(c==='cl'){ show('Your visit is counted only anonymously, with no cookies.',[['Accept full counting',function(){set('ok4');location.reload();}],['Stop counting',function(){stop();}]]); return; }
      show('Your visit is counted with a cookie because you chose Accept.',[['Count anonymously',function(){decline();location.reload();}],['Stop counting',function(){stop();}]]); return;
    }
    if(c==='no'){ show('You opted out, so nothing is counted.',[['Count my visits',function(){try{localStorage.removeItem(LS);}catch(e){}location.reload();}],['Keep opted out',function(){}]]); return; }
    if(window.__PF_MODE==='signal') noticeSignal();
    else if(c==='cl') show('Your visit is counted only anonymously, with no cookies.',[['Accept full counting',function(){set('ok4');location.reload();}],['Stop counting',function(){stop();}]]);
    else noticeOptout();
  };
  var c=get(); replay=c==='ok4';
  if(c==='no'){ wipe(); return; }
  if(pf==='anon'){ load(true); return; }
  if(window.__PF_MODE==='optin'){
    if(gpc||c==='cl'){ wipe(); load(true); return; }
    if(replay){ load(false); return; }
    askOptin();   // also asked again of anyone who accepted (ok, ok2, ok3) before all of this was part of it
    return;
  }
  if(window.__PF_MODE==='signal'||c==='cl'){ load(true); return; }   // a Decline given in Europe holds elsewhere too
  load(false);
  if(!replay) noticeOptout();
})();
