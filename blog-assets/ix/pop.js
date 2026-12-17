(function(){
[].forEach.call(document.querySelectorAll('span.wm'),function(w){var a=document.createElement('a');a.className=w.className;a.href='/';a.setAttribute('aria-label','\ud648\uc73c\ub85c');a.style.color='inherit';a.style.textDecoration='none';a.style.cursor='pointer';while(w.firstChild)a.appendChild(w.firstChild);w.parentNode.replaceChild(a,w)});
(function(){var c=document.getElementById('Stats1_totalCount'),at=document.getElementById('Attribution1');if(!c||!at||document.querySelector('.qkstat'))return;
var css='.qkstat{display:flex;justify-content:center;align-items:baseline;gap:10px;margin:28px auto 6px;font:700 12px/1 Pretendard,"Noto Sans KR",sans-serif;color:#434447;letter-spacing:.08em}'
+'.qkstat b{font:800 20px/1 Pretendard,sans-serif;color:#26262A;letter-spacing:-.01em;padding:6px 12px;border-radius:999px;background:#85CED1}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var d=document.createElement('div');d.className='qkstat';var l=document.createElement('span');l.textContent='\ub204\uc801 \ubc29\ubb38';var b=document.createElement('b');d.appendChild(l);d.appendChild(b);
function put(){var n=(c.textContent||'').replace(/[^0-9]/g,'');b.textContent=n?Number(n).toLocaleString('ko-KR'):'-'}put();
new MutationObserver(put).observe(c,{childList:true,characterData:true,subtree:true});
at.parentNode.insertBefore(d,at);})();
var W=document.getElementById('PopularPosts1');if(!W||window.__qkPop)return;window.__qkPop=1;
var links=[].map.call(W.querySelectorAll('article .post-title a'),function(a){return a.href.split('?')[0].split('#')[0]});
if(!links.length)return;
var css='#PopularPosts1 .widget-content{display:none}'
+'#PopularPosts1>h3.title{font:800 22px/1.3 Pretendard,"Noto Sans KR",sans-serif;color:#26262A;margin:0 0 18px;letter-spacing:-.02em}'
+'.qkpop{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}'
+'.qkpop a{display:flex;flex-direction:column;text-decoration:none;color:#26262A;background:#fff;border:1px solid #B4C8C2;border-radius:16px;overflow:hidden;transition:border-color .2s ease,box-shadow .2s ease}'
+'.qkpop a:hover{border-color:#5487A4;box-shadow:0 6px 18px rgba(38,38,42,.08)}'
+'.qkpop .th{aspect-ratio:16/10;background:#85CED1;display:flex;align-items:center;justify-content:center;overflow:hidden;border-bottom:1px solid #B4C8C2}'
+'.qkpop .th svg{width:92%;height:auto;max-height:88%;background:#fff;border-radius:10px;padding:6px;box-sizing:border-box}'
+'.qkpop .th img{width:100%;height:100%;object-fit:cover;object-position:top}'
+'.qkpop .th .no{font:800 40px/1 Pretendard,sans-serif;color:#fff}'
+'.qkpop .tx{padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px}'
+'.qkpop small{font:700 12px/1 Pretendard,sans-serif;color:#5487A4;letter-spacing:.02em}'
+'.qkpop a,.qkpop a:visited,.qkpop b{color:#26262A}'+'.qkpop b{font:700 16px/1.45 Pretendard,"Noto Sans KR",sans-serif;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}'
+'.qkpop em{font:400 13px/1 Pretendard,sans-serif;color:#434447;font-style:normal}'
+'@media (max-width:700px){.qkpop{grid-template-columns:1fr;gap:12px}.qkpop a{flex-direction:row}.qkpop .th{width:38%;aspect-ratio:auto;min-height:104px;border-bottom:0;border-right:1px solid #B4C8C2;flex:none}.qkpop .tx{padding:12px 14px}.qkpop b{font-size:15px}}';
var st=document.createElement('style');st.id='qk-pop-css';st.textContent=css;document.head.appendChild(st);
var box=document.createElement('div');box.className='qkpop';W.appendChild(box);
fetch('/feeds/posts/default?alt=json&max-results=50').then(function(r){return r.json()}).then(function(j){
 var map={};(j.feed.entry||[]).forEach(function(e){var l=(e.link||[]).filter(function(x){return x.rel==='alternate'})[0];if(l)map[l.href.split('?')[0]]=e});
 links.forEach(function(h,i){
  var e=map[h];var a=document.createElement('a');a.href=h;
  var th=document.createElement('div');th.className='th';
  var title=e?e.title.$t:'',lab=e&&e.category&&e.category[0]?e.category[0].term:'',dt=e?e.published.$t.slice(0,10).replace(/-/g,'. ')+'.':'';
  if(e){var d=document.createElement('div');d.innerHTML=e.content.$t;var sv=d.querySelector('figure.qk-fig svg'),im=d.querySelector('img');
   if(sv)th.appendChild(sv);else if(im){var ii=document.createElement('img');ii.src=im.src;ii.alt='';ii.loading='lazy';th.appendChild(ii)}}
  if(!th.firstChild){var no=document.createElement('span');no.className='no';no.textContent='0'+(i+1);th.appendChild(no)}
  var tx=document.createElement('div');tx.className='tx';
  var s=document.createElement('small');s.textContent=lab;var b=document.createElement('b');b.textContent=title||(W.querySelectorAll('article .post-title a')[i]||{}).textContent||'';var m=document.createElement('em');m.textContent=dt;
  tx.appendChild(s);tx.appendChild(b);tx.appendChild(m);a.appendChild(th);a.appendChild(tx);box.appendChild(a);
 });
}).catch(function(){st.textContent=''});
})();
