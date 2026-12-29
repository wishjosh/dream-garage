// A held or double-tapped finger must never open the phone's text or picture menu. Only fields the player types into keep it.
const FIELD='input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,select';
// These answer to a click, which a cancelled touch would never send. Pedals, steering and the booster act on the press itself.
const CLICKED='button:not([data-control]):not([data-drive-target]):not(#boost),a,input,select,label,dialog';
const isField=node=>Boolean(node?.closest?.(FIELD));
export function installRaceTouchGuard({isPlaying,root=document}){
 const listeners=[],on=(name,fn)=>{root.addEventListener(name,fn,{capture:true});listeners.push([name,fn]);};
 // The garage lives in a shadow root, so the real target is the first step of the event's path.
 const typing=event=>!isPlaying()&&isField(event.composedPath?.()[0]??event.target);
 const focused=()=>{let node=root.activeElement;while(node?.shadowRoot?.activeElement)node=node.shadowRoot.activeElement;return node;};
 const clear=()=>{if(!isPlaying()&&isField(focused()))return;const selection=root.defaultView?.getSelection?.();if(selection&&!selection.isCollapsed)selection.removeAllRanges();};
 for(const name of ['selectstart','contextmenu','dragstart'])on(name,event=>{if(!typing(event)){event.preventDefault();clear();}});
 // iPhones show the text magnifier when a pedal is tapped and then held, whatever the styles say. Only cancelling the touch stops it.
 const hold=event=>{if(isPlaying()&&event.cancelable&&!event.target?.closest?.(CLICKED))event.preventDefault();};
 const stop=event=>event.preventDefault();
 root.addEventListener('touchstart',hold,{capture:true,passive:false});listeners.push(['touchstart',hold]);
 // Safari's own pinch, which would leave the whole page zoomed.
 for(const name of ['gesturestart','gesturechange'])root.addEventListener(name,stop,{capture:true,passive:false}),listeners.push([name,stop]);
 on('pointerdown',clear);on('selectionchange',clear);
 return{dispose(){for(const[name,fn]of listeners)root.removeEventListener(name,fn,{capture:true});}};
}
