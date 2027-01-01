// Arcade balance, not a simulation of separate axles. Degrees, then response
// rates per second, release grace (seconds), speed loss and throttle multiplier.
function profile(drive,feel,angle,entry,recover,release,scrub,push){
 return Object.freeze({drive,feel,angle:angle*Math.PI/180,entry,recover,release,scrub,push});
}
export const DRIFT_PROFILES=Object.freeze({
 'hatch-r':profile('FWD','짧게 돌고 금방 바로 서요',17,7,10,.16,3.6,.87),
 'hatch-b':profile('AWD','코너를 힘차게 빠져나가요',23,6.2,8,.24,4.3,1.16),
 'hatch-w':profile('AWD','방향을 재빨리 바꿔요',26,8.6,9.5,.19,4.1,.98),
 'coupe-c':profile('RWD','부드럽게 미끄러져요',28,5.4,7,.32,4.1,1),
 'coupe-r':profile('RWD','깊고 길게 미끄러져요',38,5.9,5,.48,4.6,1.05),
 'coupe-g':profile('RWD','긴 커브에서 속도를 지켜요',32,4.6,5.8,.4,3.65,.94),
 'coupe-p':profile('AWD','빠른 커브에서도 안정적이에요',22,4.9,8.5,.28,3.95,.97),
 'coupe-s':profile('RWD','빠르고 예민하게 돌아요',35,8,6.2,.26,4.65,1),
 'coupe-d':profile('AWD','빠르게 자세를 잡고 가속해요',25,6.4,9,.22,4.45,1.15),
});
