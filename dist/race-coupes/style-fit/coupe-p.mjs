// The broad tail has a flat centre recess and a second ledge above each diffuser.
export default {
  height:{low:.018,dropped:.034},
  arch:{start:.64,end:.82,bottom:.34,top:.81,free:.005,
    fitInner(p,i,x,y,z,depth){
      if(x>.72&&x<.80&&y>.355&&y<.59&&z>1.04&&z<1.23)
        return p.setY(i,y+depth);
      if(Math.abs(x-.6357)<.0005&&y>.099&&y<.75&&z>.87&&z<1.66)
        return p.setX(i,Math.sign(p.getX(i))*.578);
      if(Math.abs(x-.6328)<.0005&&y>.08&&y<.205&&z>.85&&z<1.70)
        return p.setX(i,Math.sign(p.getX(i))*.575);
    }},
  glass:{blue:.49,gold:.54},
  blade:{
    deck:.09510,back:1.702,rise:.147,rollStart:.70,rollSpan:.30,
    half:[[0,2.356],[.20,2.349],[.40,2.329],[.58,2.283],[.711,2.208],
      [.803,2.119],[.865,2.025],[.927,1.958],[.964,1.895],[.979,1.824],[.981,1.763]],
    pads:[[.058,2.160,.048,.061,.10232]],
  },
  removePipe:(x,y,z)=>x>.027&&x<.191&&y>.330&&y<.493&&z< -1.999,
  pipes:{
    center:{ports:[[0,.414,-2.112]],mouth:[.197,.078],frame:[.209,.090],
      seat:(u,v)=>[u*.75,.414+v*.54,-2.02305]},
    dual:{ports:[[-.368,.460,-2.157],[.368,.460,-2.157]],
      mouth:[.083,.083],frame:[.092,.092],rake:.11,
      shoulder:(u,v,side,x)=>[x+u*.54,.465+v*.34,-2.107+side*.11*u*.54]},
    quad:{ports:[[-.433,.470,-2.14985],[-.303,.470,-2.16415],[.303,.470,-2.16415],[.433,.470,-2.14985]],
      mouth:[.059,.039,.009],frame:[.134,.048,.014],rake:.11},
  },
  seat:(u,v,side)=>[side*.368+u*.13,.454+v*.12,-1.94755+side*.10990*u*.13],
};
