import test from 'node:test';
import assert from 'node:assert/strict';

const looks=['wave','haze','flow'];
async function open(search,id){
 const before=Object.getOwnPropertyDescriptor(globalThis,'location');
 Object.defineProperty(globalThis,'location',{value:{search},configurable:true});
 try{return (await import('../dist/marina-city/light-trial.mjs?case='+id)).lightTrial;}
 finally{if(before)Object.defineProperty(globalThis,'location',before);else delete globalThis.location;}
}
test('the ordinary address has every night light on and no comparison buttons',async()=>{
 for(const [i,search] of ['','?course=marina&v=old'].entries()){
  const trial=await open(search,'plain'+i);
  assert.equal(trial.shown,false);
  assert.deepEqual(looks.map(trial.get),[true,true,true]);
 }
});
test('?light= shows the buttons and starts with the lights it names',async()=>{
 for(const [value,want] of [['all',[true,true,true]],['none',[false,false,false]],['wave,flow',[true,false,true]]]){
  const trial=await open('?light='+value,value);
  assert.equal(trial.shown,true);
  assert.deepEqual(looks.map(trial.get),want);
 }
 const trial=await open('?light=none','switch'),seen=[];
 trial.watch('haze',on=>seen.push(on));trial.set('haze',true);trial.set('haze',true);
 assert.deepEqual(seen,[false,true]);
});
