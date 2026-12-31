// IDs are permanent save keys. File prefixes must be unique even across series.
const wings=Object.freeze({none:'없음',stock:'원래 날개',low:'낮음',lip:'작은 꼬리'});
function car(id,name,series,description,price,paint,values,options){
  const [force,maxSpeed,grip,brake]=values;
  return Object.freeze({id,name,series,description,price,paint,traits:Object.freeze({force,maxSpeed,grip,brake}),
    file:id,thumbnail:id+'.webp',wings,decals:{},driver:false,accent:'#edf1f4',...options,size:Object.freeze(options.size)});
}
// Existing body-space coordinates in metres. New cars derive these from metrics.json
// at build time. Supply only the ink fields that need adjustment in row.decals.
const greenFit={
  mount:{supportX:.351,tailY:.69,tailZ:-1.984,noseY:.105,noseZ:1.92,width:.93},
  hood:{height:.99,forward:.93,lateral:.04},pipes:[.673,.418,-2.085],
  ink:{doorY:.446,doorZ:-.019,doorSize:[.58,.37],hoodZ:1.689,roofZ:.043,roofY:.81,stickerY:.51}
};
// sourcePaint is the colour in the car's own file (metrics.json) where the game paints it another way.
// detailInk repaints the calipers and centre rings that carry the car's colour in that file.
export const CATALOGUE=Object.freeze([
  car('coupe-c','스프린트 쿠페','각진 쿠페','고르게 달려요',0,'#EC5F0E',[1,1,1,1],{
    size:[1.015,1.04,1.05],ready:true,sourcePaint:'#F16203',file:'c',accent:'#172937',keyline:'#edf1f4',numberInk:'#172937',orangePaint:true,glassOpacity:.60,
    hood:{height:1.16,forward:.90,lateral:.04},decals:{doorZ:.15,sideZ:.55,stickerY:.557},
  }),
  car('coupe-d','하이퍼카','곡면','긴 직선에서 특히 빨라요',4800,'#729A08',[1.185,1.115,1.002,1.019],{
    size:[1.02,1.12,1.10],ready:true,file:'d',swatch:'#7CA80C',green:true,fit:greenFit,tail:[.55,.216,.562,.078]}),
  car('coupe-g','그랜드 투어러','각진 쿠페','직선이 빨라요',3200,'#F5A806',[1.116,1.1,1.025,1.035],{
    size:[1.025,1.03,1.05],ready:true,sourcePaint:'#FFAE00',goldPaint:true,glassOpacity:.60,
    hood:{height:1.16,forward:.90,lateral:.04},decals:{sideZ:.315,stickerY:.63},
    // Vertical lens centre line, from the lower tip to the shoulder (y0,y1,x0,x1).
    verticalTail:true,tailStep:[.278,.761,.79,.649],tailRecess:.067,
  }),
  car('coupe-r','스포츠 쿠페','각진 쿠페','출발이 가벼워요',1800,'#B00E44',[1.061,1.01,1.011,1.016],{
    size:[1.03,1,1.04],ready:true,sourcePaint:'#D90350',detailInk:'#BC1A50',magentaPaint:true,glassOpacity:.60,
    hood:{height:1.13,forward:.90,lateral:.04},decals:{doorZ:.05,sideZ:-.435,stickerY:.66},
    // Upper and lower prongs of each rear lens (x0,x1,y0,y1).
    tailFork:[.581,.755,.727,.717],tailStep:[.55,.804,.620,.649],tailRecess:.052,
  }),
  car('coupe-s','스피드스터','곡면','잘 돌고 잘 멈춰요',3000,'#046E68',[1.135,1.045,.985,1.028],{
    size:[1.015,1.03,1.04],ready:true,sourcePaint:'#037E83',detailInk:'#0A7A74',swatch:'#12908A',finish:'metallic',driver:true,glassOpacity:.30,tealPaint:true,
    hood:{height:1.12,forward:.90,lateral:.04},decals:{doorZ:.17,sideZ:.55,stickerY:.552},
    tailStep:[.30,.75,.501,.575],tailRecess:.068,
  }),
  car('coupe-p','슈퍼카','곡면','고르게 달리고 몰기 쉬워요',0,'#52148C',[1.053,1.048,.972,1.005],{
    size:[1.025,1,1.03],ready:true,sourcePaint:'#6003B4',detailInk:'#6B35B0',swatch:'#6E2BB4',finish:'metallic',deepPaint:true,glassOpacity:.55,
    wings:Object.freeze({none:wings.none,low:wings.low,lip:wings.lip}),
    hood:{height:1.03,forward:.90,lateral:.04},decals:{doorZ:.135,sideZ:.515,stickerY:.655},
    tailStep:[.147,.81,.628,.716],
  }),
  car('hatch-r','투어링 해치','해치백','잘 멈춰요',0,'#CB0810',[1,.99,1,1.05],{
    size:[.955,.98,1],ready:true,sourcePaint:'#D4020D',redPaint:true,glassOpacity:.60,
    hood:{height:1.16,forward:.90,lateral:.04},decals:{doorZ:.085,sideZ:.49,stickerY:.54},
    grille:{front:1.7,bottom:.103,top:.45},
    // Centre of the tapered lenses. Keep their narrow black surround unlit.
    tailStep:[.425,.608,.772,.805],tailRecess:.047,
  }),
  car('hatch-b','머슬 해치','해치백','가속이 빨라요',1000,'#0F42AC',[1.106,1,1.013,1.02],{
    size:[.965,.98,.98],ready:true,sourcePaint:'#0121D0',detailInk:'#2457BC',swatch:'#1A55C4',finish:'metallic',deepPaint:true,glassOpacity:.60,
    hood:{height:1.13,forward:.90,lateral:.04},decals:{doorZ:.065,sideZ:.47,stickerY:.59},
    tailStep:[.34,.853,.685,.813],
  }),
  car('hatch-w','핫 해치','해치백','코너에 강해요',2000,'#E3E2E6',[1.1,1.012,1.036,1.025],{
    size:[.97,.98,1],ready:true,accent:'#172937',whitePaint:true,
    decals:{doorZ:.145,sideZ:.55,stickerY:.715},wiperY:.78,
    // Inner and outer bends of the stepped LED in body space (x0,x1,y0,y1).
    tailStep:[.554,.607,.7265,.774],
  }),
]);
export const byCar=fn=>Object.freeze(Object.fromEntries(CATALOGUE.map(row=>[row.id,fn(row)])));
export const VEHICLES=byCar(row=>row);
// Width, height, length relative to the authored mesh. Never rescale the handling rig.
const unit=Object.freeze([1,1,1]);
export const carSize=id=>VEHICLES[id]?.size??unit;
export const ACTIVE_CARS=Object.freeze(CATALOGUE.filter(row=>row.ready).map(row=>row.id));
export const DEFAULT_CAR=ACTIVE_CARS.find(id=>!VEHICLES[id].price);
export const ASSET_VERSION='canyon-camera-1';

// One race clock for the whole field. The first car in each list is always free.
export const TOURNAMENTS = Object.freeze([
  {id:'hatch', name:'해치백 투어링', cars:['hatch-r','hatch-b','hatch-w'], lapFactor:1.045},
  {id:'gt', name:'GT 레이싱', cars:['coupe-c','coupe-r','coupe-g'], lapFactor:1},
  {id:'hyper', name:'하이퍼 레이싱', cars:['coupe-p','coupe-s','coupe-d'], lapFactor:.962},
].map(row=>Object.freeze({...row,cars:Object.freeze(row.cars)})));
const byModel=new Map(TOURNAMENTS.flatMap(row=>row.cars.map(id=>[id,row])));
export const tournamentOf = car => byModel.get(car) ?? byModel.get(DEFAULT_CAR);
