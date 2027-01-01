import {seeded} from '../course-scenery.mjs?v=marina-cups-1';
// Small painted surfaces for roadside buildings. Each fills a w x h picture whose bottom edge is the ground.
const mix=(hex,k)=>{const n=parseInt(hex.slice(1),16),f=c=>Math.max(0,Math.min(255,Math.round(k<1?c*k:c+(255-c)*(k-1))));return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`;};
export {mix};
export function weather(ink,w,h,{seed=1,dark=.3,foot=.35}={}){
 // Dirt rising from the ground and a little unevenness, so no wall is one flat colour.
 const g=ink.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(0,0,0,.10)');g.addColorStop(.25,'rgba(0,0,0,0)');g.addColorStop(.72,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(10,8,6,${foot})`);
 ink.fillStyle=g;ink.fillRect(0,0,w,h);
 const r=seeded(seed);
 for(let i=0;i<w*h/900;i++){ink.fillStyle=r()<.6?`rgba(0,0,0,${r()*dark*.35})`:`rgba(255,255,255,${r()*dark*.16})`;const s=3+r()*w*.12;ink.fillRect(r()*w-s/2,r()*h,s,1+r()*s*.5);}
}
export function planks(ink,w,h,colour,{count=12,upright=false,seed=1}={}){
 const r=seeded(seed);
 for(let i=0;i<count;i++){
  ink.fillStyle=mix(colour,.78+r()*.4);
  if(upright)ink.fillRect(i*w/count,0,w/count+1,h);else ink.fillRect(0,i*h/count,w,h/count+1);
  ink.fillStyle='rgba(0,0,0,.45)';
  if(upright)ink.fillRect(i*w/count,0,1.5,h);else ink.fillRect(0,i*h/count,w,1.5);
 }
}
export function bricks(ink,w,h,colour,{rows=22,seed=1,mortar='#3a2f2a'}={}){
 const r=seeded(seed),bh=h/rows,bw=bh*2.6;
 ink.fillStyle=mortar;ink.fillRect(0,0,w,h);
 for(let y=0;y<rows;y++)for(let x=-1;x<w/bw+1;x++){ink.fillStyle=mix(colour,.72+r()*.5);ink.fillRect((x+(y%2)/2)*bw+.6,y*bh+.6,bw-1.2,bh-1.2);}
}
export function stones(ink,w,h,colour,{seed=1,size=20,mortar='#2b2d2c'}={}){
 const r=seeded(seed);ink.fillStyle=mortar;ink.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=size*.62){let x=-r()*size;while(x<w){const s=size*(.7+r()*.9);ink.fillStyle=mix(colour,.65+r()*.6);ink.beginPath();ink.roundRect(x+1,y+1,s-2,size*.62-2,size*.16);ink.fill();x+=s;}}
}
export function shingles(ink,w,h,colour,{rows=14,seed=1}={}){
 const r=seeded(seed),bh=h/rows,bw=bh*1.1;
 for(let y=0;y<rows;y++){for(let x=-1;x<w/bw+1;x++){ink.fillStyle=mix(colour,.7+r()*.45);ink.fillRect((x+(y%2)/2)*bw,y*bh,bw-.8,bh);}
  ink.fillStyle='rgba(0,0,0,.4)';ink.fillRect(0,(y+1)*bh-2,w,2);}
}
export function metal(ink,w,h,colour,{ribs=24}={}){
 for(let i=0;i<ribs;i++){const x=i*w/ribs,g=ink.createLinearGradient(x,0,x+w/ribs,0);g.addColorStop(0,mix(colour,.6));g.addColorStop(.35,mix(colour,1.14));g.addColorStop(.6,mix(colour,.95));g.addColorStop(1,mix(colour,.55));ink.fillStyle=g;ink.fillRect(x,0,w/ribs+1,h);}
}
export function opening(ink,x,y,w,h,{frame='#e9e2d2',glass='#141d24',sky='#5e7686',lit=null,panes=[2,2],sill=true,edge=.07}={}){
 const t=Math.max(2,w*edge);
 ink.fillStyle='rgba(0,0,0,.45)';ink.fillRect(x-t*1.4,y-t*1.2,w+t*2.8,h+t*2.8);
 ink.fillStyle=frame;ink.fillRect(x-t,y-t,w+2*t,h+2*t);
 const g=ink.createLinearGradient(x,y,x+w*.4,y+h);
 if(lit){g.addColorStop(0,lit);g.addColorStop(1,mix('#f7c878',.75));}else{g.addColorStop(0,sky);g.addColorStop(.45,glass);g.addColorStop(1,mix(glass,.7));}
 ink.fillStyle=g;ink.fillRect(x,y,w,h);
 ink.fillStyle=frame;
 for(let i=1;i<panes[0];i++)ink.fillRect(x+i*w/panes[0]-t*.3,y,t*.6,h);
 for(let i=1;i<panes[1];i++)ink.fillRect(x,y+i*h/panes[1]-t*.3,w,t*.6);
 if(sill){ink.fillStyle=mix('#d8d0c0',.9);ink.fillRect(x-t*1.7,y+h+t,w+t*3.4,t*.9);}
}
// A garage door, open enough to show a dark room with a lamp in it.
export function garage(ink,x,y,w,h,{door='#c9cfd1',open=.7,lamp='#ffdca0'}={}){
 ink.fillStyle='#0b0e11';ink.fillRect(x,y,w,h);
 const g=ink.createLinearGradient(0,y,0,y+h);g.addColorStop(0,lamp);g.addColorStop(.35,'rgba(120,84,40,.45)');g.addColorStop(1,'rgba(10,10,12,0)');
 ink.globalAlpha=.6;ink.fillStyle=g;ink.fillRect(x,y,w,h);ink.globalAlpha=1;
 ink.fillStyle='#161a1e';ink.fillRect(x+w*.08,y+h*.55,w*.24,h*.45);ink.fillRect(x+w*.72,y+h*.45,w*.2,h*.55);ink.fillStyle='#8d2f22';ink.fillRect(x+w*.74,y+h*.62,w*.16,h*.38);
 const d=h*(1-open);for(let i=0;i<4;i++){ink.fillStyle=mix(door,.8+i*.06);ink.fillRect(x,y+i*d/4,w,d/4-1);}
}
