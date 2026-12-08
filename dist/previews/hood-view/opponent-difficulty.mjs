import {LEVELS, DEFAULT_LEVEL} from '../../opponent-difficulty.mjs?v=master-level-1';
export {LEVELS, DEFAULT_LEVEL};
const preference = 'dream-garage:hood-preview:opponent-difficulty:v1';
export function readDifficulty(){
  try {const value=localStorage.getItem(preference);return Object.hasOwn(LEVELS,value)?value:DEFAULT_LEVEL;}
  catch {return DEFAULT_LEVEL;}
}
export function rememberDifficulty(key){
  if(Object.hasOwn(LEVELS,key))try{localStorage.setItem(preference,key);}catch{}
}
