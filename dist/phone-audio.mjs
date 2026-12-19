// What an iPhone needs before a page may be heard.

// Generated sound is muted by the silent switch unless the page says it plays media (iOS 17 and later).
// The phone then pauses music from other apps, so this is undone when the driving sound is switched off.
export function playInSilentMode(on,session=globalThis.navigator?.audioSession){
 if(!session)return null;
 const type=on?'playback':'auto';
 try{if(session.type!==type)session.type=type;}catch{}
 return session.type;
}

// iPhones allow sound when a finger lifts, not when it lands. Pedals and the steering pad see no
// click, so the lift itself counts; pointerup and click cover the other browsers.
export const SOUND_GESTURES=['pointerup','touchend','click','keydown'];

// One short sentence about the test tone, and a four-letter code for whoever reads the report: state (R
// running, S suspended, I interrupted), clock moving (1 or 0), session (P playback, A auto, - none), engine (R ready, L loading, U unavailable).
export function soundReport({enabled,state,moved,session,engine}){
 const code=' (번호 '+[state?.[0]??'x',moved?1:0,session?.[0]??'-',engine?.[0]??'-'].join('').toUpperCase()+')';
 if(!enabled)return '먼저 위의 소리를 켜 주세요.';
 if(!state)return '이 브라우저는 소리를 못 내요.'+code;
 if(state!=='running')return '휴대폰이 소리를 막았어요. 다시 눌러 주세요.'+code;
 if(!moved)return '소리가 멈춰 있어요. 다시 눌러 주세요.'+code;
 return '소리를 냈어요. 안 들리면 음량·이어폰을 확인해 주세요.'+code;
}
