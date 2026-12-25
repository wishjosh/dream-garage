// Evens out the curved paint of a car body: light first, then shape, then outline.
// Creases, panel gaps and the rims of lamps, vents and wheel arches stay where they are.
// Lengths are in the units of the mesh. scale turns them into metres.
const clamp=t=>Math.min(1,Math.max(0,t)),ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);return l>1e-12?a.map(v=>v/l):[0,0,0];};

// Least squares for a small symmetric system, several right sides at once.
function solve(m,r){
  const n=m.length;
  for(let i=0;i<n;i++){
    let p=i;
    for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[p][i]))p=j;
    if(Math.abs(m[p][i])<1e-9)return null;
    [m[i],m[p]]=[m[p],m[i]];[r[i],r[p]]=[r[p],r[i]];
    for(let j=i+1;j<n;j++){
      const f=m[j][i]/m[i][i];
      for(let c=i;c<n;c++)m[j][c]-=f*m[i][c];
      for(let c=0;c<r[j].length;c++)r[j][c]-=f*r[i][c];
    }
  }
  for(let i=n-1;i>=0;i--)for(let c=0;c<r[i].length;c++){
    for(let j=i+1;j<n;j++)r[i][c]-=m[i][j]*r[j][c];
    r[i][c]/=m[i][i];
  }
  return r;
}

// A face with new points m on some of its sides (-1 for none) becomes two to four faces.
function divide(t,m,far,out){
  const n=m.filter(v=>v>=0).length;
  if(!n)out.push(...t);
  else if(n===3)out.push(t[0],m[0],m[2],m[0],t[1],m[1],m[2],m[1],t[2],...m);
  else if(n===1){const s=m.findIndex(v=>v>=0),[a,b,c]=[t[s],t[(s+1)%3],t[(s+2)%3]];out.push(a,m[s],c,m[s],b,c);}
  else{
    // Two new points: cut off the corner between them, then halve the rest along its shorter diagonal.
    const s=m.findIndex(v=>v<0),a=t[s],b=t[(s+1)%3],c=t[(s+2)%3],bc=m[(s+1)%3],ca=m[(s+2)%3];
    out.push(ca,bc,c);
    if(far(a,bc)<far(b,ca))out.push(a,b,bc,a,bc,ca);else out.push(a,b,ca,b,bc,ca);
  }
}

// Halves the sides of the paint for which asks(a,b) is true, given both ends in metres. The surface itself stays the same.
// The answer hangs only on the places of the ends, and other materials that share a side are cut alike, so no gap opens.
export function splitSides(mesh,scale,asks,{rounds=3,paint='Paint_Body'}={}){
  const isPaint=part=>part.getMaterial().getName()===paint,parts=mesh.listPrimitives().sort((a,b)=>isPaint(b)-isPaint(a));
  let points=0;
  for(let round=0;round<rounds;round++){
    const known=new Map(),name=p=>p.map(v=>Math.round(v*5000)).join();
    let some=false;
    for(const part of parts){
      const data=part.listSemantics().map(key=>{const a=part.getAttribute(key);return {key,a,size:a.getElementSize(),type:a.getArray().constructor,list:[...a.getArray()]};}),at=data.find(({key})=>key==='POSITION').list;
      const place=i=>[at[i*3],at[i*3+1],at[i*3+2]],first=at.length/3,names=Array.from({length:first},(_,i)=>name(place(i))),fresh=new Map(),old=part.getIndices().getArray(),out=[];
      let count=first;
      const point=(i,j)=>{
        const own=i<j?i*65536+j:j*65536+i;
        if(fresh.has(own))return fresh.get(own);
        const side=names[i]<names[j]?names[i]+'|'+names[j]:names[j]+'|'+names[i];
        if(!known.has(side)&&isPaint(part))known.set(side,names[i]!==names[j]&&asks(place(i).map(v=>v*scale),place(j).map(v=>v*scale)));
        if(!known.get(side)){fresh.set(own,-1);return -1;}
        for(const {key,size,type,list} of data){const mean=Array.from({length:size},(_,c)=>(list[i*size+c]+list[j*size+c])/2);list.push(...key==='NORMAL'?unit(mean):type===Float32Array?mean:mean.map(Math.round));}
        fresh.set(own,count);return count++;
      };
      for(let i=0;i<old.length;i+=3){const t=[old[i],old[i+1],old[i+2]];divide(t,[point(t[0],t[1]),point(t[1],t[2]),point(t[2],t[0])],(p,q)=>Math.hypot(...sub(place(p),place(q))),out);}
      if(count===first)continue;
      some=true;points+=count-first;
      for(const {a,type,list} of data)a.setArray(type.from(list));
      part.getIndices().setArray((count>65535?Uint32Array:Uint16Array).from(out));
    }
    if(!some)break;
  }
  return points;
}

// reach: how far around a point the surface is compared, crease: the bend in degrees that counts as an edge,
// shift: the furthest a point may move, split: the turn in degrees along a side that asks for one more point,
// counted up to three times on sides longer than 4.5 cm. longer: sides below this stay whole.
// turns/settle: how often the light is evened out before and after that, drawn: the bend that stays as a line.
// brow: the roll above a lamp, where a smaller bend already counts. It lies ahead of from, this near to the border
// of the paint, further out than side, and one of its faces looks up more than up.
// wheels: axle height, place and radius, arc: the angle a side of a wheel arch may span.
export function smoothPanels(mesh,{scale=1,reach=.09,crease=22,shift=.004,split=8,longer=.03,rounds=2,arc=6,wheels=[],turns=4,settle=20,drawn=25,brow,where=()=>1,paint='Paint_Body'}={}){
  const ids=new Map(),spot=[];
  const parts=mesh.listPrimitives().map(part=>{
    const position=part.getAttribute('POSITION').getArray(),list=[];
    for(let i=0;i<position.length;i+=3){
      const key=[0,1,2].map(j=>Math.round(position[i+j]*5000)).join();
      if(!ids.has(key)){ids.set(key,spot.length);spot.push([...position.subarray(i,i+3)].map(v=>v*scale));}
      list.push(ids.get(key));
    }
    return {part,list,index:[...part.getIndices().getArray()]};
  });
  const main=parts.find(({part})=>part.getMaterial().getName()===paint),{list,index}=main,normals=main.part.getAttribute('NORMAL').getArray();
  // One averaged normal per place, and the faces on both sides of every line.
  const light=spot.map(()=>[0,0,0]),area=spot.map(()=>0),lines=new Map(),near=spot.map(()=>new Set()),span=spot.length;
  const key=(a,b)=>a<b?a*span+b:b*span+a;
  const split1=new Map();
  for(let i=0;i<list.length;i++){
    const n=[...normals.subarray(i*3,i*3+3)],old=split1.get(list[i]);
    split1.set(list[i],old&&dot(old,n)<.996?null:old===null?null:n);
  }
  for(let i=0;i<index.length;i+=3){
    const at=[0,1,2].map(j=>list[index[i+j]]),[a,b,c]=at.map(j=>spot[j]),n=cross(sub(b,a),sub(c,a)),size=Math.hypot(...n);
    for(let j=0;j<3;j++){
      const p=at[j],q=at[(j+1)%3],id=key(p,q);
      if(!lines.has(id))lines.set(id,[]);
      lines.get(id).push(unit(n));near[p].add(q);near[q].add(p);
      area[p]+=size/6;
    }
  }
  for(let i=0;i<list.length;i++)light[list[i]]=split1.get(list[i])??[0,0,0];
  // hard: on a crease. rim: on the border of the paint. Neither moves, and nothing is compared across a crease.
  const hard=new Uint8Array(span),rim=new Uint8Array(span),limit=Math.cos(crease*Math.PI/180),sharp=new Set();
  for(const [p,n] of split1)if(!n)hard[p]=1;
  const ends=id=>[Math.floor(id/span),id%span];
  for(const [id,faces] of lines)if(faces.length!==2)for(const p of ends(id))rim[p]=1;
  const border=brow?spot.filter((p,i)=>rim[i]&&p[2]>brow.from):[],fold=brow&&Math.cos(brow.crease*Math.PI/180);
  const rolled=p=>brow&&p[2]>brow.from&&Math.abs(p[0])>brow.side&&border.some(q=>Math.hypot(...sub(p,q))<brow.reach);
  for(const [id,faces] of lines){
    const [p,q]=ends(id);
    if(faces.length===2&&(dot(...faces)<limit||dot(...faces)<fold&&Math.max(faces[0][1],faces[1][1])>brow.up&&rolled(spot[p])&&rolled(spot[q]))){hard[p]=hard[q]=1;sharp.add(id);}
  }
  const used=[...split1.keys()],weight=new Map(used.map(i=>[i,where(spot[i])]));
  const around=new Map();
  for(const i of used){
    if(hard[i]||!weight.get(i))continue;
    const seen=new Set([i]),queue=[i];
    for(let h=0;h<queue.length;h++)for(const j of near[queue[h]])if(!seen.has(j)&&!hard[j]&&Math.hypot(...sub(spot[j],spot[i]))<reach){seen.add(j);queue.push(j);}
    around.set(i,queue);
  }
  // Distance to the nearest fixed point, so the shape blends in instead of stepping.
  const still=new Map();
  for(const [i,queue] of around){
    let d=reach;
    for(const j of queue)for(const m of [j,...near[j]])if(hard[m]||rim[m])d=Math.min(d,Math.hypot(...sub(spot[m],spot[i])));
    still.set(i,d);
  }
  // Along the border the light already leans over the rim. It stays, and only near agreement counts as part of the panel.
  const lean=new Set(used.filter(i=>rim[i])),firm=[8,4].map(q=>Math.cos(q*Math.PI/180)),alike=[1,.4].map(q=>Math.cos(q*drawn*Math.PI/180));
  const share=(j,c)=>ease(...lean.has(j)?firm:alike,c);
  const frame=n=>{const u=unit(cross(n,Math.abs(n[1])<.9?[0,1,0]:[1,0,0]));return [u,cross(n,u)];};
  // Fits a plane-wise change of the normal to the surroundings. Points that disagree by more than a few degrees lose their say.
  function agree(p,n,queue,now){
    if(queue.length<6)return n;
    const [u,v]=frame(n),rows=queue.map(j=>{const d=sub(spot[j],p);return {x:dot(d,u)/reach,y:dot(d,v)/reach,n:now[j],w:(area[j]+1e-6)*Math.max(0,1-Math.hypot(...d)/reach)**2*share(j,dot(n,now[j]))};});
    let fit;
    for(let pass=0;pass<3;pass++){
      const m=[0,1,2].map(()=>[0,0,0]),r=[0,1,2].map(()=>[0,0,0]);
      for(const {x,y,n:q,w} of rows){
        let say=w;
        if(fit){const e=Math.hypot(...[0,1,2].map(c=>fit[0][c]+fit[1][c]*x+fit[2][c]*y-q[c]))/.09;say*=1/(1+e*e)**2;}
        const b=[1,x,y];
        for(let a=0;a<3;a++){for(let c=0;c<3;c++){m[a][c]+=say*b[a]*b[c];r[a][c]+=say*b[a]*q[c];}}
      }
      const total=m[0][0];
      for(let a=0;a<3;a++){m[a]=m[a].map(q=>q/total);r[a]=r[a].map(q=>q/total);m[a][a]+=a?1e-3:0;}
      const got=solve(m,r);
      if(!got)break;
      fit=got;
    }
    return fit?unit(fit[0]):n;
  }
  const even=now=>{const next=now.slice();for(const [i,queue] of around)if(!lean.has(i))next[i]=unit(add(now[i],sub(agree(spot[i],now[i],queue,now),now[i]),weight.get(i)));return next;};
  let calm=light;
  for(let t=0;t<turns;t++)calm=even(calm);
  // Fits a bowl or saddle to the surroundings and moves each point onto it, only straight in or out.
  const moved=spot.map(p=>[...p]);
  let furthest=0;
  // Where a point goes back to if it would fold a face over.
  const plain=spot.map(p=>[...p]),born=light.slice();
  for(const [i,queue] of around){
    if(rim[i]||queue.length<12)continue;
    const n=calm[i],[u,v]=frame(n),rows=[];
    for(const j of queue){const d=sub(spot[j],spot[i]),x=dot(d,u)/reach,y=dot(d,v)/reach;rows.push({b:[1,x,y,x*x,x*y,y*y],h:dot(d,n),w:(area[j]+1e-6)*(1-Math.hypot(...d)/reach)**2*Math.max(0,dot(n,calm[j]))**8});}
    let fit;
    for(let pass=0;pass<3;pass++){
      const m=Array.from({length:6},()=>[0,0,0,0,0,0]),r=Array.from({length:6},()=>[0]);
      for(const {b,h,w} of rows){
        let say=w;
        if(fit){const e=(b.reduce((s,q,a)=>s+q*fit[a][0],0)-h)/.003;say*=1/(1+e*e)**2;}
        for(let a=0;a<6;a++){for(let c=0;c<6;c++)m[a][c]+=say*b[a]*b[c];r[a][0]+=say*b[a]*h;}
      }
      const total=m[0][0];
      for(let a=0;a<6;a++){m[a]=m[a].map(q=>q/total);r[a][0]/=total;m[a][a]+=a?1e-3:0;}
      const got=solve(m,r);
      if(!got)break;
      fit=got;
    }
    if(!fit)continue;
    const d=Math.max(-shift,Math.min(shift,fit[0][0]))*weight.get(i)*ease(0,.035,still.get(i));
    furthest=Math.max(furthest,Math.abs(d));
    moved[i]=add(spot[i],n,d);
  }
  for(const item of parts){
    const {part,list}=item;
    item.names=part.listSemantics();
    item.data=Object.fromEntries(item.names.map(name=>{const a=part.getAttribute(name);return [name,{type:a.getArray().constructor,size:a.getElementSize(),list:[...a.getArray()]}];}));
    const {POSITION:{list:position},NORMAL:{list:normal}}=item.data;
    for(let i=0;i<list.length;i++){
      const at=list[i];
      if(moved[at].some((v,j)=>v!==spot[at][j]))for(let j=0;j<3;j++)position[i*3+j]=moved[at][j]/scale;
      if(item===main&&around.has(at))for(let j=0;j<3;j++)normal[i*3+j]=calm[at][j];
    }
  }
  // Puts the new points into every face that has the side, whichever material it belongs to.
  let points=0,added=0;
  function cut(middle,line){
    points+=middle.size;
    for(const item of parts){
      const {list,names,data,index:old}=item,fresh=new Map(),out=[];
      const point=(i,j)=>{
        const at=middle.get(line(list[i],list[j]));
        if(at===undefined)return -1;
        const own=i<j?i*65536+j:j*65536+i;
        if(!fresh.has(own)){
          for(const name of names){
            const {list:values,size,type}=data[name],mean=Array.from({length:size},(_,c)=>(values[i*size+c]+values[j*size+c])/2);
            values.push(...name==='POSITION'?moved[at].map(v=>v/scale):name==='NORMAL'?item===main&&around.has(at)?calm[at]:unit(mean):type===Float32Array?mean:mean.map(Math.round));
          }
          fresh.set(own,list.length);list.push(at);
        }
        return fresh.get(own);
      };
      const far=(p,q)=>Math.hypot(...sub(moved[list[p]],moved[list[q]]));
      for(let i=0;i<old.length;i+=3){
        const t=[old[i],old[i+1],old[i+2]],m=[point(t[0],t[1]),point(t[1],t[2]),point(t[2],t[0])];
        added+=m.filter(v=>v>=0).length;
        divide(t,m,far,out);
      }
      item.index=out;
    }
  }
  const sideName=()=>{const wide=moved.length;return {line:(a,b)=>a<b?a*wide+b:b*wide+a,ends:id=>[Math.floor(id/wide),id%wide]};};
  // Wheel arches: new points go on the circle, not on the straight side between two old ones.
  const edge=new Set(used.filter(i=>hard[i]||rim[i]));
  for(let round=0;round<2;round++){
    const {line}=sideName(),middle=new Map();
    for(const item of parts)for(let i=0,{list,index}=item;i<index.length;i++){
      const p=list[index[i]],q=list[index[i%3===2?i-2:i+1]],id=line(p,q);
      if(middle.has(id)||item===main&&!(edge.has(p)&&edge.has(q)))continue;
      const a=moved[p],b=moved[q];
      for(const {y,z,r} of wheels){
        const [u,v]=[a,b].map(s=>({r:Math.hypot(s[1]-y,s[2]-z),t:Math.atan2(s[2]-z,s[1]-y)})),turn=Math.abs(u.t-v.t);
        if(Math.min(u.r,v.r)<r||Math.max(u.r,v.r)>r+.09||Math.abs(u.r-v.r)>.012||Math.abs(a[0]-b[0])>.02||Math.abs(a[0])<.7||turn<arc*Math.PI/180||turn>1)continue;
        const m=(u.t+v.t)/2,R=(u.r+v.r)/2;
        middle.set(id,moved.length);plain.push([p,q]);born.push(null);moved.push([(a[0]+b[0])/2,y+R*Math.cos(m),z+R*Math.sin(m)]);calm.push([0,0,0]);edge.add(moved.length-1);
        if(around.has(p)&&around.has(q)){around.set(moved.length-1,[]);lean.add(moved.length-1);calm[moved.length-1]=unit(add(calm[p],calm[q]));weight.set(moved.length-1,Math.min(weight.get(p),weight.get(q)));}
        break;
      }
    }
    cut(middle,line);
  }
  const arches=added;
  // One more point on sides along which the paint turns, so outlines and reflections bend instead of breaking.
  for(let round=0;round<rounds;round++){
    const {line,ends}=sideName(),middle=new Map(),sides=new Map();
    for(let i=0;i<main.index.length;i+=3)for(let j=0;j<3;j++){const id=line(list[main.index[i+j]],list[main.index[i+(j+1)%3]]);sides.set(id,(sides.get(id)??0)+1);}
    for(const [id,faces] of sides){
      const [p,q]=ends(id);
      if(faces!==2||!around.has(p)||!around.has(q))continue;
      const a=moved[p],b=moved[q],n=calm[p],m=calm[q],chord=sub(b,a),long=Math.hypot(...chord),turn=Math.acos(Math.min(1,dot(n,m)))*180/Math.PI;
      if(long<longer||turn*Math.min(3,Math.max(1,long/.045))<split||turn>50)continue;
      const half=add(a,chord,.5),pa=add(half,n,-dot(sub(half,a),n)),pb=add(half,m,-dot(sub(half,b),m));
      middle.set(id,moved.length);plain.push([p,q]);born.push(null);around.set(moved.length,[]);weight.set(moved.length,Math.min(weight.get(p),weight.get(q)));
      if((lean.has(p)||lean.has(q))&&dot(n,m)<firm[0])lean.add(moved.length);
      moved.push(add(half,sub(add(pa,pb),add(half,half)),.25));calm.push(unit(add(n,m)));
    }
    cut(middle,line);
  }
  // The new points start halfway between their neighbours. Let the light settle across them.
  // A point speaks for the paint around it, so the narrow roll at a panel's edge does not spread into the panel.
  const next=calm.map(()=>new Set()),say=calm.map(()=>1e-7);
  for(let i=0;i<main.index.length;i+=3){
    const t=[0,1,2].map(j=>list[main.index[i+j]]),[a,b,c]=t.map(k=>moved[k]),size=Math.hypot(...cross(sub(b,a),sub(c,a)));
    for(let j=0;j<3;j++){const p=t[j],q=t[(j+1)%3];say[p]+=size;if(around.has(p)&&around.has(q)){next[p].add(q);next[q].add(p);}}
  }
  for(let turn=0;turn<settle;turn++)calm=calm.map((n,i)=>{
    if(!around.has(i)||lean.has(i)||!next[i].size)return n;
    let sum=[0,0,0],all=0;
    for(const j of next[i]){sum=add(sum,sub(calm[j],n),share(j,dot(n,calm[j]))*say[j]);all+=say[j];}
    return unit(add(n,sum,.5*weight.get(i)/all));
  });
  let folds=0;
  for(let turn=0;turn<8;turn++){
    const back=new Set();
    for(const item of parts){
      const {list,index}=item,{POSITION:{list:position},NORMAL:{list:normal}}=item.data;
      for(let i=0;i<list.length;i++)for(let j=0;j<3;j++){position[i*3+j]=moved[list[i]][j]/scale;if(item===main&&around.has(list[i]))normal[i*3+j]=calm[list[i]][j];}
      for(let i=0;i<index.length;i+=3){
        const t=[0,1,2].map(j=>index[i+j]),[a,b,c]=t.map(k=>moved[list[k]]),face=cross(sub(b,a),sub(c,a)),mean=[0,1,2].map(j=>t.reduce((s,k)=>s+normal[k*3+j],0));
        if(dot(face,mean)<=.05*Math.hypot(...face)*Math.hypot(...mean))for(const k of t)back.add(list[k]);
      }
    }
    if(!turn)folds=back.size;
    let changed=false;
    // Older points first, since a newer one rests halfway between two of them.
    for(const at of [...back].sort((a,b)=>a-b)){
      const old=plain[at],place=typeof old[0]==='number'&&old.length===2?add(moved[old[0]],moved[old[1]]).map(v=>v/2):old;
      if(place.some((v,j)=>Math.abs(v-moved[at][j])>1e-9)){moved[at]=place;changed=true;}
      const n=born[at]??(around.has(at)?unit(add(calm[old[0]],calm[old[1]])):null);
      if(n&&around.has(at)&&dot(n,calm[at])<1-1e-9){calm[at]=n;changed=true;}
    }
    if(!changed)break;
  }
  for(const {part,names,data,index} of parts){
    const count=data.POSITION.list.length/3;
    for(const name of names)part.getAttribute(name).setArray(data[name].type.from(data[name].list));
    part.getIndices().setArray((count>65535?Uint32Array:Uint16Array).from(index));
  }
  return {points,triangles:added,arches,furthest,folds};
}
