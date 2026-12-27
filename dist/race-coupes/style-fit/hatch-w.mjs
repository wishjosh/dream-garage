// Keep the white edge below the grille and turn up outside the corner ducts.
export default {
  height:{low:.008,dropped:.016},
  arch:{start:.63,end:.71,bottom:.36,top:.86,free:.002},
  blade:{
    deck:.071819,back:1.609,rise:.122,rollStart:.70,rollSpan:.30,
    half:[[0,2.185],[.22,2.180],[.42,2.166],[.55,2.145],[.69,2.101],
      [.81,2.050],[.91,1.982],[.979,1.885],[1.013,1.804],[1.025,1.734],[1.029,1.666]],
    pads:[[.695,1.942,.080,.036,.09133]],
  },
  removePipe:(x,y,z)=>x>.468&&x<.674&&y>.161&&y<.276&&z< -1.946,
  pipes:{
    center:{ports:[[0,.231,-2.164]],mouth:[.156,.078],frame:[.165,.087],
      seat:(u,v)=>[u*.52,.265+v*.38,-1.905262]},
    dual:{ports:[[-.555,.220,-2.083],[.555,.220,-2.083]],mouth:[.094,.094],frame:[.101,.101],rake:.06},
    quad:{ports:[[-.613,.214,-2.083],[-.467,.214,-2.083],[.467,.214,-2.083],[.613,.214,-2.083]],
      mouth:[.066,.045,.012],frame:[.148,.054,.019],rake:0},
  },
  seat:(u,v,side)=>[side*.535+u*.48,.252+v*.35,-1.905262],
};
