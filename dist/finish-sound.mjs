// Sounds for crossing the finish line. Fanfares are played by the game; the crowd is a
// CC0 recording handed in as decoded buffers. Every place gets something kind.
export const FINISH_SOUNDS=Object.freeze({
 // notes: [start, length, loudness, pitches]; drums and cymbals: [start, loudness].
 win:{notes:[[0,.11,.7,[67,55]],[.13,.11,.7,[67,55]],[.26,.11,.75,[67,55]],[.39,.34,.9,[72,64,55]],[.78,.15,.8,[71,62,55]],[.95,.15,.85,[72,64,57]],[1.12,.3,.95,[74,65,57]],[1.47,1.5,1,[76,72,67,60,48]]],
  drums:[[0,.5],[.39,.8],[1.12,.6],[1.30,.45],[1.47,1]],cymbals:[[1.47,1]],bells:[],
  crowd:[{clip:'cheer',at:.25,gain:.62,duck:1.3},{clip:'applause',at:.9,gain:.4,duck:1}]},
 winBright:{notes:[[0,.13,.75,[74,66,62]],[.22,.09,.65,[74,66,62]],[.33,.2,.85,[78,69,62]],[.62,.13,.8,[76,71,67]],[.84,.09,.7,[76,71,67]],[.95,.2,.9,[79,71,67]],[1.24,.18,.9,[81,73,69,57]],[1.48,1.1,1,[86,78,74,62,50]]],
  drums:[[0,.8],[.33,.5],[.62,.8],[.95,.5],[1.24,.7],[1.36,.5],[1.48,1]],cymbals:[[0,.35],[1.48,.9]],
  bells:[[1.48,86],[1.58,90],[1.68,93],[1.78,98]],
  crowd:[{clip:'cheer',at:.1,gain:.62,duck:1.3},{clip:'applause',at:.9,gain:.4,duck:1}]},
 podium:{notes:[[0,.14,.7,[67,60]],[.18,.14,.75,[72,64]],[.36,1.0,.85,[76,67,60]]],drums:[[.36,.6]],cymbals:[[.36,.35]],bells:[],
  crowd:[{clip:'applause',at:.2,gain:.55,duck:.8}]},
 finish:{notes:[],drums:[],cymbals:[],bells:[[0,72],[.16,76],[.32,79],[.52,84]],crowd:[{clip:'applause',at:.3,gain:.24,duck:0}]},
});
export const finishSoundFor=rank=>rank===1?'win':rank<=3?'podium':'finish';
const hz=note=>440*2**((note-69)/12);
export function playFinish(context,output,kind,clips={}){
 const plan=FINISH_SOUNDS[kind],start=context.currentTime+.04,sources=[];let end=start;
 const master=context.createGain(),band=context.createGain(),crowd=context.createGain(),limiter=context.createDynamicsCompressor();
 limiter.threshold.value=-9;limiter.knee.value=8;limiter.ratio.value=6;limiter.attack.value=.004;limiter.release.value=.18;
 master.gain.value=.52;band.connect(master);crowd.connect(master);master.connect(limiter).connect(output);
 const run=(source,at,stop)=>{source.start(at);source.stop(stop);sources.push(source);end=Math.max(end,stop);};
 const noise=context.createBuffer(1,context.sampleRate,context.sampleRate),data=noise.getChannelData(0);
 for(let i=0,seed=7;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}
 // Brass: three slightly spread saws whose brightness opens with the attack, like a blown note.
 for(const [offset,length,level,pitches] of plan.notes)for(const [voice,note] of pitches.entries()){
  const at=start+offset,stop=at+length,f=hz(note),tone=context.createBiquadFilter(),gain=context.createGain(),peak=level*(voice?.052:.085);
  tone.type='lowpass';tone.Q.value=.9;tone.frequency.setValueAtTime(f*1.4,at);tone.frequency.linearRampToValueAtTime(Math.min(6800,f*(4+3.4*level)),at+.05);tone.frequency.setTargetAtTime(Math.min(5200,f*4),at+.07,.16);
  gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(peak,at+.022);gain.gain.setTargetAtTime(peak*.78,at+.04,.09);
  gain.gain.setTargetAtTime(0,stop,length>.6?.14:.035);tone.connect(gain).connect(band);
  for(const spread of [-6,0,7]){
   const saw=context.createOscillator();saw.type='sawtooth';saw.frequency.value=f;
   saw.detune.setValueAtTime(spread-35,at);saw.detune.linearRampToValueAtTime(spread,at+.035);saw.connect(tone);
   run(saw,at,stop+(length>.6?.8:.25));
  }
 }
 for(const [offset,level] of plan.drums){
  const at=start+offset,skin=context.createOscillator(),body=context.createGain();
  skin.type='sine';skin.frequency.setValueAtTime(136,at);skin.frequency.exponentialRampToValueAtTime(92,at+.16);
  body.gain.setValueAtTime(0,at);body.gain.linearRampToValueAtTime(.14*level,at+.045);body.gain.setTargetAtTime(0,at+.06,.15);skin.connect(body).connect(band);run(skin,at,at+1.2);
 }
 for(const [offset,level] of plan.cymbals){
  const at=start+offset,crash=context.createBufferSource(),tone=context.createBiquadFilter(),gain=context.createGain();
  crash.buffer=noise;crash.loop=true;tone.type='highpass';tone.frequency.value=5200;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.13*level,at+.006);gain.gain.setTargetAtTime(0,at+.03,.42);
  crash.connect(tone).connect(gain).connect(band);run(crash,at,at+2.4);
 }
 for(const [offset,note] of plan.bells)for(const [ratio,level,fade] of [[1,.13,.36],[2.76,.045,.14],[5.4,.018,.06]]){
  const at=start+offset,bell=context.createOscillator(),gain=context.createGain();
  bell.frequency.value=hz(note)*ratio;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(level,at+.004);gain.gain.setTargetAtTime(0,at+.006,fade);
  bell.connect(gain).connect(band);run(bell,at,at+fade*6);
 }
 for(const {clip,at:offset,gain:level,duck} of plan.crowd){
  const buffer=clips[clip];if(!buffer)continue;
  const at=start+offset,source=context.createBufferSource(),gain=context.createGain(),last=at+buffer.duration;
  // The crowd stays under the fanfare, then takes over when the last note rings.
  source.buffer=buffer;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(level*(duck?.5:1),at+.18);
  if(duck){gain.gain.setValueAtTime(level*.5,at+duck);gain.gain.linearRampToValueAtTime(level,at+duck+.7);}
  gain.gain.setValueAtTime(level,last-1.2);gain.gain.linearRampToValueAtTime(0,last-.02);
  source.connect(gain).connect(crowd);run(source,at,last);
 }
 return {duration:end-context.currentTime,fade(seconds){
  master.gain.setTargetAtTime(0,context.currentTime,seconds/5);
 },stop(){for(const source of sources)try{source.stop();}catch{}master.disconnect();limiter.disconnect();}};
}
