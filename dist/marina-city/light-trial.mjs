// Four looks for the rainy night in Marina City that can be compared one by one.
// Without ?light= in the address every look is off and nothing changes on screen.
// ?light=all, ?light=none or a list such as ?light=wave,haze starts them and shows the four buttons.
export const LOOKS=Object.freeze({wave:'물결 빛',sign:'간판 불빛',haze:'빛 안개',flow:'흐르는 길'});
const asked=typeof location==='undefined'?null:new URLSearchParams(location.search).get('light');
const state=Object.fromEntries(Object.keys(LOOKS).map(name=>[name,asked==='all'||!!asked?.split(',').includes(name)]));
const listeners=new Map();
export const lightTrial={
 shown:asked!==null,
 get:name=>state[name],
 // Calls back at once with the current choice, and again whenever it is switched.
 watch(name,change){const list=listeners.get(name)??[];list.push(change);listeners.set(name,list);change(state[name]);},
 set(name,on){if(!(name in state)||state[name]===!!on)return;state[name]=!!on;for(const change of listeners.get(name)??[])change(state[name]);paint();},
};
let panel=null;
function paint(){if(panel)for(const button of panel.children)button.setAttribute('aria-pressed',state[button.dataset.look]);}
export function showLightTrial(){
 if(!lightTrial.shown||panel||typeof document==='undefined')return;
 const style=document.createElement('style');
 style.textContent=`#light-trial{position:fixed;z-index:60;left:max(10px,env(safe-area-inset-left));top:92px;display:grid;gap:6px}
#light-trial button{min-width:92px;min-height:40px;padding:0 10px;border:1px solid #fff6;border-radius:10px;background:#10151dcc;color:#fff9;font:600 13px/1.1 system-ui,sans-serif;touch-action:manipulation}
#light-trial button[aria-pressed=true]{background:#ffb454;color:#1a1206;border-color:#ffb454}
@media (orientation:portrait){#light-trial{top:176px}}`;
 panel=document.createElement('div');panel.id='light-trial';
 for(const [look,name] of Object.entries(LOOKS)){
  const button=document.createElement('button');button.type='button';button.dataset.look=look;button.textContent=name;
  button.onclick=()=>lightTrial.set(look,!state[look]);panel.append(button);
 }
 document.head.append(style);document.body.append(panel);paint();
 globalThis.__lightTrial=lightTrial;
}
