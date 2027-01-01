// Adapted from © OpenStreetMap contributors, 2027-01-02. Road data under ODbL 1.0.
// https://www.openstreetmap.org/copyright • https://opendatacommons.org/licenses/odbl/1-0/
// Original road nodes (projected metres east and south) and rounding algorithm are provided here.
const road={route:[{"node":"3150328099","x":-571.93,"z":-249.11},{"node":"10716097392","x":-564.23,"z":-257.56},{"node":"11776539858","x":-553.99,"z":-269.83},{"node":"3739596764","x":-502.8,"z":-331.29},{"node":"3155606640","x":-445.22,"z":-394.26},{"node":"3712619038","x":-426.52,"z":-416.56},{"node":"10716097398","x":-418.93,"z":-408.48},{"node":"10716097394","x":-411.04,"z":-401.16},{"node":"3157471714","x":-362.36,"z":-359.42},{"node":"9536468590","x":-204.56,"z":-228.13},{"node":"3213033476","x":-183.24,"z":-210.39},{"node":"13085610211","x":-139.11,"z":-171.89},{"node":"9544899629","x":-83.98,"z":-123.81},{"node":"9544899634","x":-79.14,"z":-119.7},{"node":"3176452517","x":-70.78,"z":-112.29},{"node":"9544427729","x":-53.52,"z":-98.83},{"node":"9544899623","x":86.55,"z":10.93},{"node":"11776539995","x":220.25,"z":115.66},{"node":"3158173240","x":226.91,"z":120.86},{"node":"11776539983","x":245.11,"z":134.05},{"node":"3155606638","x":466.62,"z":294.55},{"node":"9544899632","x":474.05,"z":300.18},{"node":"9544899636","x":476.72,"z":302.2},{"node":"3175109240","x":483.49,"z":307.33},{"node":"9147490000","x":364.18,"z":448.96},{"node":"3175109250","x":202.4,"z":640.99},{"node":"9577049935","x":142.25,"z":594.11},{"node":"9577030315","x":87.1,"z":551.14},{"node":"3874531109","x":48.82,"z":521.31},{"node":"9147490012","x":-32.16,"z":458.2},{"node":"3803683464","x":-103.79,"z":402.39},{"node":"3233152986","x":-104.98,"z":401.42},{"node":"3803683463","x":-115.83,"z":393.02},{"node":"9538871501","x":-186.97,"z":337.66},{"node":"3801879092","x":-210.85,"z":319.16},{"node":"9540162891","x":-246.64,"z":291.28},{"node":"3162863770","x":-255.01,"z":284.77},{"node":"9540162862","x":-265.54,"z":276.7},{"node":"9540162863","x":-268.66,"z":274.43},{"node":"9540162861","x":-272.48,"z":272.49},{"node":"9540162860","x":-276.37,"z":271.34},{"node":"9540162858","x":-283.43,"z":270.05},{"node":"3162863771","x":-291.89,"z":268.61},{"node":"9540162866","x":-295.24,"z":267.85},{"node":"9540162859","x":-298.77,"z":266.73},{"node":"9540162865","x":-301.17,"z":265.74},{"node":"9540162864","x":-303.3,"z":264.69},{"node":"3162863772","x":-305.38,"z":263.3},{"node":"10098687743","x":-332.65,"z":212.61},{"node":"9144187913","x":-377.83,"z":128.6},{"node":"9538989920","x":-382.92,"z":118.96},{"node":"9157015719","x":-388.83,"z":107.76},{"node":"9157014616","x":-394.94,"z":96.31},{"node":"10098687744","x":-421.35,"z":46.86},{"node":"3162863781","x":-433.9,"z":23.21},{"node":"4289511511","x":-439.5,"z":12.44},{"node":"9540162848","x":-448.01,"z":-4.04},{"node":"3203882713","x":-472.33,"z":-51.05},{"node":"3175072190","x":-518.92,"z":-141.84},{"node":"10716098725","x":-560.85,"z":-226.69}]};
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const mix=(a,b,t)=>({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)});
function simplify(points){
 const a=points[0],b=points.at(-1);
 let max=8,index=null;
 for(let i=1;i<points.length-1;i++){
  const p=points[i],d=Math.abs((p.z-a.z)*(b.x-a.x)-(p.x-a.x)*(b.z-a.z))/dist(a,b);
  if(d>max){max=d;index=i}
 }
 return index?[...simplify(points.slice(0,index+1)).slice(0,-1),...simplify(points.slice(index))]:[a,b];
}
function songdo(){
 const points=road.route;
 const ids=['3150328099','3712619038','3175109240','3175109250','3162863772'];
 const indices=ids.map(id=>points.findIndex(p=>p.node===id));
 const controls=indices.flatMap((k,i)=>simplify([...points,points[0]].slice(k,(indices[i+1]??points.length)+1)).slice(0,-1));
 const vertex=[];
 for(let i=0;i<controls.length;i++){
  const p=controls[i],a=controls.at(i-1),b=controls[(i+1)%controls.length];
  const t=Math.min(75,dist(a,p)*.34,dist(p,b)*.34),l=mix(p,a,t/dist(a,p)),r=mix(p,b,t/dist(p,b));
  for(let j=0;j<=80;j++){let u=j/80;vertex.push(mix(mix(l,p,u),mix(p,r,u),u))}
 }
 const at=[0];
 vertex.forEach((p,i)=>at.push(at[i]+dist(p,vertex[(i+1)%vertex.length])));
 const length=at.at(-1);
 function point(s){
  s=(s+length+at[161]+280)%length;let j=0;while(at[j+1]<s)j++;
  return mix(vertex[j],vertex[(j+1)%vertex.length],(s-at[j])/(at[j+1]-at[j]));
 }
 const frames=Array.from({length:Math.ceil(length/2)},(_,i)=>{
  const s=i*length/Math.ceil(length/2),a=point(s-2),b=point(s+2),tx=(b.x-a.x)/dist(a,b),tz=(b.z-a.z)/dist(a,b);
  return {...point(s),tx,tz,rx:tz,rz:-tx,s}
 });
 return {frames,length,id:'songdo-1',name:'송도 서킷',
  bounds:{xmin:Math.min(...frames.map(f=>f.x)),xmax:Math.max(...frames.map(f=>f.x)),zmin:Math.min(...frames.map(f=>f.z)),zmax:Math.max(...frames.map(f=>f.z))},waterAt:()=>false};
}

export const SONGDO={
 key:'songdo',id:'songdo-1',name:'송도 서킷',shortName:'송도 서킷',type:'시가지 · 고속형',
 description:'센트럴로에서 추월하고, 화살표 앞에서 속도를 줄여요.',focus:'긴 직선 끝에서 제동하기',
 sectors:[[0,'센트럴로','SONGDO'],[.22,'타워 코너','TOWER'],[.31,'공원 남문','CENTRAL PARK'],[.43,'테크노파크로','TECHNO PARK'],[.60,'호수 다리','LAKE BRIDGE'],[.73,'인천타워대로','INCHEON TOWER'],[.86,'아트센터대로','ART CENTER']].map(([at,name,sign])=>({at,name,sign})),
 create:songdo
};
