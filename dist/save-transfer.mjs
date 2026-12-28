import {HYPER_ORDER_KEY,HYPERCAR_KEY,SUPERCAR_KEY,normalizedExtension,readOutfit} from './race-coupes/save.mjs?v=speed-ring-verge-1';
import {STYLE_OPTIONS,STYLE_PRICES} from './race-coupes/style-options.mjs?v=speed-ring-verge-1';
import {COURSE_IDS} from './race-course-ids.mjs?v=course-tour-1';
import {CARS,CATEGORIES,CATALOG,DEFAULT_LOADOUT,normalizeSave,itemById} from './garage-core.mjs?v=speed-ring-verge-1';
import {normalizeRaceView} from './race-views.mjs?v=exterior-views-1';

import {CUPS, normalizeCups} from './race-cups.mjs?v=speed-ring-verge-1';
import {normalizeMedals} from './course-medals.mjs?v=speed-ring-verge-1';

// v2 starts with the December 2026 prize and price tables. The v1 record stays in the browser untouched.
export const SAVE_KEY='hojin-city-gp:save:v2';
export const BACKUP_KEY='hojin-city-gp:save:before-import:v2';
const PREVIOUS_KEY='hojin-city-gp:save:v1',FORMAT=3;
export const MAX_TRANSFER_BYTES=128*1024;
const APP='dream-garage-save',BACKUP_APP='dream-garage-before-import';

const SAVE_FIELDS=['version','coins','best','car','view','assist','auto','owned','garage','races'];
const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
const error=(code,message)=>Object.assign(new Error(message),{code});
function invalid(message='저장 파일의 내용이 올바르지 않아요. 원래 게임에서 다시 내려받아 주세요.'){
 throw error('invalid_save',message);
}
function shape(value,allowed,required=allowed){
 if(!value||typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value)))invalid();
 if(Object.keys(value).some(key=>!allowed.includes(key))||required.some(key=>!own(value,key)))invalid();
}
function integer(value,max=Number.MAX_SAFE_INTEGER){return Number.isSafeInteger(value)&&value>=0&&value<=max;}
function checkSave(value,legacy=false){
 shape(value,[...SAVE_FIELDS,'courseBest','medals','cups'],legacy?['version']:SAVE_FIELDS);
 if(value.version!==1)throw error('unsupported_version','이 저장 버전은 아직 불러올 수 없어요. 게임을 새로고침해 주세요.');
 if(own(value,'coins')&&!integer(value.coins,1e9))invalid();
 if(own(value,'races')&&!integer(value.races))invalid();
 if(own(value,'car')&&(typeof value.car!=='string'||!value.car))invalid();
 for(const key of ['assist','auto'])if(own(value,key)&&typeof value[key]!=='boolean')invalid();
 if(own(value,'best')){
  shape(value.best,CARS,[]);
  for(const time of Object.values(value.best))if(typeof time!=='number'||!Number.isFinite(time)||time<0)invalid();
 }
 if(own(value,'courseBest')){shape(value.courseBest,COURSE_IDS,[]);for(const times of Object.values(value.courseBest)){shape(times,CARS,[]);for(const time of Object.values(times))if(typeof time!=='number'||!Number.isFinite(time)||time<0)invalid();}}
 const owned=new Set(CATALOG.filter(item=>item.price===0).map(item=>item.id));
 if(own(value,'owned')){
  if(!Array.isArray(value.owned)||value.owned.length>CATALOG.length||new Set(value.owned).size!==value.owned.length)invalid();
  for(const id of value.owned){if(typeof id!=='string'||!itemById(id))invalid();owned.add(id);}
  if(!legacy&&CATALOG.some(item=>item.price===0&&!value.owned.includes(item.id)))invalid();
 }
 if(own(value,'garage')){
  shape(value.garage,CARS,legacy?[]:['tavaculo','f2002']);
  // Older exports omit vehicles that had not shipped. Referenced slots must exist.
  if(!legacy)for(const car of CARS){
   if(!own(value.garage,car)&&(value.car===car||own(value.best,car)||Object.values(value.courseBest||{}).some(times=>own(times,car))))invalid();
  }
  for(const car of Object.keys(value.garage)){
   const loadout=value.garage[car];shape(loadout,Object.keys(CATEGORIES),legacy?[]:Object.keys(CATEGORIES));
   for(const [category,id] of Object.entries(loadout))if(typeof id!=='string'||!owned.has(id)||itemById(id)?.category!==category)invalid();
  }
 }
}
export function validateSave(value){
 checkSave(value);
 const cups=normalizeCups(value.cups);
 const owned=[...new Set([...value.owned,...CUPS.filter(cup=>cup.reward&&cups.won.includes(cup.id)).map(cup=>cup.reward)])];
 return normalizedExtension({version:1,...(value.courseBest?{courseBest:JSON.parse(JSON.stringify(value.courseBest))}:{}),medals:normalizeMedals(value.medals,value.courseBest),cups,coins:value.coins,best:{...value.best},car:CARS.includes(value.car)?value.car:CARS[0],view:normalizeRaceView(value.view),assist:value.assist,auto:value.auto,owned,garage:Object.fromEntries(CARS.map(car=>[car,{...(value.garage[car]||DEFAULT_LOADOUT)}])),races:value.races},value);
}
function storedSave(value){checkSave(value,true);return validateSave(normalizedExtension(normalizeSave(value),value));}
function timestamp(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value)invalid();
 return value;
}
function parsedJSON(text){
 if(typeof text!=='string')throw error('invalid_file','JSON 저장 파일을 선택해 주세요.');
 if(new TextEncoder().encode(text).length>MAX_TRANSFER_BYTES)throw error('too_large','파일이 너무 커요. 드림 개러지에서 내려받은 저장 파일을 골라 주세요.');
 try{return JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw error('invalid_json','파일을 읽을 수 없어요. 드림 개러지의 JSON 저장 파일을 골라 주세요.');}
}
export function summarizeSave(value){
 const save=validateSave(value);
 return {courseBest:save.courseBest||{},medals:save.medals,cups:save.cups,coins:save.coins,races:save.races,paidOwned:save.owned.map(itemById).filter(item=>item.price>0).map(({id,name,category})=>({id,name,category})),garage:save.garage,best:save.best,car:save.car,view:save.view,assist:save.assist,auto:save.auto};
}
export function createTransfer(value,{exportedAt=new Date().toISOString()}={}){
 const text=JSON.stringify({app:APP,formatVersion:FORMAT,exportedAt:timestamp(exportedAt),save:validateSave(value)},null,2);
 if(new TextEncoder().encode(text).length>MAX_TRANSFER_BYTES)throw error('too_large','저장 내용이 너무 커서 파일로 만들 수 없어요.');
 return text;
}
export function parseTransfer(text){
 const envelope=parsedJSON(text);
 if(!envelope||typeof envelope!=='object'||Array.isArray(envelope)||envelope.app!==APP)throw error('wrong_game','드림 개러지에서 내려받은 저장 파일이 아니에요.');
 if(envelope.formatVersion===1)throw error('old_economy','상금과 가격을 새로 정하기 전에 내려받은 파일이라 불러올 수 없어요.');
 if(envelope.formatVersion!==2 && envelope.formatVersion!==FORMAT)throw error('unsupported_version','이 저장 파일 버전은 아직 지원하지 않아요. 게임을 새로고침해 주세요.');
 shape(envelope,['app','formatVersion','exportedAt','save']);
 const save=validateSave(envelope.save);
 return {save,exportedAt:timestamp(envelope.exportedAt),summary:summarizeSave(save)};
}
function read(storage,key){
 try{const value=storage.getItem(key);if(value!==null&&typeof value!=='string')throw Error();return value;}
 catch{throw error('storage_read','이 브라우저의 저장 기록을 읽을 수 없어요. 다른 기록으로 덮어쓰지 않았어요.');}
}
function snapshot(raw,settings){
 if(raw===null){const save={...normalizeSave(null),...settings};return {raw,save,summary:summarizeSave(save),invalid:false};}
 try{const save=storedSave(JSON.parse(raw));return {raw,save,summary:summarizeSave(save),invalid:false};}
 catch{return {raw,save:null,summary:null,invalid:true};}
}
// A first visit after the reset keeps only how the player likes to drive.
function previousSettings(storage){
 try{const old=JSON.parse(storage.getItem(PREVIOUS_KEY));return {view:normalizeRaceView(old.view),assist:old.assist!==false,auto:!!old.auto};}
 catch{return {};}
}
// The two-car release rewrites garageCoupes on startup. Keep the paid slots
// separately, tied to the progress of this local save, never to a transfer.
const RECEIPT_KEY='hojin-city-gp:purchased-cars:v2';
function progressKey(save){
 return JSON.stringify([save.coins,save.races,save.owned,save.cups.won,save.cups.runs]);
}
// a41d010 understands the nine garages, but removes new cups and fields on
// startup. Only medals and wins can survive further racing or purchases.
const TOUR_KEY='hojin-city-gp:tournaments:v1';
function cupSubset(cups,restricted){
 const ids=CUPS.filter(c=>!!c.tournament===restricted).map(c=>c.id);
 return {won:cups.won.filter(id=>ids.includes(id)),
  runs:Object.fromEntries(Object.entries(cups.runs).filter(([id])=>ids.includes(id)))};
}
function tourProgress(save){
 return progressKey({...save,cups:cupSubset(save.cups,false)});
}
// Old releases also replace this backup on reset/import, but not on a race.
// The current release rewrites the local receipt on restore as well.
function backupInfo(storage){
 return JSON.parse(storage.getItem(BACKUP_KEY));
}
// A restore in the public release reuses the backup without changing its date.
// Continued play can improve an existing time, but cannot erase it or make it worse.
function keepsTimes(times,previous){
 return Object.entries(previous??{}).every(([course,records])=>
  Object.entries(records).every(([car,time])=>times[course]?.[car]<=time));
}
function mergeMedals(current,previous){
 for(const [id,level] of Object.entries(normalizeMedals(previous))){
  current[id]=Math.max(current[id]??0,level);
 }
}
function rememberTours(storage,save){
 try{
  const ext=save.cups.garageCoupes;
  const previous=storage.getItem(TOUR_KEY);
  if(!ext?.lastCars){
   if(previous!==null)storage.removeItem(TOUR_KEY);
   return;
  }
  const backup=backupInfo(storage);
  const raw=JSON.stringify({progress:tourProgress(save),lastCars:ext.lastCars,
   backup:backup?.createdAt??null,times:backup?ext.courseBest:undefined,races:save.races,medals:save.medals,
   tourMedals:ext.tourMedals,cups:cupSubset(save.cups,true),car:ext.car,
   lookVersion:ext.lookVersion,livery:ext.livery});
  if(previous!==raw)storage.setItem(TOUR_KEY,raw);
 }catch{}
}
function recoverTours(storage,current){
 try{
  const save=current.save,ext=save?.cups.garageCoupes;
  const raw=JSON.parse(current.raw)?.cups?.garageCoupes;
  if(!ext || !raw || (raw.lastCars && raw.lookVersion===1))return current;
  const saved=JSON.parse(storage.getItem(TOUR_KEY));
  if(!saved || (raw.lastCars && saved.lookVersion!==1))return current;
  const backup=backupInfo(storage),progress=tourProgress(save),same=saved.progress===progress;
  if(own(saved,'backup') && saved.backup!==(backup?.createdAt??null))return current;
  if(!keepsTimes(ext.courseBest,saved.times))return current;
  if(!same){
   if(raw.lastCars || !integer(saved.races) || save.races<saved.races)return current;
   if(backup?.raw){
    const prior=snapshot(backup.raw).save;
    if(prior && tourProgress(prior)===progress && keepsTimes(prior.cups.garageCoupes?.courseBest??{},ext.courseBest))return current;
   }
  }
  const copy=structuredClone(save),cups=copy.cups;
  if(!raw.lastCars){
   const previous=cupSubset(normalizeCups(saved.cups),true);
   cups.won=[...new Set([...cups.won,...previous.won])];
   mergeMedals(copy.medals,saved.medals);
   for(const [group,medals] of Object.entries(cups.garageCoupes.tourMedals)){
    mergeMedals(medals,saved.tourMedals?.[group]);
   }
   if(same){
    cups.runs={...previous.runs,...cups.runs};
    cups.garageCoupes.lastCars=saved.lastCars;
    // The old build drops the newly free starter from its selection.
    if(saved.car==='hatch-r' && ext.car==='coupe-c')cups.garageCoupes.car=saved.car;
   }
  }
  // Older builds discard the migration flag and substitute 07 for an empty
  // number on the original pair. Keep a deliberately reselected old outfit.
  if(same && raw.lookVersion!==1 && saved.lookVersion===1){
   for(const [id,look] of Object.entries(saved.livery)){
    const rewritten={...look};
    if((id==='coupe-c'||id==='coupe-d') && look.number===null)rewritten.number=7;
    const fromDisk=raw.livery?.[id];
    if(fromDisk && Object.keys(rewritten).every(key=>fromDisk[key]===rewritten[key])){
     cups.garageCoupes.livery[id]=look;
    }
   }
  }
  const restored=validateSave(copy);
  return {...current,save:restored,summary:summarizeSave(restored),recovered:true};
 }catch{return current;}
}
// 95a168d rewrites both garageCoupes and the tournament receipt. Use a
// separate local receipt that can restore condition only, never a wallet or car.
const CONDITION_KEY='hojin-city-gp:condition:v1';
function rememberConditions(storage,save){
 try{
  const ext=save.cups.garageCoupes;
  if(!ext?.conditions){
   if(storage.getItem(CONDITION_KEY)!==null)storage.removeItem(CONDITION_KEY);
   return;
  }
  const data=JSON.stringify({conditions:ext.conditions,races:save.races,times:ext.courseBest,progress:progressKey(save),
   backup:backupInfo(storage)?.createdAt??null});
  if(storage.getItem(CONDITION_KEY)!==data)storage.setItem(CONDITION_KEY,data);
 }catch{} // A failed spare write must not block the main save.
}
function recoverConditions(storage,current){
 try{
  const save=current.save,ext=save?.cups.garageCoupes;
  if(!ext || own(JSON.parse(current.raw).cups.garageCoupes,'conditions'))return current;
  const saved=JSON.parse(storage.getItem(CONDITION_KEY)),backup=backupInfo(storage);
  if(!saved?.conditions || saved.backup!==(backup?.createdAt??null) ||
    !integer(saved.races) || saved.races>save.races || !keepsTimes(ext.courseBest,saved.times))return current;
  if(backup?.raw && saved.progress!==progressKey(save)){
   const prior=snapshot(backup.raw).save;
   if(prior && progressKey(prior)===progressKey(save) &&
      keepsTimes(prior.cups.garageCoupes?.courseBest??{},ext.courseBest))return current;
  }
  const copy=structuredClone(save);
  copy.cups.garageCoupes.conditions=saved.conditions;
  const restored=validateSave(copy);
  return {...current,save:restored,summary:summarizeSave(restored),recovered:true};
 }catch{return current;}
}
// d6e2155 keeps the wallet but drops style parts it does not know. A phone can
// still open that cached build for minutes after an update, so the paid parts
// also live in a record that only builds with style parts write.
const STYLE_KEY='hojin-city-gp:style-parts:v1';
const STYLE_KEYS=Object.entries(STYLE_PRICES).flatMap(([group,prices])=>Object.keys(prices).map(id=>group+':'+id));
function rememberStyles(storage,save){
 try{
  const ext=save?.cups?.garageCoupes,keys=STYLE_KEYS.filter(key=>ext?.unlocked.includes(key));
  if(!keys.length){
   if(storage.getItem(STYLE_KEY)!==null)storage.removeItem(STYLE_KEY);
   return;
  }
  const worn=Object.fromEntries(Object.entries(ext.livery).map(([car,look])=>[car,
   Object.fromEntries(Object.keys(STYLE_OPTIONS).filter(group=>own(look,group)).map(group=>[group,look[group]]))]));
  const data=JSON.stringify({keys,worn,races:save.races,backup:backupInfo(storage)?.createdAt??null});
  if(storage.getItem(STYLE_KEY)!==data)storage.setItem(STYLE_KEY,data);
 }catch{} // A failed spare write must not block the main save.
}
function recoverStyles(storage,current){
 try{
  const save=current.save,raw=current.raw&&JSON.parse(current.raw).cups?.garageCoupes;
  if(!save?.cups.garageCoupes||!Array.isArray(raw?.unlocked))return current;
  const saved=JSON.parse(storage.getItem(STYLE_KEY));
  const lost=STYLE_KEYS.filter(key=>saved?.keys?.includes(key)&&!raw.unlocked.includes(key));
  // Importing, restoring or starting over moves the backup or the race count.
  if(!lost.length||saved.backup!==(backupInfo(storage)?.createdAt??null)||!integer(saved.races)||saved.races>save.races)return current;
  const copy=structuredClone(save),ext=copy.cups.garageCoupes;
  ext.unlocked=[...ext.unlocked,...lost];
  for(const [car,look] of Object.entries(ext.livery))for(const group of Object.keys(STYLE_OPTIONS)){
   if(own(saved.worn?.[car]??{},group)&&!own(raw.livery?.[car]??{},group))look[group]=saved.worn[car][group];
  }
  const restored=validateSave(copy);
  return {...current,save:restored,summary:summarizeSave(restored),recovered:true};
 }catch{return current;}
}
function rememberCars(storage,save){
 rememberConditions(storage,save);
 rememberTours(storage,save);
 rememberStyles(storage,save);
 try{
  const ext=save?.cups?.garageCoupes;
  const cars=ext?.unlocked.filter(key=>key.startsWith('car:')).map(key=>key.slice(4))??[];
  const previous=storage.getItem(RECEIPT_KEY);
  const hyperOrder=ext?.unlocked.includes(HYPER_ORDER_KEY);
  if(!cars.length){
   if(previous!==null)storage.removeItem(RECEIPT_KEY);
   return;
  }
  const paid=slots=>Object.fromEntries(cars.map(id=>[id,slots[id]]));
  const receipt=JSON.stringify({progress:progressKey(save),car:ext.car,lookVersion:ext.lookVersion,hyperOrder,
   hypercarOwned:ext.unlocked.includes(HYPERCAR_KEY),hyperRefundPending:ext.hyperRefundPending,
   garage:paid(ext.garage),livery:paid(ext.livery),
   courseBest:Object.fromEntries(Object.entries(ext.courseBest).map(([course,times])=>[course,paid(times)]))});
  if(previous!==receipt)storage.setItem(RECEIPT_KEY,receipt);
 }catch{} // Optional storage must never block the primary save.
}
function recoverCars(storage,current){
 const save=current.save;
 if(!current.raw||!save)return current;
 try{
  const oldExt=JSON.parse(current.raw).cups?.garageCoupes,old=oldExt?.garage;
  if(!old?.['coupe-c']||!old['coupe-d']||Object.keys(old).length!==2)return current;
  const receipt=JSON.parse(storage.getItem(RECEIPT_KEY));
  if(!receipt||receipt.progress!==progressKey(save))return current;
  const copy=structuredClone(save),ext=copy.cups.garageCoupes;
  if(receipt.hyperOrder && !oldExt.unlocked?.includes(HYPER_ORDER_KEY)){
   if(!receipt.hypercarOwned)ext.unlocked=ext.unlocked.filter(key=>key!==HYPERCAR_KEY);
   if(receipt.hyperRefundPending)ext.hyperRefundPending=true;
  }else if(!receipt.hyperOrder && own(receipt.garage,'coupe-p') && !oldExt.unlocked?.includes(SUPERCAR_KEY)){
   // The two-car rewrite dropped the purchase before the order change ran.
   ext.unlocked=ext.unlocked.filter(key=>key!==HYPER_ORDER_KEY);
  }
  for(const id of Object.keys(receipt.garage)){
   if(!own(ext.garage,id)||own(old,id))continue;
   ext.unlocked.push('car:'+id);
   ext.garage[id]=receipt.garage[id];
   ext.livery[id]=readOutfit(receipt,id,ext.garage[id],ext.unlocked);
   for(const [course,times] of Object.entries(receipt.courseBest)){
    if(own(ext.courseBest,course)&&own(times,id))ext.courseBest[course][id]=times[id];
   }
   if(receipt.car===id)ext.car=id;
  }
  const restored=validateSave(copy);
  return {...current,save:restored,summary:summarizeSave(restored),recovered:true};
 }catch{return current;}
}
export function readSnapshot(storage){
 const raw=read(storage,SAVE_KEY);
 return recoverStyles(storage,recoverConditions(storage,recoverTours(storage,recoverCars(storage,snapshot(raw,raw===null?previousSettings(storage):undefined)))));
}
export function prepareImport(storage,text){
 const parsed=parseTransfer(text),current=readSnapshot(storage);
 return {kind:'import',expectedRaw:current.raw,current,incoming:parsed.summary,save:parsed.save,exportedAt:parsed.exportedAt};
}
// Starting over is an import of an untouched save, so it makes the same backup first. How the player likes to drive stays.
export function prepareReset(storage){
 const current=readSnapshot(storage),{view,assist,auto}=current.save??normalizeSave(null);
 const save=validateSave({...normalizeSave(null),view,assist,auto});
 return {kind:'import',expectedRaw:current.raw,current,incoming:summarizeSave(save),save};
}
// Without anything earned there is nothing to reset, and an empty save must never replace the one kept backup.
export function hasProgress(save){
 return save.coins>0||save.races>0||save.owned.some(id=>itemById(id).price>0||itemById(id).cup)||
  !!save.cups.garageCoupes?.unlocked?.some(key=>key!==HYPER_ORDER_KEY && key!==SUPERCAR_KEY);
}
function writeExact(storage,key,raw){
 if(raw===null)storage.removeItem(key);else storage.setItem(key,raw);
 if(storage.getItem(key)!==raw)throw Error('Storage verification failed');
}
export function writeLiveSave(storage,expectedRaw,save){
 if(read(storage,SAVE_KEY)!==expectedRaw)throw error('save_changed','다른 탭에서 기록이 바뀌었어요. 이 탭을 다시 열어 주세요.');
 const raw=JSON.stringify(save);
 if(raw!==expectedRaw)writeExact(storage,SAVE_KEY,raw);
 rememberCars(storage,save);
 return raw;
}
function rollback(storage,key,raw){
 try{if(storage.getItem(key)===raw)return true;}catch{}
 try{writeExact(storage,key,raw);return true;}catch{return false;}
}
function equalityKey(save){
 const {garageCoupes,...cups}=save.cups;
 // Reading the same old file must not re-arm an already-displayed notice.
 const extension=garageCoupes&&{...garageCoupes,hyperRefundPending:undefined};
 return JSON.stringify([COURSE_IDS.map(id=>CARS.map(car=>save.courseBest?.[id]?.[car]??null)),save.medals,cups,extension,save.coins,save.races,save.car,save.view,save.assist,save.auto,[...save.owned].sort(),CARS.map(car=>save.best[car]??null),CARS.map(car=>Object.keys(CATEGORIES).map(category=>save.garage[car][category]))]);
}
function unchanged(raw,save){
 const current=snapshot(raw);return !current.invalid&&equalityKey(current.save)===equalityKey(save);
}
function checkExpected(storage,prepared,kind){
 if(!prepared||prepared.kind!==kind||!(typeof prepared.expectedRaw==='string'||prepared.expectedRaw===null))throw error('preview_required','먼저 가져올 기록의 내용을 확인해 주세요.');
 if(read(storage,SAVE_KEY)!==prepared.expectedRaw)throw error('save_changed','미리보기 뒤에 현재 기록이 바뀌었어요. 파일을 다시 골라 내용을 확인해 주세요.');
}
export function applyImport(storage,prepared){
 checkExpected(storage,prepared,'import');
 const save=validateSave(prepared.save);
 if(!prepared.current?.recovered&&unchanged(prepared.expectedRaw,save)){
  const current=prepared.current.save;
  rememberCars(storage,current);
  return {save:current,unchanged:true};
 }
 const previousBackup=read(storage,BACKUP_KEY);
 const backup=JSON.stringify({app:BACKUP_APP,formatVersion:1,createdAt:new Date().toISOString(),raw:prepared.current?.recovered?JSON.stringify(prepared.current.save):prepared.expectedRaw});
 try{writeExact(storage,BACKUP_KEY,backup);}catch{
  rollback(storage,BACKUP_KEY,previousBackup);
  throw error('backup_failed','현재 기록의 백업을 만들지 못해 가져오기를 중단했어요. 현재 기록은 바꾸지 않았어요.');
 }
 // Recheck after backup creation to avoid replacing a record changed since preview.
 if(read(storage,SAVE_KEY)!==prepared.expectedRaw){
  rollback(storage,BACKUP_KEY,previousBackup);
  throw error('save_changed','현재 기록이 바뀌었어요. 파일을 다시 골라 내용을 확인해 주세요.');
 }
 try{writeExact(storage,SAVE_KEY,JSON.stringify(save));}
 catch{
  const restored=rollback(storage,SAVE_KEY,prepared.expectedRaw);
  if(restored)rollback(storage,BACKUP_KEY,previousBackup);
  throw error(restored?'save_failed':'recovery_required',restored?'기록을 저장하지 못해 가져오기를 취소했어요. 원래 기록을 유지했어요.':'기록 저장을 마치지 못했어요. 가져오기 전 원문은 이 브라우저의 별도 백업에 보관했어요.');
 }
 rememberCars(storage,save);
 return {save,unchanged:false};
}
function parseBackup(raw){
 if(raw===null)throw error('no_backup','이 브라우저에는 가져오기 전 백업이 없어요.');
 let backup;try{backup=JSON.parse(raw);}catch{throw error('invalid_backup','백업 내용을 안전하게 읽을 수 없어 복원하지 않았어요.');}
 try{
  shape(backup,['app','formatVersion','createdAt','raw']);
  if(backup.app!==BACKUP_APP||backup.formatVersion!==1||!(typeof backup.raw==='string'||backup.raw===null))invalid();
  timestamp(backup.createdAt);
 }catch{throw error('invalid_backup','백업 내용을 안전하게 읽을 수 없어 복원하지 않았어요.');}
 const restored=snapshot(backup.raw);
 if(restored.invalid)throw error('invalid_backup','가져오기 전 원문은 보관되어 있지만 내용이 손상되어 자동 복원할 수 없어요. 백업은 지우지 않았어요.');
 return {...backup,save:restored.save};
}
export function prepareRestore(storage){
 const backupRaw=read(storage,BACKUP_KEY),backup=parseBackup(backupRaw),current=readSnapshot(storage);
 return {kind:'restore',expectedRaw:current.raw,current,incoming:summarizeSave(backup.save),save:backup.save,backupRaw,restoreRaw:backup.raw,createdAt:backup.createdAt};
}
export function applyRestore(storage,prepared){
 checkExpected(storage,prepared,'restore');
 if(typeof prepared.backupRaw!=='string'||read(storage,BACKUP_KEY)!==prepared.backupRaw)throw error('backup_changed','백업이 바뀌었어요. 복원할 내용을 다시 확인해 주세요.');
 const backup=parseBackup(prepared.backupRaw);
 if(prepared.expectedRaw===backup.raw||(!prepared.current?.recovered&&unchanged(prepared.expectedRaw,backup.save))){
  const current=prepared.current.save;
  rememberCars(storage,current);
  return {save:current,unchanged:true};
 }
 // Write a normalized coupe snapshot atomically with its converted wallet.
 const oldExtension=backup.raw && JSON.parse(backup.raw).cups?.garageCoupes;
 const oldKeys=oldExtension?.unlocked;
 const restoredRaw=oldExtension && !(Array.isArray(oldKeys)&&oldKeys.includes(HYPER_ORDER_KEY))?JSON.stringify(backup.save):backup.raw;
 try{writeExact(storage,SAVE_KEY,restoredRaw);}
 catch{
  const restored=rollback(storage,SAVE_KEY,prepared.expectedRaw);
  throw error(restored?'restore_failed':'recovery_required',restored?'복원을 저장하지 못했어요. 현재 기록을 유지했어요.':'복원을 마치지 못했어요. 가져오기 전 백업은 지우지 않았어요.');
 }
 rememberCars(storage,backup.save);
 return {save:backup.save,unchanged:false};
}
