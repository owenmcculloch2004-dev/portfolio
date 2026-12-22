// Visit counting for the public copy of the portfolio, added at build time.
// Three modes, picked in the browser (the site is static, so the time zone stands in for location):
//  1. Opt-in regions (EU, EEA, Switzerland and nearby): nothing loads, is stored or is sent until a choice.
//     Accept turns on full counting. Decline (or a privacy signal) counts the visit only anonymously with
//     PostHog's cookieless mode. "Stop counting" turns everything off.
//  2. Everywhere else (US, UK and the rest): visits are counted from the start with a short notice and an
//     Opt out button. The UK allows this for statistics since February 2026, and US state privacy laws
//     cover only businesses far larger than a personal portfolio.
//  3. Browsers sending Global Privacy Control or Do Not Track outside opt-in regions: counted anonymously with
//     PostHog's cookieless mode (no cookies or storage, a server-side hash that changes daily). In opt-in
//     regions they get the same anonymous counting as a Decline.
// Session recording stays off everywhere. A stored "no" turns everything off.
(function(){
  var cfg=window.__PH||{};
  if(!cfg.key) return;
  document.documentElement.classList.add('has-pf');
  var LS='pf-track';
  var nav=navigator||{};
  var gpc=nav.globalPrivacyControl===true||nav.doNotTrack==='1'||window.doNotTrack==='1'||nav.msDoNotTrack==='1';
  var tz=''; try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){}
  // Opt-in regions: every Europe/* zone except Great Britain, plus EU islands and outermost regions. Unknown zone counts as opt-in.
  var OPTIN_EXTRA=/^(Atlantic\/(Canary|Madeira|Azores|Reykjavik|Faroe)|Arctic\/Longyearbyen|Asia\/(Nicosia|Famagusta)|Indian\/(Reunion|Mayotte)|America\/(Guadeloupe|Martinique|Cayenne|St_Barthelemy|Marigot))$/;
  var optin=!tz||(/^Europe\//.test(tz)&&tz!=='Europe/London')||OPTIN_EXTRA.test(tz);
  window.__PF_MODE=optin?'optin':(gpc?'signal':'optout');
  function get(){try{return localStorage.getItem(LS);}catch(e){return null;}}
  function set(v){try{localStorage.setItem(LS,v);}catch(e){}}
  var ref=null; try{ref=new URLSearchParams(location.search).get('ref');}catch(e){}
  if(ref) ref=ref.toLowerCase().replace(/[^a-z0-9._-]/g,'').slice(0,64)||null;
  var loaded=false, bar=null;
  function wipe(){
    try{Object.keys(localStorage).forEach(function(k){if(/^ph_|^__ph|posthog|^pf-ref$/i.test(k))localStorage.removeItem(k);});}catch(e){}
    try{Object.keys(sessionStorage).forEach(function(k){if(/^ph_|^__ph|posthog/i.test(k))sessionStorage.removeItem(k);});}catch(e){}
    try{document.cookie.split(';').forEach(function(c){var n=c.split('=')[0].trim();if(/^ph_|posthog/i.test(n)){
      var h=location.hostname.split('.');for(var i=0;i<h.length-1;i++){var d=h.slice(i).join('.');
        document.cookie=n+'=; Max-Age=0; path=/; domain=.'+d;document.cookie=n+'=; Max-Age=0; path=/; domain='+d;}
      document.cookie=n+'=; Max-Age=0; path=/';}});}catch(e){}
  }
  function load(cookieless){
    if(loaded) return; loaded=true;
    if(!cookieless){ if(ref){try{localStorage.setItem('pf-ref',ref);}catch(e){}} else {try{ref=localStorage.getItem('pf-ref');}catch(e){}} }
    // PostHog loader (standard snippet)
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset identify setPersonProperties group alias set_config startSessionRecording stopSessionRecording getFeatureFlag isFeatureEnabled onFeatureFlags".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    var opts={
      api_host:cfg.host||'https://us.i.posthog.com',
      capture_pageview:true,
      capture_pageleave:true,             // carries max scroll depth for each page view
      autocapture:{dom_event_allowlist:['click'],element_allowlist:['a','button']},
      disable_session_recording:true,
      disable_surveys:true,
      loaded:function(ph){
        if(ref){ph.register({ref:ref});}
        ph.register({site_version:cfg.version||'',consent_mode:window.__PF_MODE});
        // The site is one page with tabs (#work, #recorder and so on), so count each tab as its own page view.
        window.addEventListener('hashchange',function(){if(get()!=='no')ph.capture('$pageview');});
      }
    };
    if(cookieless){opts.cookieless_mode='always';opts.person_profiles='never';opts.persistence='memory';}
    else{opts.persistence='localStorage+cookie';opts.person_profiles='identified_only';}
    posthog.init(cfg.key,opts);
  }
  function stop(){ set('no'); if(window.posthog&&posthog.opt_out_capturing){try{posthog.opt_out_capturing();}catch(e){}} wipe(); }
  function show(text,buttons){
    if(bar){bar.remove();bar=null;}
    bar=document.createElement('div');
    bar.setAttribute('role','region');bar.setAttribute('aria-label','Visit counting');
    bar.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9999;max-width:560px;margin:0 auto;background:#fff;color:#15291f;border:1px solid #c9cfc8;font:15px/1.45 system-ui,sans-serif;padding:14px 16px;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.18)';
    var p=document.createElement('p');p.style.cssText='margin:0 0 10px';
    p.innerHTML=text+' <a href="#privacy" style="color:#1f6b4a">Privacy</a>';
    var row=document.createElement('div');row.style.cssText='display:flex;gap:10px';
    buttons.forEach(function(b){var x=document.createElement('button');x.type='button';x.textContent=b[0];
      x.style.cssText='flex:1 1 0;border:1px solid #15291f;border-radius:6px;padding:9px 12px;font:600 15px system-ui,sans-serif;cursor:pointer;background:#15291f;color:#fff';
      x.onclick=function(){b[1]();if(bar){bar.remove();bar=null;}};row.appendChild(x);});
    bar.appendChild(p);bar.appendChild(row);
    (document.body?Promise.resolve():new Promise(function(r){document.addEventListener('DOMContentLoaded',r);})).then(function(){if(bar)document.body.appendChild(bar);});
  }
  function decline(){ wipe(); set('cl'); load(true); }
  function askOptin(){
    show('May I count your visit with PostHog analytics? Accept sets a cookie and records the pages you open and links you click. If you decline, your visit is counted only anonymously, with no cookies. Nothing is sold or used for ads.',
      [['Accept',function(){set('ok');load(false);}],['Decline',function(){decline();}]]);
  }
  function noticeOptout(){
    show('This site counts visits with PostHog analytics, using a cookie, to see how it is read. Nothing is sold or used for ads.',
      [['OK',function(){set('ok');}],['Opt out',function(){stop();}]]);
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
      if(gpc||c==='cl'){ show('Your visit is counted only anonymously, with no cookies.',[['Accept full counting',function(){set('ok');location.reload();}],['Stop counting',function(){stop();}]]); return; }
      show('Your visit is counted with a cookie because you chose Accept.',[['Count anonymously',function(){decline();location.reload();}],['Stop counting',function(){stop();}]]); return;
    }
    if(c==='no'){ show('You opted out, so nothing is counted.',[['Count my visits',function(){set(gpc?'':'ok');try{localStorage.removeItem(LS);}catch(e){}location.reload();}],['Keep opted out',function(){}]]); return; }
    if(window.__PF_MODE==='signal') noticeSignal(); else noticeOptout();
  };
  var c=get();
  if(c==='no'){ wipe(); return; }
  if(window.__PF_MODE==='optin'){
    if(c==='ok'){ load(false); return; }
    if(gpc||c==='cl'){ wipe(); load(true); return; }
    askOptin();
    return;
  }
  if(window.__PF_MODE==='signal'){ load(true); return; }
  load(false);
  if(c!=='ok') noticeOptout();
})();
