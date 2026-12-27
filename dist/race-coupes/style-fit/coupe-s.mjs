// Retain the open car's slanted guide vanes when exchanging the four-level lip.
const levels=new Set([8929,9366,11210,11646]);
export default {
  height:{low:.017,dropped:.033},
  arch:{start:.65,end:.83,bottom:.34,top:.82,free:.005,
    fitInner(p,i,x,y,z,depth){
      if(x>.72&&x<.80&&y>.44&&y<.59&&z>1.15&&z<1.35)
        return p.setY(i,y+depth);
    }},
  glass:{blue:.38,gold:.43,smoke:.89},
  removeBlade:(i,{attributes:a})=>a.carPart.getX(i)===3&&levels.has(Math.round(a.position.getY(i)*1e5)),
  blade:{
    deck:.08928,back:1.706,rise:.133,rollStart:.70,rollSpan:.30,
    pads:[[.246,1.983,.044,.144,.11011],[.497,1.928,.044,.146,.10830]],
    half:[[0,2.344],[.21,2.327],[.42,2.282],[.60,2.214],[.728,2.146],
      [.817,2.077],[.879,2.010],[.918,1.945],[.957,1.894],[.981,1.827],[.986,1.768]],
  },
  removePipe:(x,y,z)=>x<.109&&y>.311&&y<.400&&z< -1.977,
  pipes:{
    center:{ports:[[0,.356,-2.100]],mouth:[.134,.066],frame:[.143,.074],
      depth:.046,seat:(u,v)=>[u*.64,.355+v*.45,-1.988]},
    dual:{ports:[[-.30,.301,-2.121],[.30,.301,-2.121]],rake:0,depth:.067,
      mouth:[.076,.076],frame:[.084,.084]},
    quad:{ports:[[-.364,.296,-2.121],[-.256,.296,-2.121],[.256,.296,-2.121],[.364,.296,-2.121]],
      mouth:[.049,.038,.009],frame:[.111,.047,.014],rake:0,depth:.067},
  },
  seat:(u,v,side)=>[side*.30+u*.035,.34+v*.04,-1.77235+.036094*side*u*.035-2.223665*v*.04],
};
