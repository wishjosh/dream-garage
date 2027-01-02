import {CITY_IDS} from './cities/ids.mjs?v=songdo-garden-1';
// Retired identities remain accepted for older exports and exact backup recovery.
export const LEGACY_COURSE_ID='bayfront-long-1';
export const RETIRED_COURSE_IDS=Object.freeze([LEGACY_COURSE_ID,'beginner-speed-1','beginner-rhythm-1','beginner-braking-1']);
export const ACTIVE_COURSE_IDS=Object.freeze(['city-geometry-1','geometry-rhythm-1','speed-ring-circuit-1','geometry-braking-1','marina-city-1']);
// The boost race keeps its own times and medals, so the ordinary ones stay as they were.
export const raceRecordId=(courseId,style)=>style==='boost'?'boost:'+courseId:courseId;
export const BOOST_RECORD_IDS=Object.freeze(['city-geometry-1','geometry-rhythm-1','drift-park-1'].map(id=>raceRecordId(id,'boost')));
// Three more tracks have drift records only through the cup calendar.
export const CUP_ONLY_BOOST_IDS=Object.freeze(ACTIVE_COURSE_IDS.map(id=>raceRecordId(id,'boost')).filter(id=>!BOOST_RECORD_IDS.includes(id)));
// The flat Speed Ring is no longer selectable, but its lap times still round-trip.
export const FLAT_SPEED_ID='geometry-speed-1';
export const SINGLE_RACE_IDS=Object.freeze(['songdo-1','songdoBay-city-1','queenstown-1',...CITY_IDS]);
export const CITY_BOOST_IDS=Object.freeze(['songdoBay-city-1','queenstown-1',...CITY_IDS].map(id=>raceRecordId(id,'boost')));
export const COURSE_IDS=Object.freeze([...RETIRED_COURSE_IDS,...ACTIVE_COURSE_IDS,...SINGLE_RACE_IDS,FLAT_SPEED_ID]);
// The user authorized resetting old lap times, while retaining economy/settings.
export function resetRetiredRecords(save){save.best={};for(const id of RETIRED_COURSE_IDS)delete save.courseBest?.[id];return save;}
