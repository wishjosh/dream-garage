// Broad, almost straight grille. Curl the corners beyond the two red uprights.
export default {
  height:{low:.008,dropped:.016},
  arch:{start:.63,end:.71,bottom:.36,top:.85,free:.002},
  blade:{
    deck:.072789,back:1.645,rise:.120,rollStart:.70,rollSpan:.30,
    half:[[0,2.140],[.25,2.137],[.46,2.130],[.59,2.117],[.73,2.086],
      [.82,2.048],[.90,1.993],[.971,1.915],[1.005,1.836],[1.018,1.769],[1.020,1.705]],
    pads:[[.732,1.916,.063,.052,.09805]],
  },
  removePipe:(x,y,z)=>x<.119&&y>.295&&y<.403&&z< -1.924,
  pipes:{
    center:{ports:[[0,.346,-2.129]],mouth:[.147,.070],frame:[.154,.077],
      seat:(u,v)=>[u*.64,.346+v*.50,-1.941402+Math.abs(u)*.64*.01064]},
    dual:{ports:[[-.705,.371,-2.066],[.705,.371,-2.066]],mouth:[.088,.088],frame:[.096,.096],rake:.12},
    quad:{ports:[[-.765,.369,-2.05884],[-.629,.369,-2.07516],[.629,.369,-2.07516],[.765,.369,-2.05884]],
      mouth:[.061,.040,.011],frame:[.138,.048,.018],rake:.12},
  },
  // Flat seat on the lower grille, between the horizontal bars.
  seat:(u,v,side)=>[side*.690+u*.28,.380+v*.23,-1.938941+side*.11617*u*.28+.03199*v*.23],
};
