// Run "node scripts/verify-watercolor.mjs" to check local content. Pass a public map-markers
// response as the first argument to compare with a newer live inventory.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { photos } from '../public/watercolor/catalog.mjs';
import { stops, farmPhotos } from '../public/watercolor/places.mjs';
import { mapFrame as frame, mapLabel as position, showMapName } from '../public/watercolor/map-layout.mjs';

const visible=stops.filter(s=>s.type);
const units=visible.filter(s=>s.type==='unit');
assert.equal(units.length,8);
assert.equal(visible.length,14);
assert.equal(new Set(visible.map(s=>s.marker)).size,14);
assert.equal(new Set(visible.map(s=>s.art)).size,14);
assert.equal(new Set(stops.map(s=>s.id)).size,stops.length);
const check=k=>assert(fs.statSync('public/watercolor/images/'+k+'.webp').size>500,k);
const used=new Set(farmPhotos);
// The 2019 entrance and former dining setup remain in the venue's archive.
// Check the selected image in every place where guests can encounter it.
const bathhouse=visible.find(s=>s.id==='showers');
assert.equal(bathhouse.image,'lean-to');
assert.equal(bathhouse.art,'showers-entrance');
assert.equal(visible.filter(s=>s.bath==='shared-barn').length,4);
for(const s of stops){
  check(s.art);check(s.art+'-m');check(s.image+'-m');
  assert.equal(new Set([s.photo,...s.gallery]).size,s.gallery.length+1,s.name+' repeats a photo');
  if(s.bath==='shared-barn'){
    assert(s.gallery.slice(0,4).includes(bathhouse.photo),s.name+' needs the current entrance');
  }
  for(const n of [s.photo,...s.gallery])used.add(n);
  if(s.type)assert(s.at.every(v=>v>0&&v<1));
  else assert(!s.at,"Comparison chapters must not replace individual map pins");
  if(s.group) assert(stops.some(g=>g.id===s.group));
  if(s.guests)assert(new URL(s.listing).hostname==='www.dillardmill.com');
}
for(const n of used){
  assert(![226,419,374].includes(n),'Retired photo '+n+' returned');
  const [k,name]=photos[n];
  check(k);check(k+'-sm');assert(name);
}
assert.equal(used.size,Object.keys(photos).length);
if(process.argv[2]){
  const live=JSON.parse(fs.readFileSync(process.argv[2])).markers.filter(m=>m.showOnLayout!==false);
  assert.equal(live.length,visible.length);
  for(const m of live){
    const s=visible.find(s=>s.marker===m.id);
    assert(s,m.name);
    assert.equal(s.type,m.type);assert.equal(s.prodName,m.name);
    assert.equal(s.guests,m.capacity);if(s.id!=='cafe')assert.equal(s.airbnb,m.bookingUrl);
    if(s.guests){
      assert.equal(s.bath,m.plumbing);
      assert.equal(JSON.stringify(s.amenities),JSON.stringify(m.amenities));
      if(s.id!=='cafe')assert.equal(s.listing,new URL(m.detailUrl,'https://www.dillardmill.com').href);
    }
  }
  console.log('All visible production markers matched.');
}
console.log(visible.length+' stops, '+units.length+' stays, '+used.size+' photos, '+stops.length+' illustrated scenes including both grouped views.');

// Every dot and every label (including those revealed by focus) must fit.
// Use generous estimated label sizes here and check actual type in the browser.
const screens=[
  [320,568,128,486],[375,667,126,565],[390,844,170,734],[430,932,184,807],
  [568,320,74,266],[667,375,74,321],[844,390,74,340],[932,430,74,378],
  [768,1024,237,887],[820,1180,260,1039],[1024,768,134,688],
  [1280,720,121,648],[1440,900,151,815],[1920,1080,179,974]
];
for(const [w,h,top,base] of screens){
  for(const filter of ['all','unit','landmark']){
    const view=frame(w,h,top,base,filter,1);
    const active=visible.filter(s=>filter==='all'||s.type===filter);
    const dim=w+'×'+h+' '+filter;
    assert.equal(active.length,{all:14,unit:8,landmark:6}[filter]);
    const phone=w<=430 || h<=430;
    const named=active.filter(s=>showMapName(s,view));
    if(phone && filter==='all'){
      assert.deepEqual(named.map(s=>s.id),['courtyard','cafe','store','barn','creek','mill']);
      assert(visible.every(s=>showMapName(s,frame(w,h,top,base,filter,1.55))));
    }else assert.equal(named.length,active.length,dim);
    for(const s of active){
      const caption=dim+' '+s.name;
      const lw=Math.min(w*.3, Math.max(80,w*.11)),lh=h<=540?26:36;
      const pos=position(s,view,lw,lh);
      const x=view.l+pos.x,y=view.t+pos.y;
      const px=view.l+pos.px,py=view.t+pos.py;
      assert(x>=0&&x+lw<=w&&y>=top&&y+lh<=base,caption+' label out of bounds');
      assert(px>6&&px<w-6&&py>top&&py<base,caption+' marker out of bounds');
      assert(Number.isFinite(pos.angle)&&pos.length>0,caption+' missing leader');
    }
  }
}
console.log('Opening map and both filters fit '+screens.length+' viewport sizes.');
