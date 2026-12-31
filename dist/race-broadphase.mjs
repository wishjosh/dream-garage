import * as C from './vendor/cannon-es.js';

// cannon-es's sweep-and-prune broadphase, made fast for a race: a course has about a thousand wall pieces that
// never move and only six cars that do. The original loop compares every wall with every wall after it in the
// sorted list (and skips each pair only afterwards, because two walls never collide), which took about a third
// of a phone's time on Marina City. Here a wall is compared only with the moving bodies after it.
// In the default sphere mode, keep the same pairs and order as the original:
// - a moving body is scanned exactly as before;
// - for a wall, the original skips every other wall without ever stopping, so its scan is the same as a scan of
//   the moving bodies alone, stopping at the first one that is out of reach.
const resting=body=>(body.type&C.Body.STATIC)!==0||body.sleepState===C.Body.SLEEPING;
const axes=['x','y','z'];

export class RaceBroadphase extends C.SAPBroadphase{
 collisionPairs(world,p1,p2){
  const bodies=this.axisList,N=bodies.length,axis=this.axisIndex;
  const key=axes[axis];
  // With differently sized rocks, projecting the bounding spheres does not
  // match the AABB sort order. Only an AABB gap can end that sweep early.
  const past=this.useBoundingBoxes
   ? (a,b)=>b.aabb.lowerBound[key]>a.aabb.upperBound[key]
   : (a,b)=>!C.SAPBroadphase.checkBounds(a,b,axis);
  if(this.dirty){this.sortList();this.dirty=false;}
  const moving=[];
  for(let i=0;i<N;i++)if(!resting(bodies[i]))moving.push(i);
  let next=0;
  for(let i=0;i<N;i++){
   const bi=bodies[i];
   while(next<moving.length&&moving[next]<=i)next++;
   if(resting(bi)){
    for(let k=next;k<moving.length;k++){
     const bj=bodies[moving[k]];
     if(!this.needBroadphaseCollision(bi,bj))continue;
     if(past(bi,bj))break;
     this.intersectionTest(bi,bj,p1,p2);
    }
    continue;
   }
   for(let j=i+1;j<N;j++){
    const bj=bodies[j];
    if(!this.needBroadphaseCollision(bi,bj))continue;
    if(past(bi,bj))break;
    this.intersectionTest(bi,bj,p1,p2);
   }
  }
 }
}

// cannon-es remembers which pairs touched in a table with a cell for every pair of bodies (about half a million
// cells with a thousand walls) and zeroes the whole table at every physics step, though only a few pairs ever
// touch. This table keeps the same cells and answers the same way, but zeroes only the cells that were set.
export class RaceContacts{
 constructor(){this.matrix=[];this.marked=[];}
 cell(bi,bj){let i=bi.index,j=bj.index;if(j>i){const t=j;j=i;i=t;}return (i*(i+1)>>1)+j-1;}
 get(bi,bj){return this.matrix[this.cell(bi,bj)];}
 set(bi,bj,value){const k=this.cell(bi,bj);if(value&&!this.matrix[k])this.marked.push(k);this.matrix[k]=value?1:0;}
 reset(){for(const k of this.marked)this.matrix[k]=0;this.marked.length=0;}
 setNumObjects(n){this.matrix.length=n*(n-1)>>1;}
}
