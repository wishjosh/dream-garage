import {playFinish} from './finish-sound.mjs?v=finish-line-1';

// The crowd files use one logarithmically encoded byte per mono sample.
const levels=Float32Array.from({length:256},(_,i)=>{
 const n=i/127.5-1;
 return Math.sign(n)*(256**Math.abs(n)-1)/255;
});
export function decodeCrowd(context,bytes){
 const buffer=context.createBuffer(1,bytes.length,22050),out=buffer.getChannelData(0);
 for(let i=0;i<out.length;i++)out[i]=levels[bytes[i]];
 return buffer;
}

export function createFinishAudio(sound){
 const clips={},loading=new Set(),attempted=new Set();
 let current=null;
 async function load(name){
  if(loading.has(name)||attempted.has(name)||clips[name])return;
  loading.add(name);attempted.add(name);
  try{
   const response=await fetch(new URL('./assets/audio/'+name+'.bin?v=finish-line-1',import.meta.url));
   if(!response.ok)return;
   const bytes=new Uint8Array(await response.arrayBuffer());
   if(bytes.length>=22050*3&&sound.context)clips[name]=decodeCrowd(sound.context,bytes);
  }catch{/* The instruments can play on their own. */}
  finally{loading.delete(name);}
 }
 function preload(newRace=false){
  if(newRace)attempted.clear();
  if(sound.enabled&&sound.context)for(const name of ['cheer','applause','small'])void load(name);
 }
 function fade(seconds=.15){
  if(!current)return;
  const {voice,timer}=current;current=null;
  clearTimeout(timer);voice.fade(seconds);setTimeout(()=>voice.stop(),seconds*1000);
 }
 function play(kind){
  fade();
  if(!sound.enabled)return;
  if(kind==='winBright'){void sound.unlock();preload();}
  const ctx=sound.context;
  if(!ctx)return;
  try{
   const voice=playFinish(ctx,ctx.destination,kind,clips);
   const timer=setTimeout(()=>{voice.stop();current=null;},voice.duration*1000+100);
   current={voice,timer};
   return ()=>{if(current?.voice===voice)fade();};
  }catch{/* Audio may have been interrupted on the phone. */}
 }
 return {preload,play,fade};
}
