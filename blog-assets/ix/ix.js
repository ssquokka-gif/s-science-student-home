(function(){
if(window.__qkIX)return;window.__qkIX=1;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var FINE=matchMedia('(hover: hover) and (pointer: fine)').matches;
var css='@view-transition{navigation:auto}'
+'::view-transition-old(root),::view-transition-new(root){animation-duration:.28s;animation-timing-function:cubic-bezier(.2,.7,.2,1)}'
+'@media (prefers-reduced-motion: reduce){@view-transition{navigation:none}}'
+'.qk-cur{position:fixed;left:0;top:0;z-index:9999;pointer-events:none;padding:7px 13px;border-radius:999px;background:#26262A;color:#fff;font:700 13px/1 Pretendard,"Noto Sans KR",sans-serif;letter-spacing:-.01em;white-space:nowrap;opacity:0;scale:.6;transition:opacity .16s ease,scale .2s cubic-bezier(.2,.7,.2,1)}'
+'.qk-cur.on{opacity:1;scale:1}'
+'.qk-hop{animation:qkhop .7s cubic-bezier(.3,1.5,.5,1)}'
+'@keyframes qkhop{0%{translate:0 0}35%{translate:0 -22px}60%{translate:0 0}75%{translate:0 -6px}100%{translate:0 0}}'
+'.qk-say{position:fixed;z-index:9999;pointer-events:none;padding:10px 14px;border-radius:14px;background:#fff;border:2px solid #26262A;color:#26262A;font:700 15px/1.3 Pretendard,"Noto Sans KR",sans-serif;white-space:nowrap;opacity:0;translate:-50% 6px;transition:opacity .2s ease,translate .25s cubic-bezier(.2,.7,.2,1)}'
+'.qk-say.on{opacity:1;translate:-50% 0}';
var st=document.createElement('style');st.id='qk-ix-css';st.textContent=css;document.head.appendChild(st);

if(FINE&&!RM){
 var cur=document.createElement('div');cur.className='qk-cur';cur.textContent='\uc77d\uae30 \u2192';document.body.appendChild(cur);
 var SEL='.qbento a, #qkS a[href*=".html"], .post-title a';
 document.addEventListener('mousemove',function(e){
  var a=e.target.closest&&e.target.closest(SEL);
  cur.style.left=(e.clientX+16)+'px';cur.style.top=(e.clientY+18)+'px';
  cur.classList.toggle('on',!!a);
 },{passive:true});
 document.addEventListener('mouseleave',function(){cur.classList.remove('on')});

 [].forEach.call(document.querySelectorAll('#s1 .b1, #s1 .b2'),function(b){
  var t=getComputedStyle(b).transition;
  b.style.transition=(t&&t!=='all 0s ease 0s'?t+', ':'')+'translate .3s cubic-bezier(.2,.7,.2,1)';
  b.addEventListener('mousemove',function(e){
   var r=b.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
   var k=6/Math.max(r.width/2,r.height/2);
   b.style.translate=Math.max(-6,Math.min(6,dx*k)).toFixed(1)+'px '+Math.max(-6,Math.min(6,dy*k)).toFixed(1)+'px';
  });
  b.addEventListener('mouseleave',function(){b.style.translate='0px 0px'});
 });
}

var img=document.querySelector('#qkF .nb img');
if(img){
 var n=0,tm=0,lp=0,busy=0;
 var LINES=['\ucffc\uce74T \ucd9c\ub3d9! \uc624\ub298\ub3c4 \ud55c \ubb38\uc81c\uc529.','\ud2c0\ub9b0 \ubb38\uc81c\uac00 \uc81c\uc77c \uc88b\uc740 \uc120\uc0dd\ub2d8\uc785\ub2c8\ub2e4.','\ubb3c\uc740 4\u2103\uc5d0\uc11c \uac00\uc7a5 \ubb34\uac81\uc2b5\ub2c8\ub2e4.'];
 var li=0;
 function pop(){
  if(busy)return;busy=1;n=0;
  if(!RM){img.classList.remove('qk-hop');void img.offsetWidth;img.classList.add('qk-hop');}
  var r=img.getBoundingClientRect(),s=document.createElement('div');
  s.className='qk-say';s.textContent=LINES[li++%LINES.length];
  s.style.left=(r.left+r.width/2)+'px';s.style.top=Math.max(8,r.top-52)+'px';
  document.body.appendChild(s);requestAnimationFrame(function(){s.classList.add('on')});
  setTimeout(function(){s.classList.remove('on');setTimeout(function(){s.remove();busy=0},300)},2200);
 }
 img.addEventListener('click',function(){clearTimeout(tm);if(++n>=5)pop();tm=setTimeout(function(){n=0},1500)});
 img.addEventListener('pointerdown',function(){lp=setTimeout(pop,650)});
 ['pointerup','pointerleave','pointercancel'].forEach(function(ev){img.addEventListener(ev,function(){clearTimeout(lp)})});
 img.addEventListener('contextmenu',function(e){e.preventDefault()});
}
})();
