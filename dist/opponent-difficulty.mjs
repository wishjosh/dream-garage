export const LEVELS = {
  rookie: {name:'입문', straight:42, corner:6.6, deceleration:6.4, margin:6, reaction:.47, look:.60, gridPace:[.86,.94,1]},
  club:   {name:'클럽', straight:54, corner:8.9, deceleration:8.8, margin:4, reaction:.32, look:.51, gridPace:[.77,.91,1]},
  pro:    {name:'프로', straight:64, corner:11.2, deceleration:10.8, margin:3, reaction:.24, look:.46, gridPace:[.83,.915,1]},
  master: {name:'마스터', straight:65, corner:11.6, deceleration:11.5, margin:3, reaction:.20, look:.48, gridPace:[.92,.96,1],
    courses:{
      'geometry-rhythm-1':{straight:61.5,corner:10.8},
      'geometry-braking-1':{straight:65.5,corner:11.7},
      'speed-ring-circuit-1':{straight:66,corner:11.2,laneScale:.65},
      'marina-city-1':{straight:65.5,corner:11.7}
    }}
};
// In the boost race a drifting player laps about 4% faster, so the rivals get the same: a stronger car and higher targets.
export const BOOST_RIVALS=Object.freeze({speed:1.04,kit:Object.freeze({force:1.1,maxSpeed:1.04,grip:1.08,brake:1.08})});
export const boostLevel=level=>({...level,straight:level.straight*BOOST_RIVALS.speed,corner:level.corner*BOOST_RIVALS.speed**2,deceleration:level.deceleration*BOOST_RIVALS.speed**2});
export const DEFAULT_LEVEL = 'club';
const preference = 'dream-garage:opponent-difficulty:v1';
export function readDifficulty(){
  try {const value=localStorage.getItem(preference);return Object.hasOwn(LEVELS,value)?value:DEFAULT_LEVEL;}
  catch {return DEFAULT_LEVEL;}
}
export function rememberDifficulty(key){
  if(Object.hasOwn(LEVELS,key))try{localStorage.setItem(preference,key);}catch{}
}
