// Menu toggle on phones and a light reveal. Content stays visible without this script.
(function(){
  var d=document.documentElement;
  var nav=document.querySelector('.nav'),btn=nav&&nav.querySelector('.menu');
  if(btn){btn.addEventListener('click',function(){var o=nav.classList.toggle('open');btn.setAttribute('aria-expanded',o?'true':'false');});
    nav.querySelectorAll('ul a').forEach(function(a){a.addEventListener('click',function(){nav.classList.remove('open');btn.setAttribute('aria-expanded','false');});});}
  // hero carousel: one photo at a time; swipe, arrows, dots; advances on its own every 7 s, waiting 12 s after the visitor uses it
  document.querySelectorAll('.hero .car').forEach(function(c){
    var t=c.querySelector('.trk'),s=t.querySelectorAll('.sl'),dots=c.querySelectorAll('.dots button'),k=0,hold=false,idle=0;
    if(s.length<2) return;
    var still=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function go(i,user){k=(i+s.length)%s.length;t.scrollTo({left:k*t.clientWidth,behavior:still?'auto':'smooth'});mark(k);if(user) idle=Date.now();}
    function mark(i){dots.forEach(function(d,n){if(n===i) d.setAttribute('aria-current','true'); else d.removeAttribute('aria-current');});}
    c.querySelector('.prev').addEventListener('click',function(){go(k-1,true);});
    c.querySelector('.next').addEventListener('click',function(){go(k+1,true);});
    dots.forEach(function(d,n){d.addEventListener('click',function(){go(n,true);});});
    var st;t.addEventListener('scroll',function(){clearTimeout(st);st=setTimeout(function(){var i=Math.round(t.scrollLeft/t.clientWidth);if(i!==k){k=i;mark(k);}},80);},{passive:true});
    t.addEventListener('touchstart',function(){idle=Date.now();},{passive:true});
    t.addEventListener('keydown',function(e){if(e.key==='ArrowRight'){go(k+1,true);e.preventDefault();}if(e.key==='ArrowLeft'){go(k-1,true);e.preventDefault();}});
    window.addEventListener('resize',function(){t.scrollLeft=k*t.clientWidth;});
    setInterval(function(){if(document.hidden||Date.now()-idle<12000) return;go(k+1);},7000);
  });
  if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if(location.search.indexOf('static')>-1) return;
  d.classList.add('js');
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px'});
  document.querySelectorAll('.rv').forEach(function(el){io.observe(el);});
  // safety: never leave anything hidden
  setTimeout(function(){document.querySelectorAll('.rv').forEach(function(el){el.classList.add('in');});},2500);
})();
