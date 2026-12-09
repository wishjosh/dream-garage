import {loadFleet,dressCar as dressRoadCar,steerExterior} from './studies/mixed-city/asset.mjs?v=master-cup-1';
import {dressCar as dressOriginal,disposeDress,buildGarage} from './studies/ferrari-city/asset.mjs?v=master-cup-1';
export {disposeDress,buildGarage,steerExterior};
import {LINEUP,lineupIds} from './lineup-shapes.mjs';
import {itemById} from './garage-core.mjs?v=master-cup-1';
import {loadLineupModel,dressLineup} from './lineup-models.mjs?v=master-cup-1';
export async function loadVehicles({includeCockpitBonnet=true}={}){
 const [fleet,models]=await Promise.all([loadFleet(),Promise.all(lineupIds.map(id=>loadLineupModel(id,{includeCockpitBonnet})))]);
 return {...fleet,...Object.fromEntries(lineupIds.map((id,i)=>[id,models[i]]))};
}
export function dressCar(root,kind,loadout,rig){if(LINEUP[kind])return dressLineup(root,loadout);return kind==='porsche'?dressRoadCar(root,kind,loadout,rig,itemById):dressOriginal(root,kind,loadout,rig);}
function firstRivals(selected){if(LINEUP[selected])return [selected==='rally-hatch'?'muscle-coupe':'rally-hatch','tavaculo','porsche'];return selected==='f2002'?['f2002','f2002','f2002']:selected==='porsche'?['tavaculo','porsche','tavaculo']:['porsche','tavaculo','porsche'];}
export function opponentCars(selected, count=4){
 const trio=firstRivals(selected);
 return Array.from({length:count-1},(_,i)=>trio[i%trio.length]);
}
export function vehicleAppearance(root){let paint=null,rim=null;root?.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(!paint&&(o.name==='body'||m.name==='study-body'||m.name==='CarSurface'||m.name==='Body finish'))paint=m.color.getHexString();if(!rim&&(o.name==='rim_fl'||m.userData.studyRim||m.name==='Wheel finish'))rim=m.color.getHexString();});return{paint,rim};}
