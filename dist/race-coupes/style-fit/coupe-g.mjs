// Tuck the neck behind the opening and above the inclined diffuser rail.
const shoulder=(u,v,side)=>[side*.708+u*.15,.333+v*.22,-2.080];

// Let the broad nose taper early before the two vertical lights.
export default {
  height:{low:.018,dropped:.035},
  arch:{start:.45,end:.57,bottom:.34,top:.80,free:.004},
  glass:{},
  blade:{
    deck:.09123045,back:1.565,rise:.122,rollStart:.69,rollSpan:.31,
    half:[[0,2.266],[.18,2.255],[.35,2.228],[.49,2.184],[.61,2.126],
      [.72,2.048],[.82,1.949],[.91,1.837],[.975,1.753],[1.002,1.685],[1.006,1.626]],
    pads:[[.401,1.907,.110,.061,.1075634]],
  },
  removePipe:(x,y,z)=>x<.113&&y>.309&&y<.403&&z< -1.830,
  pipes:{
    center:{ports:[[0,.355,-2.072]],mouth:[.148,.066],frame:[.158,.075],depth:.037,
      seat:(u,v)=>[u*.62,.356+v*.51,-1.932340]},
    dual:{ports:[[-.601,.334,-2.141],[.601,.334,-2.141]],mouth:[.086,.086],frame:[.093,.093],rake:.075,shoulder},
    quad:{ports:[[-.641,.319,-2.1352],[-.513,.351,-2.1448],[.513,.351,-2.1448],[.641,.319,-2.1352]],
      mouth:[.058,.037,.011],frame:[.130,.046,.017],slope:.25,rake:.075,shoulder},
  },
  // Keep the neck on the recessed panel just inside the lower lamp point.
  seat:(u,v,side)=>[side*.708+u*.125,.333+v*.19,-1.966295-.045965*v*.19],
};
