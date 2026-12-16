export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

// These are the positions of the names on the page, not new coordinates for
// the buildings. Leave the pin anchors in places.mjs aligned with both images.
const portraitNames = {
  mill:[.167,.06], cottage:[.49,.106], store:[.83,.058],
  cafe:[.157,.267], 'cabin-two':[.843,.232], 'cabin-one':[.847,.38],
  courtyard:[.159,.53], sebastian:[.842,.508],
  creek:[.153,.70], showers:[.203,.88], barn:[.455,.787],
  sherman:[.50,.936], argosy:[.796,.753], original:[.855,.933]
};
const landscapeNames = {
  mill:[.139,.092], cottage:[.492,.086], store:[.678,.092], cafe:[.18,.264],
  'cabin-two':[.798,.254], 'cabin-one':[.798,.418], courtyard:[.163,.425],
  sebastian:[.484,.57], creek:[.121,.906], showers:[.166,.585],
  barn:[.303,.86], sherman:[.543,.882], argosy:[.816,.584], original:[.818,.948]
};
const filteredNames={
  unit:{width:1.59,center:.582,labels:{cafe:[.132,.30],cottage:[.281,.10],'cabin-one':[.21,.548],'cabin-two':[.694,.249],sebastian:[.273,.721],sherman:[.437,.929],argosy:[.796,.477],original:[.826,.83]}},
  landmark:{width:1.84,center:.323,labels:{mill:[.415,.092],courtyard:[.358,.436],store:[.781,.264],showers:[.355,.65],creek:[.213,.868],barn:[.769,.857]}}
};
// At phone scale leave the gathering spaces and main wayfinding labels visible.
// Zooming or using either directory filter brings back every matching name.
const overviewLabels = new Set(['barn','courtyard','cafe','store','creek','mill']);
export function showMapName(stop,frame){
  return !frame.simple || overviewLabels.has(stop.id);
}
export function mapFrame(w,h,top,base,filter,zoom){
  const narrow=w<1000||h<558;
  const tall=narrow && h>w && base-top>Math.min(290,w*.69);
  const detail=tall?filteredNames[filter]:null;
  const names=detail?.labels||(narrow?(tall?portraitNames:landscapeNames):null);
  const landscapeWidth=Math.min(w*1.065,h*2.03,(base-top)*2.34);
  let fit=Math.min(w*1.065,h*2.03);
  if(detail)fit=w*detail.width;
  else if(tall)fit=Math.min(w*1.289,(base-top)*1.86);
  else if(narrow)fit=landscapeWidth;
  const W=fit*zoom, H=W*941/1672;
  const l=w/2-W*(detail?.center??(tall ? .4865 : .5));
  const focusY=(top+base)/2;
  const t=narrow?focusY-H*.5:(h-H)/2+Math.min(20,h*.009);
  // Spread the callouts beyond the top and bottom of the art on a phone.
  const span=detail?Math.min(H,base-top):tall?Math.min(base-top-6,H*1.59):base-top;
  const radius=clamp(W*.0085,3.4,5);
  const simple=filter==='all' && zoom===1 && (w<=600 || (w<=1000 && h<=540));
  return {w,h,l,t,W,H,top,base,zoom,names,tall,span,focusY,radius,simple};
}
export function mapLabel(s,box,lw,lh){
  const {w,l,t,W,H,top,base,names,zoom,span}=box;
  const [x,y]=s.at;
  const px=x*W,py=y*H;
  let left,mid;
  if(names){
    const [xx,yy]=names[s.id];
    // Keep the line lengths fixed while zooming around the building.
    left=xx*w-lw/2-w/2+(w/2-l-px)/zoom;
    mid=(yy-.5)*span+H*(.5-y)/zoom;
  }else{
    const dx=W*(s.end[0]-x),dy=H*(s.end[1]-y);
    const scale=Math.min(1,146/Math.max(1,Math.hypot(dx,dy)));
    left=dx*scale+(dx>0?9:-9-lw);mid=dy*scale;
  }
  if(zoom===1){
    const gutter=w<550?8:14;
    left=clamp(left,gutter-l-px,w-gutter-lw-l-px);
    mid=clamp(mid,top+lh/2+2-t-py,base-lh/2-2-t-py);
  }
  const ax=names&&Math.abs(mid)>50 ? clamp(0,left+lw*.19,left+lw*.81) : clamp(0,left-5,left+lw+5);
  const ay=mid-Math.sign(mid)*Math.min(14,Math.abs(mid)*(ax===0 ? .83 : .36));
  return {x:px+left,y:py+mid-lh/2,px,py,angle:Math.atan2(ay,ax),length:Math.hypot(ax,ay)};
}
