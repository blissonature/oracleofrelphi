'use strict';
(function(){
if(window.RelphiSkyCalculation)return;
  const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const SKY_CALC_BODIES = ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto'];
  function normDeg(value) {
    const number = Number(value) || 0;
    return ((number % 360) + 360) % 360;
  }
  function cloneBoardValue(value, fallback = {}) {
    try { return JSON.parse(JSON.stringify(value == null ? fallback : value)); }
    catch (error) { return JSON.parse(JSON.stringify(fallback)); }
  }
  function longitudeToPlacement(longitude, minuteStyle = 'nearest') {
    const lon = normDeg(longitude);
    const signIndex = Math.floor(lon / 30);
    const sign = SIGNS[signIndex] || 'Aries';
    const within = lon - signIndex * 30;
    let degree = Math.floor(within);
    const rawMinute = (within - degree) * 60;
    // Planet tables in the user's canonical chart show completed arcminutes
    // rather than rounding a partial minute upward. Angles keep nearest-minute
    // labels because their displayed value is coordinate-sensitive.
    let minute = minuteStyle === 'completed'
      ? Math.floor(rawMinute + 1e-9)
      : Math.round(rawMinute);
    if (minute >= 60) { minute = 0; degree += 1; }
    if (degree >= 30) { degree = 0; }
    return { sign, degree, minute, longitude: Number(lon.toFixed(6)) };
  }
  function zodiacSignedDelta(fromLongitude, toLongitude) {
    return ((normDeg(toLongitude) - normDeg(fromLongitude) + 540) % 360) - 180;
  }
  function astronomyBodyForName(body) {
    const A = window.Astronomy;
    return A?.Body?.[body] || body;
  }
  function astronomyLongitude(body, date) {
    const A = window.Astronomy;
    if (!A) throw new Error('Astronomy Engine is not loaded.');
    const astroBody = astronomyBodyForName(body);
    if (body === 'Moon' && typeof A.EclipticGeoMoon === 'function') return normDeg(A.EclipticGeoMoon(date).lon);
    // Use apparent geocentric ecliptic longitude for every planet.
    // Astronomy.EclipticLongitude is heliocentric for planets and is not suitable for natal/transit chart placement.
    const vec = A.GeoVector(astroBody, date, true);
    return normDeg(A.Ecliptic(vec).elon);
  }
  function calculatedMotionForBody(body, date) {
    const sampleHours = body === 'Moon' ? 6 : 24;
    const before = new Date(date.getTime() - sampleHours * 60 * 60 * 1000);
    const after = new Date(date.getTime() + sampleHours * 60 * 60 * 1000);
    const lonBefore = astronomyLongitude(body, before);
    const lonAfter = astronomyLongitude(body, after);
    const delta = zodiacSignedDelta(lonBefore, lonAfter);
    const speed = delta / ((sampleHours * 2) / 24);
    const stationThreshold = body === 'Moon' ? 0.05 : 0.03;
    return {
      retrograde: speed < -stationThreshold,
      station: Math.abs(speed) <= stationThreshold,
      motionSpeedDegPerDay: Number(speed.toFixed(4)),
      motionSource: 'Astronomy Engine',
      sampleHours
    };
  }
  function localSiderealDegrees(date, longitude) {
    const A = window.Astronomy;
    if (!A || typeof A.SiderealTime !== 'function') throw new Error('Astronomy Engine sidereal time is not available.');
    return normDeg(A.SiderealTime(date) * 15 + Number(longitude || 0));
  }
  function trueObliquityDegrees(date) {
    const A = window.Astronomy;
    if (!A || typeof A.e_tilt !== 'function') throw new Error('Astronomy Engine obliquity data is not available.');
    return Number(A.e_tilt(date).tobl);
  }
  function ascendantLongitude(date, latitude, longitude) {
    const theta = localSiderealDegrees(date, longitude) * Math.PI / 180;
    const phi = Number(latitude) * Math.PI / 180;
    const eps = trueObliquityDegrees(date) * Math.PI / 180;
    return normDeg(Math.atan2(-Math.cos(theta), Math.sin(theta) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps)) * 180 / Math.PI + 180);
  }
  function midheavenLongitude(date, longitude) {
    const theta = localSiderealDegrees(date, longitude) * Math.PI / 180;
    const eps = trueObliquityDegrees(date) * Math.PI / 180;
    return normDeg(Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(eps)) * 180 / Math.PI);
  }
  function wholeSignHouseNumber(risingSign, sign) {
    if (!risingSign || !sign) return null;
    const risingIndex = SIGNS.indexOf(risingSign);
    const signIndex = SIGNS.indexOf(sign);
    if (risingIndex < 0 || signIndex < 0) return null;
    return ((signIndex - risingIndex + 12) % 12) + 1;
  }
  function normalizeSkyHouseSystem(system) {
    if (window.RelphiHouseSystems?.normalizeSystem) return window.RelphiHouseSystems.normalizeSystem(system);
    const s = String(system || 'whole-sign').trim().toLowerCase().replace(/\s+/g, '-');
    if (/^whole/.test(s)) return 'whole-sign';
    if (/^equal/.test(s)) return 'equal-house';
    if (/porphyry/.test(s)) return 'porphyry';
    if (/placidus/.test(s)) return 'placidus';
    if (/alc?habitius|alcabitius/.test(s)) return 'alcabitius';
    if (/regio/.test(s)) return 'regiomontanus';
    if (/campanus/.test(s)) return 'campanus';
    if (/koch/.test(s)) return 'koch';
    return 'whole-sign';
  }
  function skyHouseSystemLabel(system) {
    const key = normalizeSkyHouseSystem(system);
    return window.RelphiHouseSystems?.label ? window.RelphiHouseSystems.label(key) : ({ 'whole-sign':'Whole Sign', 'equal-house':'Equal House', porphyry:'Porphyry', placidus:'Placidus', alcabitius:'Alcabitius', regiomontanus:'Regiomontanus', campanus:'Campanus', koch:'Koch' })[key] || 'Whole Sign';
  }
  function forwardArc(from, to) { return (normDeg(to) - normDeg(from) + 360) % 360; }
  function interpZodiac(from, to, fraction) { return normDeg(normDeg(from) + forwardArc(from, to) * fraction); }
  function computedHouseCusps(placements, houseSystem = 'whole-sign') {
    const rising = placements?.Rising;
    const mc = placements?.MC;
    const asc = Number(rising?.longitude);
    const mcLon = Number(mc?.longitude);
    const system = normalizeSkyHouseSystem(houseSystem);
    if (!Number.isFinite(asc)) return [];
    if (window.RelphiHouseSystems?.calculateCusps) {
      const ctx = placements?._houseContext || {};
      const result = window.RelphiHouseSystems.calculateCusps({
        system,
        ascendant: asc,
        midheaven: mcLon,
        latitude: ctx.latitude,
        longitude: ctx.longitude,
        siderealDegrees: ctx.siderealDegrees,
        obliquityDegrees: ctx.obliquityDegrees
      });
      placements._houseCalculation = result;
      return result.cusps || [];
    }
    if (system === 'whole-sign') {
      const start = Math.max(0, SIGNS.indexOf(rising?.sign || 'Aries')) * 30;
      return Array.from({ length:12 }, (_, i) => normDeg(start + i * 30));
    }
    if (system === 'equal-house' || !Number.isFinite(mcLon)) return Array.from({ length:12 }, (_, i) => normDeg(asc + i * 30));
    const dsc = normDeg(asc + 180);
    const ic = normDeg(mcLon + 180);
    return [
      asc,
      interpZodiac(asc, ic, 1/3),
      interpZodiac(asc, ic, 2/3),
      ic,
      interpZodiac(ic, dsc, 1/3),
      interpZodiac(ic, dsc, 2/3),
      dsc,
      interpZodiac(dsc, mcLon, 1/3),
      interpZodiac(dsc, mcLon, 2/3),
      mcLon,
      interpZodiac(mcLon, asc, 1/3),
      interpZodiac(mcLon, asc, 2/3)
    ].map(normDeg);
  }
  function houseFromCusps(longitude, cusps) {
    const lon = normDeg(longitude);
    for (let i = 0; i < cusps.length; i++) {
      const start = normDeg(cusps[i]);
      const end = normDeg(cusps[(i + 1) % cusps.length]);
      const span = forwardArc(start, end) || 30;
      const offset = forwardArc(start, lon);
      if (offset < span) return i + 1;
    }
    return null;
  }
  // Resolve a copy of a Saved Sky using the reading's selected system.
  // Never mutate or overwrite the source sky or silently substitute another method.
  function resolveReadingSkyHouses(record,system='whole-sign'){
    if(!record)throw new Error('Connect a saved sky first.');
    system=normalizeSkyHouseSystem(system);
    const raw=record.placements||record.positions||record.points||record.bodies||{};
    const p=Array.isArray(raw)?Object.fromEntries(raw.map((item,i)=>[String(item?.name||item?.label||item?.body||item?.point||i),cloneBoardValue(item,{})])):cloneBoardValue(raw,{});
    const lookup=names=>Object.entries(p).find(([key,item])=>names.includes(String(key).toLowerCase())||names.includes(String(item?.name||item?.label||item?.body||'').toLowerCase()))?.[1];
    const longitude=(item,signOnly=false)=>{
      if(item?.longitude!=null&&item.longitude!==''&&Number.isFinite(Number(item.longitude)))return normDeg(Number(item.longitude));
      const sign=SIGNS.findIndex(s=>s.toLowerCase()===String(item?.sign||item?.zodiac||'').toLowerCase());
      if(sign<0||(!signOnly&&item?.degree==null&&item?.degrees==null))return NaN;
      return normDeg(sign*30+Number(item.degree??item.degrees??0)+Number(item.minute??item.minutes??0)/60);
    };
    const rising=lookup(['ascendant','asc','rising','ascendant sign','ascendantsign']),mc=lookup(['mc','midheaven','medium coeli']);
    const asc=longitude(rising,system==='whole-sign'),mid=longitude(mc);
    if(!Number.isFinite(asc))throw new Error('This house system requires a valid Ascendant.');
    if(!['whole-sign','equal-house'].includes(system)&&!Number.isFinite(mid))throw new Error('This house system requires a valid Midheaven.');
    const ctx={...(p._houseContext||{})},profile=record.calcProfile||record.metadata?.calcProfile||record.metadata||{};
    if(!Number.isFinite(ctx.siderealDegrees)||!Number.isFinite(ctx.obliquityDegrees)||!Number.isFinite(ctx.latitude)){
      const lat=Number(profile.latitude),lon=Number(profile.longitude);
      const dt=ctx.dateISO?new Date(ctx.dateISO):profile.dateTime?dateFromLocalDateTimeInZone(profile.dateTime,profile.timeZone):null;
      if(dt&&Number.isFinite(dt.getTime())&&Number.isFinite(lat)&&Number.isFinite(lon)&&window.Astronomy){
        Object.assign(ctx,{dateISO:dt.toISOString(),latitude:lat,longitude:lon,siderealDegrees:localSiderealDegrees(dt,lon),obliquityDegrees:trueObliquityDegrees(dt)});
      }
    }
    const calculation=window.RelphiHouseSystems.calculateCusps({system,ascendant:asc,midheaven:Number.isFinite(mid)?mid:asc,latitude:ctx.latitude,siderealDegrees:ctx.siderealDegrees,obliquityDegrees:ctx.obliquityDegrees});
    for(const [key,item] of Object.entries(p)){
      if(key.startsWith('_')||!item||typeof item!=='object'||Array.isArray(item))continue;
      const lon=longitude(item,system==='whole-sign');
      if(Number.isFinite(lon))p[key]={...item,...longitudeToPlacement(lon,'completed'),house:houseFromCusps(lon,calculation.cusps),houseSystem:calculation.label};
      else {delete item.house;delete item.houseNumber;}
    }
    p._houseCusps=calculation.cusps.map((lon,i)=>({house:i+1,...longitudeToPlacement(lon)}));
    p._houseSystem=calculation.label;p._houseContext=ctx;p._houseCalculation=calculation;
    return {...record,placements:p,houseSystem:system};
  }
  function assignCalculatedHouses(placements, houseSystem = 'whole-sign') {
    const system = normalizeSkyHouseSystem(houseSystem);
    const cusps = computedHouseCusps(placements, system);
    const risingSign = placements?.Rising?.sign;
    Object.entries(placements || {}).forEach(([body, placement]) => {
      if (!placement?.sign) return;
      if (system === 'whole-sign') placement.house = body === 'Rising' ? 1 : wholeSignHouseNumber(risingSign, placement.sign);
      else placement.house = houseFromCusps(placement.longitude, cusps);
      placement.houseSystem = skyHouseSystemLabel(system);
    });
    placements._houseCusps = cusps.map((longitude, index) => ({ house:index + 1, ...longitudeToPlacement(longitude) }));
    placements._houseSystem = skyHouseSystemLabel(system);
    return placements;
  }
  function intlTimeZoneOffsetMs(date, timeZone) {
    if (!timeZone || !Intl?.DateTimeFormat) return 0;
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12:false,
      year:'numeric', month:'2-digit', day:'2-digit',
      hour:'2-digit', minute:'2-digit', second:'2-digit'
    });
    const parts = Object.fromEntries(formatter.formatToParts(date).filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
    let hour = Number(parts.hour || 0);
    if (hour === 24) hour = 0;
    const asUtc = Date.UTC(Number(parts.year), Number(parts.month)-1, Number(parts.day), hour, Number(parts.minute || 0), Number(parts.second || 0));
    return asUtc - date.getTime();
  }

  function dateFromLocalDateTimeInZone(value, timeZone='') {
    const raw = String(value || '').trim();
    if (!raw) return new Date();
    if (!timeZone) return new Date(raw);
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!match) return new Date(raw);
    const [, y, mo, d, h, mi] = match.map(Number);
    let utcGuess = new Date(Date.UTC(y, mo-1, d, h, mi, 0));
    for (let i=0; i<3; i++) utcGuess = new Date(Date.UTC(y, mo-1, d, h, mi, 0) - intlTimeZoneOffsetMs(utcGuess, timeZone));
    return utcGuess;
  }

  function localDateTimeValueInZone(date = new Date(), timeZone='') {
    if (!timeZone || !Intl?.DateTimeFormat) return localDateTimeInputValue(date);
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12:false,
      year:'numeric', month:'2-digit', day:'2-digit',
      hour:'2-digit', minute:'2-digit'
    });
    const parts = Object.fromEntries(formatter.formatToParts(date).filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
    const hour = parts.hour === '24' ? '00' : parts.hour;
    return `${parts.year}-${parts.month}-${parts.day}T${hour}:${parts.minute}`;
  }

  function localDateTimeInputValue(date = new Date()) {
    const pad = value => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
  function calculateSkyWithAstronomy(date, latitude, longitude, houseSystem = 'whole-sign') {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new Error('Choose a valid date and time.');
    if (!window.Astronomy) throw new Error('Astronomy Engine is not available.');
    if (String(latitude || '').trim() === '') throw new Error('Enter a latitude, or search/use your location first.');
    if (String(longitude || '').trim() === '') throw new Error('Enter a longitude, or search/use your location first.');
    const lat = Number(latitude), lonObs = Number(longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new Error('Enter a valid latitude between minus 90 and 90.');
    if (!Number.isFinite(lonObs) || lonObs < -180 || lonObs > 180) throw new Error('Enter a valid longitude between minus 180 and 180.');
    const placements = SKY_CALC_BODIES.reduce((acc, body) => {
      const lon = astronomyLongitude(body, date);
      const placement = longitudeToPlacement(lon, 'completed');
      const motion = calculatedMotionForBody(body, date);
      acc[body] = { ...placement, retrograde: !!motion.retrograde, station: !!motion.station, motionSpeedDegPerDay: motion.motionSpeedDegPerDay, motionSource: motion.motionSource, calculatedAt: date.toISOString() };
      return acc;
    }, {});
    const rising = longitudeToPlacement(ascendantLongitude(date, lat, lonObs));
    const mc = longitudeToPlacement(midheavenLongitude(date, lonObs));
    placements.Rising = { ...rising, house: 1, calculatedAt: date.toISOString(), angleSource: 'Astronomy Engine' };
    placements.MC = { ...mc, calculatedAt: date.toISOString(), angleSource: 'Astronomy Engine' };
    placements._houseContext = {
      dateISO: date.toISOString(),
      latitude: lat,
      longitude: lonObs,
      siderealDegrees: localSiderealDegrees(date, lonObs),
      obliquityDegrees: trueObliquityDegrees(date)
    };
    return assignCalculatedHouses(placements, houseSystem);
  }
  // Complete a reading snapshot with the same derived-point and Chiron owners
  // as Sky Chart. Do not mutate saved-library records or invent a chart instant.
  function completeReadingSky(record){
    if(!record)return record;
    const raw=record.placements||record.positions||record.points||record.bodies||{};
    const placements=Array.isArray(raw)?Object.fromEntries(raw.map((item,i)=>[String(item?.name||item?.label||item?.body||i),cloneBoardValue(item,{})])):cloneBoardValue(raw,{});
    const profile={...(record.calcProfile||record.metadata?.calcProfile||record.metadata||{})};
    const ctx=placements._houseContext||{};
    const date=profile.instant||profile.dateISO||ctx.dateISO;
    if(date)profile.dateISO=date;
    else if(profile.dateTime&&profile.timeZone) {
      const dt=dateFromLocalDateTimeInZone(profile.dateTime,profile.timeZone);
      if(Number.isFinite(dt.getTime()))profile.dateISO=dt.toISOString();
    }
    if(profile.latitude==null&&ctx.latitude!=null)profile.latitude=ctx.latitude;
    if(profile.longitude==null&&ctx.longitude!=null)profile.longitude=ctx.longitude;
    const snapshot={...record,placements,calcProfile:profile};
    const pointNames=new Set(Object.entries(placements).map(([key,item])=>String(item?.name||item?.label||key).toLowerCase().replace(/[^a-z0-9]/g,'')));
    if(!pointNames.has('chiron')&&profile.dateISO&&window.RelphiChironEphemeris){
      try{placements.Chiron=window.RelphiChironEphemeris.calculate(new Date(profile.dateISO))}catch(error){
        if(!/outside the local ephemeris range|ephemeris data are unavailable/.test(String(error?.message||'')))throw error;
      }
    }
    // The shared owner preserves imported ephemeris points and derives missing ones.
    window.RelphiSkyExtraPoints?.enrich(snapshot,{reading:true});
    return snapshot;
  }
  // Reading-only sky calculation: no DOM form, Sky Chart slot, or library
  // mutation. Use the same astronomy and house owners as Sky Chart.
  function calculateReadingSky({date=new Date(),latitude,longitude,timeZone='',location='',houseSystem='whole-sign',name='Here & Now'}={}) {
    if(latitude==null||longitude==null||String(latitude).trim()===''||String(longitude).trim()==='')throw new Error('Set Where and When before using Here & Now.');
    const system=normalizeSkyHouseSystem(houseSystem);
    const placements=calculateSkyWithAstronomy(date,String(latitude),String(longitude),system);
    const snapshot=completeReadingSky({name,placements,calcProfile:{dateTime:localDateTimeValueInZone(date,timeZone),dateISO:date.toISOString(),latitude:String(latitude),longitude:String(longitude),timeZone,location,name,houseSystem:system,source:'here-and-now'}});
    return resolveReadingSkyHouses(snapshot,system);
  }

window.RelphiSkyCalculation=Object.freeze({longitudeToPlacement,zodiacSignedDelta,astronomyBodyForName,astronomyLongitude,calculatedMotionForBody,localSiderealDegrees,trueObliquityDegrees,ascendantLongitude,midheavenLongitude,wholeSignHouseNumber,normalizeSkyHouseSystem,skyHouseSystemLabel,forwardArc,interpZodiac,computedHouseCusps,houseFromCusps,resolveReadingSkyHouses,assignCalculatedHouses,calculateSkyWithAstronomy,calculateReadingSky,completeReadingSky,intlTimeZoneOffsetMs,dateFromLocalDateTimeInZone,localDateTimeValueInZone,localDateTimeInputValue});
})();
