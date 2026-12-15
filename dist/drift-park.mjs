// A circuit laid out for the boost race: long bends to drift through, each pair followed by a straight
// long enough to use the boost that the drift filled.
const START=294.3250911328499;
// Turn in degrees (right is positive), radius and the straight after it in metres. The centre line closes on itself.
const BENDS=Object.freeze([
 [143.4895625745412,86.09490886330605,37.49289612402208],
 [-95.79060925170779,78.87065850035287,226.07659923105524],
 [177.3502332251519,72.4006805778481,120.69259846583009],
 [-66.82661317288876,80.57555812876672,26.077378529589623],
 [92.01067910529673,87.5402314774692,311.12836332060397],
 [109.76674751960672,93.22808946017176,0]
]);
const RAMP=20,STEP=.5,START_LINE=.45;

function centreLine(){
 const parts=[[0,0,START]];
 for(const [angle,radius,straight] of BENDS){
  const k=Math.sign(angle)/radius,hold=Math.abs(angle)*Math.PI/180*radius-RAMP;
  // The curve tightens and opens over 20 m, as a real road does.
  parts.push([0,k,RAMP],[k,k,hold],[k,0,RAMP],[0,0,straight]);
 }
 const points=[];let x=0,z=0,heading=0,s=0;
 for(const [from,to,length] of parts){
  const count=Math.round(length/STEP),d=length/Math.max(1,count);
  for(let i=0;i<count;i++){
   points.push({x,z,heading,s});
   const k=from+(to-from)*(i+.5)/count;
   heading+=k*d/2;x+=Math.sin(heading)*d;z+=Math.cos(heading)*d;heading+=k*d/2;s+=d;
  }
 }
 return {points,length:s};
}

export function createDriftPark(){
 const {points,length}=centreLine(),n=Math.ceil(length/2.5),shift=START*START_LINE;let j=0;
 const frames=Array.from({length:n},(_,i)=>{
  const at=(i/n*length+shift)%length;
  if(points[j].s>at)j=0;
  while(j+1<points.length&&points[j+1].s<=at)j++;
  const a=points[j],b=points[j+1]??{...points[0],heading:2*Math.PI,s:length},t=(at-a.s)/(b.s-a.s);
  const h=a.heading+(b.heading-a.heading)*t,tx=-Math.sin(h),tz=Math.cos(h);
  return {x:-(a.x+(b.x-a.x)*t),z:a.z+(b.z-a.z)*t,tx,tz,rx:tz,rz:-tx,s:i/n*length};
 });
 const xs=frames.map(f=>f.x),zs=frames.map(f=>f.z);
 return {id:'drift-park-1',name:'드리프트 파크',length,frames,
  bounds:{xmin:Math.min(...xs)-25,xmax:Math.max(...xs)+25,zmin:Math.min(...zs)-25,zmax:Math.max(...zs)+25}};
}
