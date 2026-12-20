// Visit tracking for the public copy of the portfolio. Added at build time; the portfolio source is untouched.
// Loads PostHog only when posthog.json holds a project key. Shows a short notice and honours "Don't track me".
(function(){
  var cfg=window.__PH||{};
  if(!cfg.key) return;
  var LS='pf-track';
  var choice=null; try{choice=localStorage.getItem(LS);}catch(e){}
  // personal links: ?ref=name tags every visit from that link
  var ref=null; try{ref=new URLSearchParams(location.search).get('ref');}catch(e){}
  if(ref){ref=ref.toLowerCase().replace(/[^a-z0-9._-]/g,'').slice(0,64); try{localStorage.setItem('pf-ref',ref);}catch(e){}}
  else{try{ref=localStorage.getItem('pf-ref');}catch(e){}}
  function notice(){
    if(choice) return;
    var b=document.createElement('div');
    b.setAttribute('role','region');b.setAttribute('aria-label','Visit tracking notice');
    b.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:560px;margin:0 auto;background:#15291f;color:#fff;font:14px/1.4 system-ui,sans-serif;padding:12px 14px;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.3);display:flex;gap:10px;align-items:center;flex-wrap:wrap';
    b.innerHTML='<span style="flex:1 1 260px">This site uses PostHog cookies to record visits, scrolling and clicks so I can see how it is read. No ads, nothing sold.</span>';
    var ok=document.createElement('button'),no=document.createElement('button');
    ok.textContent='OK';no.textContent="Don't track me";
    [ok,no].forEach(function(x){x.type='button';x.style.cssText='border:0;border-radius:6px;padding:6px 12px;font:inherit;cursor:pointer';});
    ok.style.background='#fff';ok.style.color='#15291f';no.style.background='transparent';no.style.color='#fff';no.style.textDecoration='underline';
    ok.onclick=function(){try{localStorage.setItem(LS,'ok');}catch(e){}b.remove();};
    no.onclick=function(){try{localStorage.setItem(LS,'no');}catch(e){}if(window.posthog&&posthog.opt_out_capturing)posthog.opt_out_capturing();b.remove();};
    b.appendChild(ok);b.appendChild(no);
    (document.body?Promise.resolve():new Promise(function(r){document.addEventListener('DOMContentLoaded',r);})).then(function(){document.body.appendChild(b);});
  }
  notice();
  if(choice==='no') return;
  // PostHog loader (standard snippet)
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset identify setPersonProperties group alias set_config startSessionRecording stopSessionRecording getFeatureFlag isFeatureEnabled onFeatureFlags".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
  posthog.init(cfg.key,{
    api_host:cfg.host||'https://us.i.posthog.com',
    person_profiles:'always',
    capture_pageview:true,
    capture_pageleave:true,          // carries max scroll depth for each page view
    autocapture:true,
    session_recording:{maskAllInputs:true},
    loaded:function(ph){
      if(ref){ph.identify(ref,{ref:ref});ph.register({ref:ref});}
      ph.register({site_version:cfg.version||''});
      // The site is one page with tabs (#work, #recorder and so on), so count each tab as its own page view.
      window.addEventListener('hashchange',function(){ph.capture('$pageview');});
    }
  });
})();
