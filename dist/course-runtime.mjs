import {CIRCUIT_LAYOUT} from './circuit-course.mjs?v=marina-cups-1';
// The only runtime choice; all environments use the same garage, awards and save flow.
export async function loadCourseRuntime(course){
 if(course.city||course.key==='queenstown'){
  const [{RacePhysics},{buildQueenstown}]=await Promise.all([import('./queenstown/physics.mjs?v=songdo-garden-1'),import('./queenstown/scene.mjs?v=songdo-garden-1')]);
  return {description:'Queenstown lakeside hills',createPhysics:(track,racers,rigs,options)=>new RacePhysics(track,racers,rigs,{...options,raceRecovery:true,finishDriveThrough:true}),buildScene:buildQueenstown};
 }
 if(course.key==='marina'){
  const [{RacePhysics},{buildMarinaCity}]=await Promise.all([import('./course-race-physics.mjs?v=songdo-garden-1'),import('./marina-city/scene.mjs?v=songdo-garden-1')]);
  return {description:'Marina-inspired city streets',createPhysics:(track,racers,rigs,options)=>new RacePhysics(track,racers,rigs,{...options,raceRecovery:true,finishDriveThrough:true}),buildScene:buildMarinaCity};
 }
 if(course.key==='circuit'){
  const [{RacePhysics},{buildCampus},{terrainHeight}]=await Promise.all([import('./studies/circuit-elevation/physics.mjs?v=songdo-garden-1'),import('./studies/circuit-elevation/scene.mjs?v=songdo-1'),import('./studies/circuit-elevation/terrain.mjs?v=marina-cups-1')]);
  return {description:'terrain support + planar tyres + positioned collisions',createPhysics:(track,racers,rigs,options)=>new RacePhysics(track,racers,rigs,{...options,...CIRCUIT_LAYOUT,canyon:true,raceRecovery:true,finishDriveThrough:true}),buildScene:async(scene,track,{renderer,look='before'})=>{const campus=await buildCampus(scene,track,{...CIRCUIT_LAYOUT,layoutId:CIRCUIT_LAYOUT.layout,realism:true,renderer,look});return {...campus,tick(){},groundHeight:terrainHeight};}};
 }
 const [{RacePhysics},{buildFlatCircuit}]=await Promise.all([import('./course-race-physics.mjs?v=songdo-garden-1'),import('./flat-circuit-scene.mjs?v=songdo-garden-1')]);
 return {description:'verified planar tyres + cannon-es collisions',createPhysics:(track,racers,rigs,options)=>new RacePhysics(track,racers,rigs,{...options,raceRecovery:true,finishDriveThrough:true}),buildScene:buildFlatCircuit};
}
