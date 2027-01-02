// Complete derived chart points without replacing imported ephemeris values.
// Where-and-When skies own their derived mean Black Moon Lilith and recalculate it
// from the chart instant; imported ephemeris Lilith values remain authoritative.
(function(){
  'use strict';
  if(window.__relphiSkyExtraPointsV3)return;
  window.__relphiSkyExtraPointsV3=true;
  window.__relphiSkyExtraPointsV2=true;

  const KEYS={A:'relphiSkyChartA',B:'relphiSkyChartB'};
  const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const MEAN_LUNAR_INCLINATION=5.1453964;
  let running=false;
  const norm=value=>((Number(value)%360)+360)%360;
  const rad=value=>Number(value)*Math.PI/180;
  const deg=value=>Number(value)*180/Math.PI;
  const signedDifference=(a,b)=>((Number(a)-Number(b)+540)%360)-180;
  const BASE_SKY_NAMES=new Set(['sun','moon','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto','asc','ascendant','rising','ac','mc','midheaven','mediumcoeli']);
  const baseSkyName=value=>String(value||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
  function hasBaseSky(payload){
    if(!payload||typeof payload!=='object')return false;
    const source=[payload.placements,payload.positions,payload.points,payload.bodies]
      .find(candidate=>candidate&&typeof candidate==='object'&&!Array.isArray(candidate));
    if(!source)return false;
    return Object.entries(source).some(([key,item])=>{
      if(!item||typeof item!=='object'||Array.isArray(item))return false;
      const id=baseSkyName(item.name||item.label||item.body||item.planet||item.point||item.id||item.glyphId||key);
      if(!BASE_SKY_NAMES.has(id))return false;
      return Number.isFinite(Number(item.longitude))||
        !!String(item.sign||item.zodiac||'').trim()||
        (item.degree!==''&&item.degree!=null&&Number.isFinite(Number(item.degree)));
    });
  }

  function read(key){try{return JSON.parse(window.RelphiSkyWorkingStorage.getItem(key)||'null')}catch(_){return null}}
  function write(key,value){window.RelphiSkyWorkingStorage.setItem(key,JSON.stringify(value))}
  function placement(name,longitude,source){
    const value=norm(longitude),signIndex=Math.floor(value/30),within=value-signIndex*30,degree=Math.floor(within),minutes=(within-degree)*60,minute=Math.floor(minutes),second=Math.round((minutes-minute)*60);
    return{name,longitude:value,sign:SIGNS[signIndex],degree,minute,second,source};
  }
  function sourceOf(payload){
    if(!payload||typeof payload!=='object')return{};
    if(payload.placements&&typeof payload.placements==='object'&&!Array.isArray(payload.placements))return payload.placements;
    payload.placements={};return payload.placements;
  }
  function findEntry(source,names){
    const wanted=names.map(name=>String(name).toLowerCase().replace(/[^a-z0-9]/g,''));
    return Object.entries(source).find(([key,item])=>wanted.includes(String(item?.name||item?.label||key).toLowerCase().replace(/[^a-z0-9]/g,'')))||null;
  }
  function find(source,names){return findEntry(source,names)?.[1]||null}
  function julianCenturies(date){return((date.getTime()/86400000+2440587.5)-2451545)/36525}

  function meanNode(date){
    const T=julianCenturies(date);
    return norm(125.04452-1934.136261*T+0.0020708*T*T+(T*T*T)/450000);
  }

  // Mean Black Moon Lilith is the mean lunar apogee projected onto the ecliptic.
  // The earlier implementation returned the unprojected mean apsidal longitude,
  // which can differ by several arcminutes and can cross a displayed minute boundary.
  function meanLilith(date){
    const T=julianCenturies(date);
    const perigee=83.3532465+4069.0137287*T-0.01032*T*T-(T*T*T)/80053+(T*T*T*T)/18999000;
    const apogee=norm(perigee+180);
    const node=meanNode(date);
    const relative=rad(norm(apogee-node));
    const projected=deg(Math.atan2(
      Math.sin(relative)*Math.cos(rad(MEAN_LUNAR_INCLINATION)),
      Math.cos(relative)
    ));
    return norm(projected+node);
  }

  // Standard tropical Vertex geometry, equivalent to Swiss Ephemeris' Vertex construction:
  // use local ARMC minus 90 degrees with the complementary geographic latitude.
  function vertexLongitude(date,latitude,longitude){
    if(!window.Astronomy)return NaN;
    const lat=Number(latitude),lon=Number(longitude);
    if(!Number.isFinite(lat)||!Number.isFinite(lon))return NaN;
    const armc=norm(window.Astronomy.SiderealTime(date)*15+lon);
    const epsilon=Number(window.Astronomy.e_tilt(date).tobl);
    if(!Number.isFinite(armc)||!Number.isFinite(epsilon))return NaN;

    const x=norm(armc-90);
    const poleLatitude=lat>=0?90-lat:-90-lat;
    const numerator=Math.sin(rad(x));
    const denominator=Math.cos(rad(epsilon))*Math.cos(rad(x))-Math.sin(rad(epsilon))*Math.tan(rad(poleLatitude));
    let vertex=norm(deg(Math.atan2(numerator,denominator)));

    if(Math.abs(lat)<=epsilon){
      const mc=norm(deg(Math.atan2(Math.sin(rad(armc)),Math.cos(rad(armc))*Math.cos(rad(epsilon)))));
      if(signedDifference(vertex,mc)>0)vertex=norm(vertex+180);
    }
    return vertex;
  }

  function houseFor(value,cusps){
    for(let index=0;index<12;index++){
      const start=norm(cusps[index]),span=norm(cusps[(index+1)%12]-start)||30;
      if(norm(Number(value)-start)<span)return index+1;
    }
    return 12;
  }

  function ownsDerivedPoints(profile){
    const source=String(profile?.source||'').trim().toLowerCase();
    return source==='where-when-v1'||source==='where-when-v2'||source==='where-when-v3'||source==='here-and-now';
  }

  function enrich(payload,{reading=false}={}){
    if(!payload||!hasBaseSky(payload))return false;
    const before=JSON.stringify(payload),profile=payload.calcProfile&&typeof payload.calcProfile==='object'?payload.calcProfile:{};
    const timeUnknown=profile.timeUnknown===true||payload.timeUnknown===true;
    if(!timeUnknown)window.RelphiAnglePlacements?.normalizePayload(payload);
    const placements=sourceOf(payload);
    if(timeUnknown){
      profile.timeUnknown=true;
      const unavailable=new Set(['ascendant','asc','rising','ac','descendant','dsc','desc','dc','midheaven','mediumcoeli','mc','ic','imumcoeli','vertex','vx','antivertex','avx','partoffortune','fortune','pof','parsfortunae']);
      for(const [key,item] of Object.entries(placements)){
        if([key,item?.name,item?.label,item?.id,item?.glyphId].some(value=>unavailable.has(baseSkyName(value))))delete placements[key];
        else if(item&&typeof item==='object'){delete item.house;delete item.houseNumber;delete item.house_number;}
      }
      payload.houseCusps=[];
      profile.houseCusps=[];
      profile.cusps=[];
      profile.houseSystem='none';
    }
    const asc=find(placements,['Ascendant','ASC','Rising']),mc=find(placements,['Midheaven','Medium Coeli','MC']),sun=find(placements,['Sun']),moon=find(placements,['Moon']);
    const explicitInstantRaw=profile.instant||profile.dateISO||placements._houseContext?.dateISO||profile.dateTime||payload.instant||payload.dateTime;
    const explicitInstant=explicitInstantRaw?new Date(explicitInstantRaw):null;
    const hasExplicitInstant=!!(explicitInstant&&!Number.isNaN(explicitInstant.getTime()));
    const instant=hasExplicitInstant?explicitInstant:new Date();

    if(asc&&Number.isFinite(Number(asc.longitude))&&!find(placements,['Descendant','DSC']))placements.Descendant=placement('Descendant',Number(asc.longitude)+180,'derived-angle');
    if(mc&&Number.isFinite(Number(mc.longitude))&&!find(placements,['IC','Imum Coeli']))placements['Imum Coeli']=placement('Imum Coeli',Number(mc.longitude)+180,'derived-angle');
    if((hasExplicitInstant||!reading)&&!find(placements,['North Node','True Node','Mean Node']))placements['North Node']=placement('North Node',meanNode(instant),'mean-node');
    if(find(placements,['North Node','True Node','Mean Node'])&&!find(placements,['South Node']))placements['South Node']=placement('South Node',Number(find(placements,['North Node','True Node','Mean Node']).longitude)+180,'mean-node-opposition');

    const lilithEntry=findEntry(placements,['Lilith','Black Moon Lilith','BML']);
    const lilith=lilithEntry?.[1]||null;
    const lilithWasDerived=!!(lilith&&(lilith.source==='mean-lunar-apogee'||lilith.source==='mean-lunar-apogee-projected'||profile.extraPoints?.lilith==='mean'));
    const calculatedSky=ownsDerivedPoints(profile);

    // A newly calculated Where-and-When sky may never inherit a previous Lilith.
    // Imported ephemeris skies keep a supplied Lilith; calculated skies recalculate
    // the mean projected apogee from their own instant every time.
    if(hasExplicitInstant&&(calculatedSky||!lilith||lilithWasDerived)){
      const key=lilithEntry?.[0]||'Lilith';
      placements[key]=placement('Lilith',meanLilith(explicitInstant),'mean-lunar-apogee-projected');
    }else if(!hasExplicitInstant&&lilithWasDerived&&lilithEntry){
      delete placements[lilithEntry[0]];
    }

    const vertexEntry=findEntry(placements,['Vertex']);
    const vertex=vertexEntry?.[1]||null;
    const vertexWasDerived=!!(vertex&&['prime-vertical','prime-vertical-swiss'].includes(vertex.source));
    const latitude=profile.latitude==null||profile.latitude===''?NaN:Number(profile.latitude),longitude=profile.longitude==null||profile.longitude===''?NaN:Number(profile.longitude);
    const hasVertexInputs=!timeUnknown&&hasExplicitInstant&&Number.isFinite(latitude)&&Number.isFinite(longitude)&&!!window.Astronomy;
    if(hasVertexInputs&&(!reading||calculatedSky||!vertex)){
      const value=vertexLongitude(explicitInstant,latitude,longitude);
      if(Number.isFinite(value)){
        const key=vertexEntry?.[0]||'Vertex';
        placements[key]=placement('Vertex',value,'prime-vertical-swiss');
      }
    }else if(!hasVertexInputs&&vertexWasDerived&&vertexEntry){
      delete placements[vertexEntry[0]];
    }

    const resolvedVertex=find(placements,['Vertex']);
    const antiVertexEntry=findEntry(placements,['Anti-Vertex','Anti Vertex','Antivertex','AVx']);
    if(!timeUnknown&&resolvedVertex&&Number.isFinite(Number(resolvedVertex.longitude))){
      const key=antiVertexEntry?.[0]||'Anti-Vertex';
      placements[key]=placement('Anti-Vertex',Number(resolvedVertex.longitude)+180,'vertex-opposition');
    }else if(antiVertexEntry?.[1]?.source==='vertex-opposition'){
      delete placements[antiVertexEntry[0]];
    }

    if(!timeUnknown&&!find(placements,['Part of Fortune'])&&asc&&sun&&moon){
      let day=norm(Number(sun.longitude)-Number(asc.longitude))>=180;
      try{
        if(window.SunCalc&&Number.isFinite(Number(profile.latitude))&&Number.isFinite(Number(profile.longitude))){
          day=window.SunCalc.getPosition(instant,Number(profile.latitude),Number(profile.longitude)).altitude>0;
        }
      }catch(_){}
      placements['Part of Fortune']=placement(
        'Part of Fortune',
        day?Number(asc.longitude)+Number(moon.longitude)-Number(sun.longitude):Number(asc.longitude)+Number(sun.longitude)-Number(moon.longitude),
        day?'day-fortune':'night-fortune'
      );
    }

    // Additional Hermetic Lots share the Calculate engine. Only the working
    // sky's explicit preference can materialize them as placements.
    const calculator=window.RelphiSkyCalculations;
    if(calculator){
      const extraIds=new Set(calculator.lotIds.slice(1));
      for(const [key,item] of Object.entries(placements)){
        const id=window.RelphiGlyphRegistry?.resolve?.(item?.glyphId||item?.name||key)?.id;
        if(extraIds.has(id))delete placements[key];
      }
      if(!timeUnknown&&profile.showHermeticLots===true){
        const points=hermeticInputs(placements);
        try{
          for(const lot of calculator.lots(points)){
            if(lot.id==='part-of-fortune')continue;
            const name='Part of '+lot.name;
            placements[name]={...placement(name,lot.longitude,'hermetic-lot-paulus'),glyphId:lot.id};
          }
        }catch(_){}
      }
    }

    const cusps=profile.houseCusps||profile.cusps||payload.houseCusps;
    if(Array.isArray(cusps)&&cusps.length===12){
      Object.values(placements).forEach(item=>{if(Number.isFinite(Number(item?.longitude)))item.house=houseFor(Number(item.longitude),cusps)});
    }

    const finalLilith=find(placements,['Lilith','Black Moon Lilith','BML']);
    const finalVertex=find(placements,['Vertex']);
    profile.extraPoints={
      nodes:'mean',
      lilith:finalLilith?(['mean-lunar-apogee','mean-lunar-apogee-projected'].includes(finalLilith.source)?'mean':'provided'):'not-provided',
      lilithMethod:finalLilith?.source==='mean-lunar-apogee-projected'?'mean-lunar-apogee-projected':'',
      vertex:finalVertex?(finalVertex.source==='prime-vertical-swiss'?'calculated':'provided'):'not-provided',
      antiVertex:finalVertex?'derived-opposition':'not-provided',
      partOfFortune:find(placements,['Part of Fortune'])?'calculated':'not-provided',
      chiron:(()=>{const item=find(placements,['Chiron']);return item?(['swiss-ephemeris-chiron','jpl-horizons-local-ephemeris'].includes(item.source)?'calculated':'provided'):'not-provided'})()
    };
    payload.calcProfile=profile;
    return before!==JSON.stringify(payload);
  }

  function hermeticInputs(placements){
    return ['Ascendant','Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Part of Fortune'].flatMap(name=>{
      const item=find(placements,name==='Ascendant'?['Ascendant','ASC','Rising']:[name]);
      const value=item?.longitude;
      if(value==null||value===''||!Number.isFinite(Number(value)))return [];
      return [{id:name.toLowerCase().replace(/ /g,'-'),longitude:Number(value),source:item.source}];
    });
  }
  function setHermeticLots(slot,visible){
    const key=KEYS[slot],payload=key&&read(key);
    if(!payload||payload.calcProfile?.timeUnknown===true)return false;
    payload.calcProfile={...payload.calcProfile,showHermeticLots:visible===true};
    enrich(payload);write(key,payload);
    window.dispatchEvent(new StorageEvent('storage',{key,newValue:JSON.stringify(payload)}));
    return true;
  }

  function run(){
    if(running)return false;
    running=true;
    try{
      let changed=false;
      Object.values(KEYS).forEach(key=>{
        const payload=read(key);
        if(payload&&enrich(payload)){write(key,payload);changed=true}
      });
      if(changed)window.dispatchEvent(new Event('storage'));
      return changed;
    }finally{
      running=false;
    }
  }
  function storageChanged(event){
    if(!event.key||Object.values(KEYS).includes(event.key))run();
  }
  function start(){
    // Normalize stored sky state before the foundation consumes it. Derived points
    // are state preparation, not a post-render repair pass.
    run();
    window.addEventListener('storage',storageChanged);
  }
  window.RelphiSkyExtraPoints=Object.freeze({enrich,run,setHermeticLots});
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname))return;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();