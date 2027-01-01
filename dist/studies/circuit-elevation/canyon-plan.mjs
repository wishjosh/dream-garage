import {nearestTrack,trackFrame} from '../../race-core.mjs?v=marina-cups-1';
import {START_X} from './terrain.mjs?v=marina-cups-1';
import {PIT_LAYOUTS,campusFacilities} from './layout.mjs';
import {STAND,PARKING} from './spectators.mjs';
import {FACILITY_YARDS} from './facilities.mjs';

// Where the canyon rocks of Speed Ring stand. The scene draws this list and the physics makes a solid body for
// every grounded rock, including rocks reached by driving across the runoff.
//
// Widths and depths of the models in rocks-canyon.glb, in metres.
export const ROCKS=Object.freeze({blocks:{w:14,d:7.4,h:8.4},ledge:{w:30,d:9.8,h:10.7},boulder:{w:4,d:5.1,h:2.4},rubble:{w:6,d:2.9,h:2}});
export const ROAD_CLEAR=13.6,GATES=Object.freeze([946,2128]);
const wobble=s=>{const v=Math.sin(s*12.9898)*43758.5453;return v-Math.floor(v);};
const area=([a,b,c,d],pad)=>({x0:-d-pad,x1:-b+pad,z0:a-START_X-pad,z1:c-START_X+pad});

export function canyonRocks(track){
 const layout=PIT_LAYOUTS.compact,taken=[...campusFacilities(layout).filter(f=>f.id!=='basin'),...FACILITY_YARDS,{box:STAND.apronBox},{box:PARKING.box}].map(f=>area(f.box,4));
 // The pit lane and the ways in from outside.
 taken.push({x0:-2,x1:34,z0:-275,z1:150},{x0:200,x1:460,z0:-470,z1:-448},{x0:90,x1:460,z0:90,z1:222});
 const rocks=[];
 function add(name,s,side,off,{wide=1,tall=wide,deep=wide,turn=0,sink=.6,lift=0,clear=ROAD_CLEAR,solid=true}={}){
  const f=trackFrame(track,s),c=Math.cos(turn),n=Math.sin(turn),vx0=f.rx*side,vz0=f.rz*side;
  const ux=f.tx*c+vx0*n,uz=f.tz*c+vz0*n,vx=vx0*c-f.tx*n,vz=vz0*c-f.tz*n,x=f.x+f.rx*side*off,z=f.z+f.rz*side*off;
  const w=ROCKS[name].w*wide,d=ROCKS[name].d*deep,near=[];
  for(let i=-2;i<=2;i++)for(const j of [0,.5,1]){
   const px=x+ux*w*.45*i/2+vx*d*j,pz=z+uz*w*.45*i/2+vz*d*j;near.push(nearestTrack(track,px,pz).distance);
   if(taken.some(b=>px>b.x0&&px<b.x1&&pz>b.z0&&pz<b.z1))return false;
  }
  const distance=Math.min(...near);
  if(!lift&&distance<clear)return false;
  rocks.push({name,s:f.s,side,off,turn,wide,tall,deep,sink,lift,w,d,distance,x:x+vx*d/2,z:z+vz*d/2,yaw:Math.atan2(ux,uz),height:ROCKS[name].h*tall-sink*tall,solid:solid&&!lift});
  return true;
 }
 // A wall of rock from s0 to s1.
 function wall(s0,s1,side,off,size=1){
  let k=0;
  for(let s=s0;s<s1;s+=15*size,k++){
   const r=wobble(s+side),ease=.72+.28*Math.min(1,Math.min(s-s0,s1-s)/40);
   add('blocks',s,side,off+r*2.5,{wide:size*1.18*ease,tall:size*ease*(1.05+r*.5),deep:size,turn:(r-.5)*.34,sink:.5});
   if(k%2===0)add('ledge',s+8,side,off+7+r*3,{wide:size*.95,tall:size*ease*(1.15+wobble(s+3)*.45),deep:size,turn:(wobble(s+7)-.5)*.3,sink:.4});
   if(k%3===1)add('boulder',s+5,side,off-1.4,{wide:.7+r*.6,turn:r*6,sink:.5});
  }
 }
 // A hill of piled rock standing by itself.
 function hill(s,side,off,size=1){
  const r=wobble(s);
  add('ledge',s,side,off,{wide:size*1.1,tall:size*(1.2+r*.4),deep:size*1.2,turn:(r-.5)*.5});
  add('blocks',s-17*size,side,off+3,{wide:size*1.1,tall:size,deep:size,turn:.35});add('blocks',s+17*size,side,off+2,{wide:size,tall:size*1.1,deep:size,turn:-.3});
  add('blocks',s+3,side,off+9*size,{wide:size*1.7,tall:size*2,deep:size*1.4,turn:r-.5});
 }
 // A gate: two rock towers and a slab lying across them.
 function gate(s){
  for(const side of [1,-1]){
   add('blocks',s+2,side,14.6,{wide:1.02,tall:1.24,deep:1.05,sink:.4});add('ledge',s+4,side,19,{wide:.8,tall:1.35,deep:1.1,turn:side*.12});
   add('blocks',s-15,side,17.5,{wide:.9,tall:.85,deep:1,turn:-.35*side});add('blocks',s+21,side,17,{wide:.95,tall:.95,deep:1,turn:.3*side});
  }
  add('ledge',s-1.5,1,0,{wide:1.42,tall:.62,deep:1.15,turn:-Math.PI/2,sink:0,lift:7.6});
 }
 // Start straight: a long wall far enough away to leave the sky open; the pits face it.
 wall(20,300,-1,24,1.05);
 hill(372,1,34,1);hill(430,1,40,1.2);hill(500,1,30,.9);
 wall(320,560,-1,15.5,.9);
 hill(600,1,26,1);hill(660,1,30,1.15);hill(735,1,27,1);wall(730,800,-1,16,.85);
 // Up to the first gate the rock closes in on both sides.
 wall(806,925,-1,15,.95);wall(870,925,1,19,1);
 for(const s of GATES)gate(s);
 wall(975,1130,1,15.5,1);wall(985,1100,-1,21,1.05);
 // The canyon: rock on both sides through the sweeping bends.
 wall(1130,1330,1,21,1.2);wall(1140,1330,-1,15.2,1.05);
 wall(1345,1560,-1,21,1.25);wall(1345,1560,1,15.2,1.05);
 wall(1575,1660,-1,15.5,.95);wall(1575,1850,1,21,1.2);wall(1690,1840,-1,15.6,.95);
 // It opens on a wide plain with single hills.
 hill(1905,1,40,1.3);hill(1960,-1,46,1.5);hill(2020,1,60,1.8);hill(2070,-1,34,1.1);
 wall(2172,2240,-1,15.5,.9);hill(2200,1,30,1);hill(2262,1,42,1.2);
 wall(2275,2480,-1,15.8,.95);hill(2300,1,27,.95);
 wall(2500,2790,-1,24,1.05);
 return rocks;
}
