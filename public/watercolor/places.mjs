import { inventory, photos } from "./catalog.mjs";

// Pins are in the coordinate system of the March painting. Endpoints are normalized
// to the painting as well. The two road signs point to the route, not to destinations.
export const places = [
  {id:'courtyard', name:'Courtyard & Patio', label:'The Courtyard', at:[.374,.483], end:[.246,.505],
   intro:'The café patio opens onto the lawn. From here you can see the barn across the gravel drive and the lights strung through the trees.',
   photo:2, art:'courtyard', gallery:[11,30,101,27,28,104,352]},
  {id:'cafe',name:'TT Café',label:'TT Café',at:[.329,.427],end:[.246,.352],
   intro:'The multi-purpose café seats up to 30 for dinner. The patio faces the courtyard, and a full kitchen and sleeping space are inside.',
   photo:21,art:'cafe-dining',gallery:[428,20,22,11,294,2]},
  {id:'cottage',name:'Cozy Cottage',at:[.445,.346],end:[.39,.286],
   intro:'A breezeway separates the cottage from the main house. A private entrance leads to the kitchen and loft, and the patio looks out toward the barn.',
   photo:23,art:'cottage-living',gallery:[24,42,41,44,43,45,39]},
  {id:'store',name:'General Store',at:[.506,.428],end:[.517,.263],
   intro:'Look for the wooden storefront near the tiny cabins. From its doorstep, the gravel lane leads across the courtyard to the red barn.',
   photo:30,gallery:[2,101,352,28]},
  {id:'barn',name:'The Barn',at:[.419,.723],end:[.341,.819],
   intro:'The curved metal roof is easiest to spot from the courtyard. Inside, a timber loft stretches from the stairs to the stage.',
   photo:26,art:'barn-loft',gallery:[601,602,603,61,63,62,59,103,105,200]},
  {id:'showers',name:'Hippy Showers',at:[.367,.679],end:[.255,.654],
   intro:'Two climate-controlled bathrooms with showers sit under the barn’s lean-to. Guests in the tiny cabins, the Sherman and the Argosy share them.',
   photo:59,art:'showers-entrance',gallery:[57,58]},
  {id:'cabin-one',name:'Tiny Cabin #1',at:[.533,.48],end:[.618,.492],
   intro:'Two white chairs flank the front door on the covered porch. The wood-paneled sleeping space opens onto the shared courtyard.',
   photo:13,gallery:[67,25,59,108,3],group:'cabins'},
  {id:'cabin-two',name:'Tiny Cabin #2',at:[.548,.435],end:[.626,.364],
   intro:'A wide window faces the meadow. The entrance is on the side of the cabin, across the shared courtyard from Cabin #1.',
   photo:14,gallery:[65,25,59,36,108,3],group:'cabins'},
  {id:'sebastian',name:'The Sebastian',at:[.612,.594],end:[.554,.609],
   intro:'A covered bar opens onto the deck beside this silver Avion. Steps lead down to a fire ring, and two outdoor tubs look out over the field.',
   photo:54,gallery:[16,5,17,19,18,205,206,56,55],group:'airstreams'},
  {id:'sherman',name:'The Sherman',at:[.655,.636],end:[.608,.793],
   intro:'Look for the silver trailer with the spare tire at the back. A covered sitting area sits between the Sherman and the Argosy.',
   photo:37,ratio:1500/1162,gallery:[605,604,208,59,243,100,103],group:'airstreams'},
  {id:'argosy',name:'The Argosy',at:[.692,.647],end:[.774,.532],
   intro:'A turquoise stripe runs along the cream trailer beside the Sherman. The door opens onto the outer side of the pair.',
   photo:241,ratio:1119/700,gallery:[606,607,243,59,208,38,103],group:'airstreams'},
  {id:'original',name:'The Original Airstream',label:'The Airstream',at:[.836,.742],end:[.798,.83],
   intro:'At the far end of the lane, a raised deck wraps around the silver trailer. Beyond the sunburst railing, steps lead down toward the fire ring.',
   photo:1,gallery:[501,47,502,48,503,10,32,33,49,12,34,52],group:'airstreams'},
  {id:'creek',name:'Huzzah Creek Access',label:'To Huzzah Creek',at:[.137,.659],end:[.152,.793],near:true,
   intro:'The private access is up the road from the farm. A wooded path leads down to the gravel bar on Huzzah Creek.',
   photo:6,art:'creek-bar',ratio:1280/1070,gallery:[8,7,29]},
  {id:'mill',name:'Dillard Mill',label:'To Dillard Mill',at:[.352,.211],end:[.236,.206],near:true,
   intro:'A short walk from Pine Valley brings you to the historic red gristmill on Huzzah Creek. The mill sits beyond the farm grounds.',
   photo:4,ratio:1.5,gallery:[106,104,27]}
];
// Keep both earlier chapter links, including the original exterior comparisons.
const groups=[
  {id:'cabins',name:'The Tiny Cabins',art:'cabins',photo:108,ratio:16/9,
   intro:'The cabin on the left has a covered porch. The cabin on the right has a large gable window. Choose one to see inside.',gallery:[67,25,13,14]},
  {id:'airstreams',name:'The Airstreams',art:'airstreams',photo:109,ratio:16/9,
   intro:'From the gravel drive to the edge of the meadow, each trailer has its own spot along the lane.',gallery:[54,37,241,1]}
];
export const farmPhotos = [107,501,2,26,59,25,106,68,104,102,101,100,109,103,27,28,352,31,9,35,6,29,4];
export const stops=[...places,...groups].map(s=>({
 ...inventory[s.id],...s,art:s.art||s.id+'-art',ratio:s.ratio||4/3,
 view:photos[s.photo][1],image:photos[s.photo][0],extras:s.gallery.map(n=>photos[n])
}));
