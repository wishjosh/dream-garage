import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planPops} from '../dist/drift-boost-visuals.mjs';
import {garageGlow} from '../dist/deep-look.mjs';
import {CATALOG} from '../dist/garage-core.mjs';
import {STOCK} from '../dist/race-coupes/customization.mjs';

const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
// A repeatable stand-in for Math.random.
const dice=(seed=7)=>()=>(seed=(seed*16807)%2147483647)/2147483647;

test('an upshift pops only now and then, and never goes quiet for long',()=>{
 const random=dice();let quiet=0,longest=0,seen=0;
 for(let i=0;i<4000;i++){if(planPops(quiet,random).length){seen++;quiet=0;}else longest=Math.max(longest,++quiet);}
 assert.ok(seen/4000>.3&&seen/4000<.5,'share '+seen/4000);
 assert.ok(longest<=5,'longest quiet run '+longest);
});

test('the pops differ: one pipe or both, one or two, and stay smaller than the boost fire',()=>{
 const random=dice(11),plans=[];while(plans.length<400){const pops=planPops(9,random);if(pops.length)plans.push(pops);}
 const firsts=plans.map(p=>p[0]);
 assert.ok(plans.some(p=>p.length===1)&&plans.some(p=>p.length===2));
 assert.ok(firsts.some(p=>!p.left)&&firsts.some(p=>!p.right)&&firsts.some(p=>p.left&&p.right));
 assert.ok(new Set(firsts.map(p=>p.size.toFixed(2))).size>20);
 for(const pop of plans.flat()){assert.ok(pop.size<=.7&&pop.size>0&&pop.hold<.07&&Math.max(pop.left,pop.right)===1);}
});

test('menus take their colours from one theme, and text on every filled button is readable',()=>{
 const theme=read('studies/garage-mech/garage-theme.css'),colour=name=>theme.match(new RegExp('--garage-'+name+': (?:var\\([a-z-]+, )?(#[0-9a-f]{6})'))[1];
 const light=hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
 const contrast=(a,b)=>{const [hi,lo]=[light(a),light(b)].sort((x,y)=>y-x);return (hi+.05)/(lo+.05);};
 for(const [text,ground] of [['on-go','go'],['on-pick','pick'],['ink','mid'],['muted','mid'],['gold','mid'],['pick','mid'],['ink','light'],['ink','panel'],['muted','panel'],['gold','panel']])
  assert.ok(contrast(colour(text),colour(ground))>=4.5,text+' on '+ground+' '+contrast(colour(text),colour(ground)).toFixed(1));
 // The garage light follows the paint; white text stays readable on it whatever the car.
 for(const paint of [...Object.values(STOCK),...CATALOG.filter(item=>item.category==='paint'&&item.color).map(item=>item.color)]){
  const glow=garageGlow(paint);
  assert.ok(contrast(colour('ink'),glow.light)>=4.5,paint);assert.ok(contrast(colour('muted'),glow.mid)>=4.5,paint);
 }
 const [r,g,b]=[1,3,5].map(i=>parseInt(garageGlow('#1d2026').ring.slice(i,i+2),16));
 assert.ok(Math.max(r,g,b)-Math.min(r,g,b)<30,'a black car gets a white light, not a blue one');
 for(const file of ['settings.css','save-transfer.css','result.css','studies/garage-mech/garage-mech.css','studies/garage-mech/part-drawings.mjs'])assert.doesNotMatch(read(file),/--garage-mint|#8ff4d1/);
});

test('the result page holds every part the game fills in',()=>{
 const page=read('index.html'),game=read('game.mjs');
 for(const id of ['flash-rank','flash-time','result-title','result-rank','result-time','result-course-name','record-note','medal-note','order-title','race-order','cup-reward','prize','prize-parts','total-prize','again','result-course','result-menu']){
  assert.ok(page.includes(`id="${id}"`),id);assert.ok(game.includes(`'${id}'`),id);
 }
});
