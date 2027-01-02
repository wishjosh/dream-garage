import {circuit} from './songdo-line.mjs?v=songdo-garden-1';
import {routes} from './routes.mjs?v=songdo-garden-1';
import {layers} from './layers.mjs?v=songdo-garden-1';
import {createHillTrack} from '../queenstown/plan.mjs?v=songdo-garden-1';
const names={
 songdo:['송도 센트럴파크','인천 송도','오후','G타워 앞에서 왼쪽으로 돌기'],
 marina:['싱가포르','마리나 베이','해 질 녘','항만을 돌아 도심에서 감속하기'],
 tour:['위트레흐트','네덜란드','오전','운하를 따라 좌우로 돌기'],
 rhythm:['인스브루크','오스트리아','한낮','강변의 짧은 코너 이어 달리기'],
 circuit:['라스베이거스','미국','해 질 녘','긴 직선에서 추월하기'],
 vancouver:['밴쿠버','캐나다','오후','경기장을 돌아 도심으로 오르기'],
 park:['리우데자네이루','브라질','한낮','해변의 굽이에서 속도 지키기'],
 valparaiso:['발파라이소','칠레','오후','언덕을 넘고 항구로 내려가기'],
 braking:['케이프타운','남아프리카공화국','오전','해안의 큰 굽이에서 가속하기'],
 marrakech:['마라케시','모로코','오후','공원 옆 직선 끝에서 감속하기'],
 sydney:['시드니','호주','오전','항만을 따라 오르고 도심으로 돌아오기']
};
const mix=(a,b,u)=>a+(b-a)*u;
function create(city,id,name){
 const survey=city==='songdo'?circuit:routes[city],{points,length,sign,labels,colour}=survey;
 let layer;
 function waterAt(x,z){
  if(!layer)return false;
  // Widen the park inlet on the spectator side of the fictional street course.
  if(city==='songdo'&&z>-80&&z<280){
   const bank=[[-80,-296],[-15,-268],[38,-249],[89,-212],[146,-140],[208,-89],[250,-69],[280,-45]];
   let i=1;
   while(bank[i][0]<z)i++;
   const [a,u]=bank[i-1],[b,v]=bank[i];
   const edge=mix(u,v,(z-a)/(b-a));
   if(x>edge&&x<edge+72)return true;
  }
  const row=layer.rows[Math.round(z/4)+320],col=Math.round(x/4)+320;
  if(row)for(let i=0;i<row.length;i+=2)if(col>=row[i]&&col<row[i+1])return true;
  return false;
 }
 function ground(x,z){
  if(!layer)return 2;
  if(waterAt(x,z))return -1.6;
  const i=Math.min(127.999,Math.max(0,x/20+64)),j=Math.min(127.999,Math.max(0,z/20+64));
  const a=Math.floor(i),b=Math.floor(j),v=layer.levels;
  return mix(mix(v[b][a],v[b][a+1],i-a),mix(v[b+1][a],v[b+1][a+1],i-a),j-b)/10;
 }
 const track=createHillTrack(points,length,ground,id,name);
 const peak=Math.max(...points.map(p=>p[2])),low=Math.min(...points.map(p=>p[2]));
 return Object.assign(track,{city,sign,labels,colour,sea:0,peak,low,waterAt,ground,
  async landscape(){if(!layer)layer=await layers[city]();return layer}
 });
}
export const cityCourses=Object.entries(names).map(([city,[name,place,time,focus]])=>{
 const {key,sign}=routes[city],id=city==='songdo'?'songdo-sight-1':key+'-city-1';
 return {city,key,id,name,shortName:name,place,time,focus,type:'시가지',description:focus,
  sectors:[{at:0,name,sign}],create:()=>create(city,id,name)};
});
export const cityTour=Object.fromEntries(cityCourses.map(c=>[c.key,{leg:0,place:c.place,time:c.time}]));
