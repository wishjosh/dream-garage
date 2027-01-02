export const layers={
 songdo:()=>import('./songdoBay.mjs?v=world-cups-1').then(m=>m.default),
 marina:()=>import('./singapore.mjs?v=world-cups-1').then(m=>m.default),
 tour:()=>import('./utrecht.mjs?v=world-cups-1').then(m=>m.default),
 rhythm:()=>import('./innsbruck.mjs?v=world-cups-1').then(m=>m.default),
 circuit:()=>import('./vegas.mjs?v=world-cups-1').then(m=>m.default),
 vancouver:()=>import('./vancouver.mjs?v=world-cups-1').then(m=>m.default),
 park:()=>import('./rio.mjs?v=world-cups-1').then(m=>m.default),
 valparaiso:()=>import('./valparaiso.mjs?v=world-cups-1').then(m=>m.default),
 braking:()=>import('./capeTown.mjs?v=world-cups-1').then(m=>m.default),
 marrakech:()=>import('./marrakech.mjs?v=world-cups-1').then(m=>m.default),
 sydney:()=>import('./sydney.mjs?v=world-cups-1').then(m=>m.default)
};
