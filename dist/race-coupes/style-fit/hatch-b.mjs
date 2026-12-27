// Keep the two V-shaped supports attached to the splitter, including when torn.
const deckLevels=[.075702,.081525,.097054,.102877];
export default {
  height:{low:.006,dropped:.012},
  arch:{start:.63,end:.71,bottom:.36,top:.85,free:.016},
  removeBlade:(i,{attributes:{position,carPart}})=>carPart.getX(i)===3&&
    deckLevels.some(y=>Math.abs(position.getY(i)-y)<.00001),
  blade:{
    deck:.086377,back:1.495,rise:.083,rollStart:.76,rollSpan:.24,
    half:[[0,2.267],[.16,2.257],[.34,2.227],[.51,2.178],[.65,2.124],
      [.78,2.066],[.90,2.001],[.967,1.938],[.996,1.859],[1.007,1.744],[1.012,1.560]],
  },
  removePipe:(x,y,z)=>x>.475&&x<.696&&y>.458&&y<.524&&z< -1.995,
  pipes:{
    center:{ports:[[0,.351,-2.266]],mouth:[.165,.079],frame:[.174,.088],
      seat:(u,v)=>[u*.52,.377+v*.38,-2.080772+.089208*Math.abs(u)*.52-.029867*v*.38]},
    dual:{ports:[[-.657,.406,-2.134],[.657,.406,-2.134]],mouth:[.096,.096],frame:[.103,.103],rake:.32},
    quad:{ports:[[-.710,.424,-2.1146],[-.570,.424,-2.1594],[.570,.424,-2.1594],[.710,.424,-2.1146]],
      mouth:[.064,.041,.012],frame:[.144,.050,.018],rake:.32},
  },
  seat:(u,v,side)=>[side*.692+u*.18,.403+v*.20,-2.003957+side*.43429*u*.18-.01898*v*.20],
};
