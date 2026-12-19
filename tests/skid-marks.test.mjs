import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {createSkidMarks,MARKS} from '../dist/skid-marks.mjs';
import {markStrength} from '../dist/tyre-feel.mjs';

const car=(id,x,z,more={})=>({id,speed:30,tyreUse:.7,brakeUse:.5,braking:true,wheels:[[1,1.4],[-1,1.4],[1,-1.4],[-1,-1.4]].map(([a,b])=>({position:[x+a,.3,z+b]})),...more});
const ends=(mesh,i)=>{const m=new T.Matrix4();mesh.getMatrixAt(i,m);return [-.5,.5].map(z=>new T.Vector3(0,0,z).applyMatrix4(m));};

test('marks follow one rule: faint under hard braking, dark in a slide, none in easy driving',()=>{
 const r={speed:30,tyreUse:.7,braking:true};
 assert.equal(markStrength({...r,brakeUse:.3}),0,'gentle braking');
 const easy=markStrength({...r,brakeUse:.48}),hard=markStrength({...r,brakeUse:.76}),slide=markStrength({...r,braking:false,brakeUse:0,tyreUse:1.3});
 assert.ok(easy>.1&&hard>easy&&slide>hard);
 assert.equal(markStrength({...r,braking:false,brakeUse:.6}),0);
 assert.equal(markStrength({...r,brakeUse:.76,speed:3}),0,'almost stopped');
 assert.equal(markStrength({...r,brakeUse:.76},{tyres:false}),0,'switched off');
 assert.ok(markStrength({drifting:true},{tyres:false})>0,'a drift still draws');
});

test('every car leaves marks, and a straight one grows as a single strip per wheel',()=>{
 const marks=createSkidMarks({groundHeight:(x,z)=>z*.05});
 for(let i=0;i<4;i++)marks.step(MARKS.every,[car('player',0,i*1.8),car('bot0',4,i*1.8),car('bot1',-4,i*1.8,{braking:false})]);
 assert.deepEqual(marks.stats(),{strips:4,marking:['player','bot0']});
 const [back,front]=ends(marks.mesh,0);
 assert.ok(Math.abs(Math.abs(front.z-back.z)-5.4)<.1,'one strip covers the whole run');
 for(const p of [back,front])assert.ok(Math.abs(p.y-p.z*.05-MARKS.lift)<.01,'it lies along the slope');
 marks.dispose();
});

test('a bend, a jump and a full pool stay tidy',()=>{
 const marks=createSkidMarks({strips:12});
 for(let i=0;i<5;i++)marks.step(MARKS.every,[car('player',i*i*.4,i*2)]);
 assert.equal(marks.stats().strips,8,'a curve uses short strips');
 marks.step(MARKS.every,[car('player',200,200)]);
 assert.equal(marks.stats().strips,8,'no strip across a jump');
 for(let i=0;i<20;i++)marks.step(MARKS.every,[car('player',200+i*i*.4,200+i*.5)]);
 assert.equal(marks.stats().strips,12);
 assert.ok(marks.mesh.instanceMatrix.updateRanges.length<=98);
 marks.lift('player');assert.equal(marks.stats().strips,12,'marks stay after a recovery');
 marks.reset();assert.deepEqual(marks.stats(),{strips:0,marking:[]});
 marks.dispose();
});
