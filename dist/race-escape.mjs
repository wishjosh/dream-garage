// The two ways out of trouble: 후진 (held) and 복귀 (one tap). Both stay in place and quiet
// while the race runs, and light up only when the car is stuck or facing the wrong way.
export const ESCAPE=Object.freeze({reverseMax:5.5,slow:1.5,wait:.8});

// Reverse does nothing at speed: a thumb that lands there by mistake must not brake the car.
export function reverseAnswers(player){return (player?.forwardSpeed||0)<=ESCAPE.reverseMax;}

export function createEscape(){
 let since=null,moved=false,last=0;
 return({player,racing,wrongWay=false,time})=>{
  if(time<last){since=null;moved=false;}
  last=time;
  const speed=Math.abs(player.speed)||0,backing=player.forwardSpeed<-.25;
  if(speed>5)moved=true;
  // Waiting on the grid is not being stuck.
  if(!racing||!moved||speed>=ESCAPE.slow)since=null;else since??=time;
  const stuck=since!==null&&time-since>=ESCAPE.wait;
  return{
   reverse:!reverseAnswers(player)?'off':racing&&(stuck||backing||wrongWay)?'call':'ready',
   rescue:racing&&(stuck||wrongWay||!!player.missedRoute)?'call':'ready'
  };
 };
}
