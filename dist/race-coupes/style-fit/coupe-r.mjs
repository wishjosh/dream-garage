// The bumper posts turn outwards. Hold the blade under their lowest corners.
export default {
  height:{low:.016,dropped:.031},
  arch:{start:.45,end:.55,bottom:.35,top:.81,free:.003},
  glass:{},
  blade:{
    deck:.0892894,back:1.639,rise:.135,rollStart:.66,rollSpan:.34,
    half:[[0,2.285],[.165,2.272],[.32,2.242],[.47,2.191],[.60,2.130],
      [.74,2.046],[.86,1.966],[.944,1.893],[.990,1.823],[1.007,1.757],[1.010,1.694]],
    pads:[[.497,1.980,.106,.075,.1042607]],
  },
  removePipe:(x,y,z)=>Math.hypot(x-.621144,y-.306678)<.0691&&z< -1.988,
  pipes:{
    // Keep the central socket between the inner two diffuser vanes.
    center:{ports:[[0,.311,-2.193]],mouth:[.121,.073],frame:[.130,.081],depth:.043,
      seat:(u,v)=>[u*.72,.350+v*.245,-1.897225-2.086235*v*.245]},
    dual:{ports:[[-.640,.313,-2.222],[.640,.313,-2.222]],mouth:[.083,.083],frame:[.090,.090],rake:.13},
    quad:{ports:[[-.707,.298,-2.20942],[-.575,.314,-2.22658],[.575,.314,-2.22658],[.707,.298,-2.20942]],
      mouth:[.060,.039,.010],frame:[.134,.048,.017],slope:4/33,rake:.13},
  },
  seat:(u,v,side)=>[side*.690+u*.165,.300+v*.23,-2.034147+side*.141327*u*.165-.026377*v*.23],
};
