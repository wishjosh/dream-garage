import {raceCourse,PRACTICE} from './race-courses.mjs?v=songdo-garden-1';
const params=new URLSearchParams(globalThis.location?.search||'');
export const COURSE_META=raceCourse(params.get('study')==='speed-feel'?'braking':params.get('course'));
export const COURSE_ID=COURSE_META.id,COURSE_NAME=PRACTICE[COURSE_META.key]?.name??COURSE_META.name,SECTORS=COURSE_META.sectors;
export const createCityCourse=()=>COURSE_META.create();
