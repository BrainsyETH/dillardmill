import { photos } from "./catalog.mjs";
import { places, stops, farmPhotos } from "./places.mjs";
import { clamp, mapFrame, mapLabel, showMapName } from "./map-layout.mjs";

const $ = id => document.getElementById(id);
const img = key => '/watercolor/images/' + key + '.webp';
// Phones get the 960 px copy of each scene. The gallery always opens the full image.
const scene = key => img(matchMedia('(max-width:760px)').matches ? key + '-m' : key);
const overview=$('overview'), visit=$('visit'), contents=$('contents'), gallery=$('gallery');
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
let stopped=reduce.matches, route=-1, pending=0, asPhoto=false, picture=0, wipeFrame, pan=0, limit=0, retry, ignoreClick=false;
const pinElements=[];
const rates=JSON.parse($('rates').textContent);
function motion(onHold){
  stopped=onHold;
  document.documentElement.classList.toggle('still',stopped);
  $('motion').textContent=stopped?'Enable motion':'Pause motion';
  if(stopped && route>=0) showPhoto(asPhoto,true);
}
motion(stopped);
reduce.addEventListener('change',()=>motion(reduce.matches));
$('motion').onclick=()=>motion(!stopped);
function error(action) {
  retry=action;
  $('error').hidden=false;
}
$('retry').onclick=()=>{ $('error').hidden=true; retry?.(); };
const loaded=new Map();
function load(key) {
  if(!loaded.has(key)){
    const photo=new Image();
    const p=new Promise((res,rej)=>{
      photo.onload=()=>res(photo);
      photo.onerror=()=>{loaded.delete(key);rej(new Error(key));};
      photo.src=scene(key);
    });
    loaded.set(key,p);
  }
  return loaded.get(key);
}
function warm(key){load(key).catch(()=>{});}
function link(to,name,container,preview) {
  const a=document.createElement('a');
  a.href='#'+to;a.setAttribute('aria-label',name);
  if(preview){
    const i=new Image();i.alt='';i.loading='lazy';i.src=img(preview);
    a.append(i,name);
  }
  container.append(a);
  return a;
}
let filter='all',zoom=1,panY=0,limitY=0,layout,drag;
const menuEntries=[];
function matches(s){return !!s.type && (filter==='all'||filter===s.type);}
// Previous and next follow the map's current filter, so a tour of the stays has only stays.
function step(i,by){
  const all=stops.filter(s=>s.type), shown=all.filter(matches);
  const list=shown.includes(stops[i])?shown:all, at=list.indexOf(stops[i]);
  return {stop:at<0?undefined:list[at+by],at,total:list.length};
}
function showMenu(){
  contents.showModal();contents.scrollTop=0;
}
$('directory').onclick=showMenu;

$('showMap').onclick=()=>{contents.close();go(-1);};
$('grounds').onclick=()=>{contents.close();enlarge(0,true);};
function setFilter(key){
  filter=key;zoom=1;pan=0;panY=0;
  for(const button of $('filters').children)button.setAttribute('aria-pressed',String(button.dataset.filter===key));
  menuEntries.forEach((a,i)=>{a.hidden=!matches(stops[i]);});
  $('directory').textContent=key==='all'?'All 14 places':key==='unit'?'8 stays · Change view':'6 landmarks · Change view';
  $('showMap').textContent=key==='all'?'View map':key==='unit'?'Map of stays':'Map of landmarks';
  place();
}
for(const b of $('filters').children)b.onclick=()=>setFilter(b.dataset.filter);
stops.forEach((s,n)=>{
  if(!s.type)return;
  const name=s.name;
  const entry=link(s.id,name,$('places'),photos[s.photo][0]+'-sm');
  const detail=document.createElement('small');
  detail.textContent=s.guests?'Sleeps '+s.guests:s.near?'Nearby':'';
  entry.append(detail);
  menuEntries.push(entry);
  const a=link(s.id,name,$('spots'));
  a.className='place'+(s.near?' nearby':'');
  a.innerHTML='<span class="leader"></span><span class="pin"></span><span class="label">'+(s.label||name)+'</span>';
  a.addEventListener('pointerenter',()=>warm(s.art));
  a.addEventListener('focus',()=>{
    warm(s.art);
    if(!a.matches(':focus-visible')||!layout)return;
    const box=a.querySelector('.label').getBoundingClientRect();
    pan+=Math.max(0,14-box.left)-Math.max(0,box.right-layout.w+14);
    panY+=Math.max(0,layout.top-box.top)-Math.max(0,box.bottom-layout.base);
    movePan();
  });
  pinElements[n]=a;
});
function movePan(){
  pan=clamp(pan,-limit,limit);panY=clamp(panY,-limitY,limitY);
  $('pan').style.transform='translate3d('+pan+'px,'+panY+'px,0)';
}
function place(){
  if (overview.hidden) return;
  const w=overview.clientWidth,h=overview.clientHeight;
  const top=document.querySelector('.brand').getBoundingClientRect().bottom+scrollY;
  const base=document.querySelector('.entrance').getBoundingClientRect().top+scrollY;
  layout=mapFrame(w,h,top,base,filter,zoom);
  const {l,t,W,H,tall,radius}=layout;
  overview.classList.toggle('zoomed',zoom>1);
  overview.classList.toggle('portrait-map',tall);
  overview.classList.toggle('wide-map',!layout.names);
  const fadeTop=Math.max(0,Math.min(H*.224,top-t-H*.031));
  const fadeBot=Math.max(0,Math.min(H*.165,t+H-base-14));
  $('pan').style.cssText='width:'+W+'px;height:'+H+'px;left:'+l+'px;top:'+t+'px;--fade0:'+fadeTop+'px;--fade1:'+(fadeTop+Math.max(40,H*.101))+'px;--fade2:'+(H-fadeBot-H*.1)+'px;--fade3:'+(H-fadeBot)+'px;--radius:'+radius+'px';
  limit=zoom===1?0:Math.max(0,(W-w)*.5+Math.abs(w/2-l-W/2));
  limitY=zoom===1?0:Math.max(0,H*.5-(base-top)*.38);
  $('zoomIn').disabled=zoom>=2.99;$('zoomOut').disabled=zoom<=1;
  movePan();
  pinElements.forEach((a,n)=>{
    const s=stops[n], label=a.querySelector('.label'),leader=a.querySelector('.leader'),pin=a.querySelector('.pin');
    a.hidden=!matches(s);
    if(a.hidden)return;
    const dotOnly=!showMapName(s,layout);
    a.classList.toggle('dot-only',dotOnly);
    const pos=mapLabel(s,layout,label.offsetWidth,label.offsetHeight);
    // Keep a screen reader's focus rectangle on the dot, even with its label hidden.
    const x=dotOnly?pos.px-a.offsetWidth/2:pos.x;
    const y=dotOnly?pos.py-a.offsetHeight/2:pos.y;
    a.style.left=x+'px';a.style.top=y+'px';
    label.style.left=(pos.x-x)+'px';label.style.top=(pos.y-y)+'px';
    pin.style.left=leader.style.left=(pos.px-x)+'px';
    pin.style.top=leader.style.top=(pos.py-y)+'px';
    leader.style.width=pos.length+'px';
    leader.style.transform='rotate('+pos.angle+'rad)';
  });
}
new ResizeObserver(place).observe(overview);
document.fonts.ready.then(place);
document.fonts.addEventListener('loadingdone',place);
place();
const win=$('window');
function resizeMap(newScale,x=layout.w/2,y=layout.h/2){
 const {l,t,W,H}=layout, u=(x-l-pan)/W,v=(y-t-panY)/H;
 zoom=clamp(newScale,1,3);
 place();
 pan=zoom===1?0:x-layout.l-u*layout.W;
 panY=zoom===1?0:y-layout.t-v*layout.H;movePan();
}
$('zoomIn').onclick=()=>resizeMap(zoom*1.55);
$('zoomOut').onclick=()=>resizeMap(zoom/1.55);
const pointers=new Map();
const pinch=()=>{
 const [a,b]=[...pointers.values()];
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(b.x-a.x,b.y-a.y)};
};
win.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 if(!pointers.size)ignoreClick=false;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2){drag={...pinch(),zoom};ignoreClick=true;}
 else drag={x:e.clientX,y:e.clientY,pan,panY};
});
win.addEventListener('dragstart',e=>e.preventDefault());
win.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId)||!drag)return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2&&drag.span){resizeMap(drag.zoom*pinch().span/drag.span,drag.x,drag.y);return;}
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(Math.hypot(dx,dy)>6&&(limit||limitY)){
   ignoreClick=true;win.setPointerCapture(e.pointerId);
   pan=drag.pan+dx;panY=drag.panY+dy;movePan();
 }
});
function endDrag(e){pointers.delete(e.pointerId);drag=null;}
win.addEventListener('pointerup',endDrag);
win.addEventListener('pointercancel',endDrag);
win.addEventListener('click',e=>{if(ignoreClick&&e.detail){e.preventDefault();ignoreClick=false;}},true);
for(const d of [gallery,contents]){
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.addEventListener('click',e=>{if(e.target===d&&e.clientX>d.getBoundingClientRect().right)d.close();});
}
function toggleAerial(active){
  overview.classList.toggle('aerial',active);
  $('restore').hidden=!active;
  $('mapArt').setAttribute('aria-hidden',String(active));
  $('real').setAttribute('aria-hidden',String(!active));
  place();
  $('aerial').textContent=active?'Show watercolor':'View aerial photo';
  if(active){
    $('real').src=img('aerial');$('real').hidden=false;
    $('real').onerror=()=>{toggleAerial(false);error(()=>toggleAerial(true));};
  }
}
$('restore').onclick=()=>{toggleAerial(false);$('begin').focus();};
$('aerial').onclick=()=>{
  const active=!overview.classList.contains('aerial');
  contents.close();go(-1);toggleAerial(active);
};
for(const el of [$('places'),$('related'),document.querySelector('.brand'),$('spots'),$('previous'),$('next'),document.querySelector('.mapLink')]){
  el.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(!a||a.pathname!==location.pathname||a.target==='_blank'||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    if(contents.open)contents.close();
    let i=stops.findIndex(s=>'#'+s.id===a.hash);
    // Neighboring pin hit areas can intersect. Route a pin tap to its nearest
    // center. Named links have their own full-size, unambiguous touch areas.
    if(e.target.closest('.pin')&&e.detail){
      let best=Infinity;
      pinElements.forEach((node,index)=>{
        if(node.hidden)return;
        const b=node.querySelector('.pin').getBoundingClientRect();
        const distance=Math.hypot(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
        if(distance<best){best=distance;i=index;}
      });
    }
    if(i===-1)toggleAerial(false);
    go(i);
  });
}
$('begin').onclick=()=>go(stops.findIndex(matches));
function go(i){
  const hash=i<0?'#map':'#'+stops[i].id;
  if(location.hash!==hash)history.pushState(null,'',hash);
  routeTo(i);
}
function fromURL(){routeTo(stops.findIndex(s=>'#'+s.id===location.hash),true);}
window.addEventListener('popstate',fromURL);
function lampString(){
  const pixels=[[172,71],[286,175],[369,259],[458,326],[535,362],[612,395],[682,418],[747,438],[808,448],[864,463],[921,474],[972,478],[1026,478],[1074,476],[1118,471],[1158,461],[1198,450],[1239,435],[1271,501],[1292,524]];
  $('lamps').replaceChildren();
  pixels.forEach(([x,y],i)=>{
    const b=document.createElement('i');
    b.style.cssText='left:'+x*100/1448+'%;top:'+y*100/1086+'%;animation-delay:-'+(i*1.71%4)+'s';
    $('lamps').append(b);
  });
}
lampString();
function setupDetails(s,i){
  const facts=$('facts'),related=$('related');
  facts.replaceChildren();related.replaceChildren();
  if(s.guests){
    const line=document.createElement('p');
    const bathing=['original','sebastian'].includes(s.id)?'Indoor toilet · Outdoor bathing':
      s.bath==='full'?'Private bath':'Shared bathhouse';
    line.textContent=[rates[new URL(s.listing).pathname]||'Part of Book the Farm','Sleeps '+s.guests,s.beds,bathing].filter(Boolean).join(' · ');
    facts.append(line);
    const info=document.createElement('span');
    info.textContent=s.amenities.filter(a=>!['Full Bath','Shared Barn Bathhouse','Airstream','Event Space'].includes(a)).join(' · ');
    facts.append(info);
  }
  function action(url,word){
    const a=document.createElement('a');a.textContent=word;a.className=related.children.length||!s.type?'link':'outline';a.href=url;
    if(url.startsWith('https:')){a.target='_blank';a.rel='noopener';}
    related.append(a);
  }
  if(s.listing)action(new URL(s.listing).pathname,s.id==='mill'?'About the mill':'View stay');
  if(s.airbnb&&new URL(s.listing).pathname in rates)action(s.airbnb,'Airbnb');
  if(!s.type)for(const unit of places.filter(u=>u.group===s.id))action('#'+unit.id,unit.name);
  if(s.id==='barn')action('/weddings','Weddings');
  if(s.id==='creek')action('/things-to-do','Things to do');
  $('extras').replaceChildren();
  s.extras.slice(0,4).forEach(([id,desc],n)=>{
    const b=document.createElement('button');
    const p=new Image();p.src=img(id+'-sm');p.alt=desc;
    const extra=s.extras.length-4;
    b.title=desc;b.setAttribute('aria-label','Enlarge photo of '+desc);b.setAttribute('aria-haspopup','dialog');
    b.append(p);b.onclick=()=>enlarge(n+2);
    if(n===3&&extra>0){
      const count=document.createElement('span');
      count.textContent='+'+extra;b.append(count);
    }
    $('extras').append(b);
  });
  const paging=document.querySelector('.paging');
  paging.hidden=!s.type;
  if(!s.type)return;
  const before=step(i,-1).stop,{stop:after,at,total}=step(i,1);
  $('previous').hidden=!before;
  if(before)turn('previous','#'+before.id,before.name);
  $('count').textContent=(at+1)+' / '+total;
  if(after)turn('next','#'+after.id,after.name);
  else turn('next','/book-the-farm','Book the Farm');
}
function turn(id,href,name){
  const a=$(id);
  a.href=href;a.querySelector('span').textContent=name;
  a.setAttribute('aria-label',(id==='next'?'Next: ':'Previous: ')+name);
}

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function routeTo(i,instant=false){
  const ticket=++pending;
  cancelAnimationFrame(wipeFrame);
  if(gallery.open)gallery.close();
  if(contents.open)contents.close();
  $('error').hidden=true;
  const returning=route>=0;
  if(i<0){
    if(returning){zoom=1;panY=0;}
    document.title='Pine Valley at Dillard Mill · A watercolor tour';
    route=-1;visit.hidden=true;overview.hidden=false;
    overview.classList.remove('leaving');
    if(returning)overview.classList.add('returning');
    document.body.classList.remove('inside');
    window.scrollTo(0,0);pan=0;place();
    if(returning)$('begin').focus({preventScroll:true});
    return;
  }
  const s=stops[i], animate=!instant&&!stopped;
  const art=load(s.art);
  warm(s.image);
  if(animate&&!returning&&pinElements[i]&&!pinElements[i].hidden){
    const rect=pinElements[i].querySelector('.pin').getBoundingClientRect();
    const bounds=$('pan').getBoundingClientRect();
    for (const [key,value] of [['x',innerWidth/2-(rect.x+rect.width/2)+1.6*(bounds.x+bounds.width/2-rect.x-rect.width/2)],['y',innerHeight/2-(rect.y+rect.height/2)+1.6*(bounds.y+bounds.height/2-rect.y-rect.height/2)]]){
      $('camera').style.setProperty('--t'+key,value+'px');
    }
    overview.classList.remove('returning');overview.classList.add('leaving');
  }
  try{await Promise.all([art,delay(animate&&!returning?810:0)]);}
  catch{
    if(ticket!==pending)return;
    overview.classList.remove('leaving');
    error(()=>routeTo(i,true));return;
  }
  if(ticket!==pending)return;
  route=i;
  visit.classList.remove('arrive');
  document.body.classList.add('inside');
  $('name').textContent=s.name;
  document.title=s.name+' · Pine Valley at Dillard Mill';
  $('intro').textContent=s.intro;
  $('stage').style.setProperty('--ratio',s.ratio);
  $('paint').src=scene(s.art);$('paint').alt=s.view+' in watercolor';
  $('lamps').hidden=s.id!=='courtyard';
  $('groundPhoto').src=scene(s.image);$('groundPhoto').alt=s.view;
  showPhoto(false,true);
  setupDetails(s,i);
  overview.hidden=true;overview.classList.remove('leaving');toggleAerial(false);
  visit.hidden=false;
  void visit.offsetWidth;
  if(!instant)visit.classList.add('arrive');
  window.scrollTo(0,0);$('name').focus({preventScroll:true});
  const next=step(i,1).stop;
  if(next && !navigator.connection?.saveData)warm(next.art);
}
// Keep the camera still during the reveal so the original scene stays recognizable.
let reveal=0,change=0;
function applyReveal(v) {
  const layer=$('pigment');
  reveal=v;
  const mask=v===0||v===1?'none':'radial-gradient(ellipse farthest-corner at 47% 52%, transparent '+(160*v-60)+'%, black '+160*v+'%)';
  layer.style.maskImage=mask;layer.style.webkitMaskImage=mask;
  layer.style.visibility=v===1?'hidden':'visible';
  $('groundPhoto').style.visibility=v===0?'hidden':'visible';
  layer.setAttribute('aria-hidden',String(asPhoto));
  $('groundPhoto').setAttribute('aria-hidden',String(!asPhoto));
}
async function showPhoto(photo,instant=false){
  const index=route, serial=++change;
  if(index<0)return;
  cancelAnimationFrame(wipeFrame);asPhoto=photo;
  $('photoMode').setAttribute('aria-pressed',String(photo));
  $('paintMode').setAttribute('aria-pressed',String(!photo));
  $('painting').setAttribute('aria-label',photo?'Show watercolor':'Show matching photograph');
  if(photo){
    try{const photo=await load(stops[index].image);if(serial===change && route===index)$('groundPhoto').src=photo.src;}
    catch{if(change===serial){showPhoto(false,true);error(()=>showPhoto(true));}return;}
    if(serial!==change||route!==index)return;
  }
  const from=reveal,to=photo?1:0;
  if(stopped||instant||from===to){applyReveal(to);return;}
  const start=performance.now();
  function tick(now){
    if(index!==route||serial!==change)return;
    const t=Math.min(1,Math.max(0,(now-start)/800));
    applyReveal(from+(to-from)*t*t*(3-2*t));
    if(t<1)wipeFrame=requestAnimationFrame(tick);
  }
  wipeFrame=requestAnimationFrame(tick);
}
$('painting').onclick=()=>showPhoto(!asPhoto);
$('paintMode').onclick=()=>showPhoto(false);
$('photoMode').onclick=()=>showPhoto(true);
$('expand').onclick=()=>enlarge(asPhoto?1:0);
let farmGallery=false;
function enlarge(n,farm=gallery.open&&farmGallery){
  farmGallery=farm;
  const s=stops[route];
  if(!s&&!farm)return;
  const set=farm?farmPhotos.map(id=>photos[id]):[[s.art,s.view+' in watercolor'],[s.image,s.view],...s.extras];
  picture=(n+set.length)%set.length;
  const [image,description]=set[picture];
  $('full').src=img(image);$('full').alt=description;
  $('detail').textContent=description;$('galleryName').textContent=farm?'The Grounds':s.name;
  if(!gallery.open)gallery.showModal();
}
$('prevImage').onclick=()=>enlarge(picture-1);
$('nextImage').onclick=()=>enlarge(picture+1);
let startTouch;
$('images').addEventListener('touchstart',e=>{startTouch=e.touches.length===1?e.touches[0].clientX:null;},{passive:true});
$('images').addEventListener('touchend',e=>{
  if(startTouch===null||e.touches.length)return;
  const dx=e.changedTouches[0].clientX-startTouch;
  if(Math.abs(dx)>50)enlarge(picture+(dx<0?1:-1));
},{passive:true});
document.addEventListener('keydown',e=>{
  if(contents.open||e.ctrlKey||e.metaKey||e.altKey)return;
  if(gallery.open){
    if(e.key==='ArrowRight')enlarge(picture+1);
    if(e.key==='ArrowLeft')enlarge(picture-1);
  }else if(route>=0){
    if(e.key==='Escape')go(-1);
    if(e.key==='ArrowRight')go(stops.indexOf(step(route,1).stop));
    if(e.key==='ArrowLeft')go(stops.indexOf(step(route,-1).stop));
  }
});
if(location.hash)fromURL();
else if(!navigator.connection?.saveData)window.addEventListener('load',()=>warm(stops[0].art),{once:true});
