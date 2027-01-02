// Pure traditional calculation methods. The slot-card controller owns all UI
// and the existing working sky remains immutable.
(function(root){
'use strict';
const lotIds=Object.freeze(['part-of-fortune','part-of-spirit','part-of-eros','part-of-necessity','part-of-courage','part-of-victory','part-of-nemesis']);
const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const rulers=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const norm=x=>((x%360)+360)%360;
const sign=x=>signs[Math.floor(norm(x)/30)];
const ruler=x=>rulers[Math.floor(norm(x)/30)];
const requirePoint=(points,id)=>{const value=points.find(p=>p.id===id)?.longitude;if(!Number.isFinite(value))throw new Error('Required placement unavailable: '+id);return value};
function sect(points){
  const asc=requirePoint(points,'ascendant'),sun=requirePoint(points,'sun');
  const stored=points.find(p=>p.id==='part-of-fortune')?.source;
  if(stored==='day-fortune'||stored==='night-fortune')return stored.split('-')[0];
  return norm(sun-asc)>=180?'day':'night';
}
// Paulus Alexandrinus, Introductory Matters, ch. 23 (Panaretos).
function lots(points){
  const asc=requirePoint(points,'ascendant'),sun=requirePoint(points,'sun'),moon=requirePoint(points,'moon');
  const day=sect(points)==='day',arc=(from,to)=>norm(asc+(day?to-from:from-to));
  const fortune=arc(sun,moon),spirit=arc(moon,sun);
  const optional=(name,planet,from,to)=>{
    if(!Number.isFinite(from)||!Number.isFinite(to))return null;
    return {name,planet,longitude:arc(from,to)};
  };
  const p=id=>points.find(x=>x.id===id)?.longitude;
  return [
    {name:'Fortune',planet:'Moon',longitude:fortune},
    {name:'Spirit',planet:'Sun',longitude:spirit},
    optional('Eros','Venus',spirit,p('venus')),
    optional('Necessity','Mercury',p('mercury'),fortune),
    optional('Courage','Mars',p('mars'),fortune),
    optional('Victory','Jupiter',spirit,p('jupiter')),
    optional('Nemesis','Saturn',p('saturn'),fortune)
  ].filter(Boolean).map(lot=>({...lot,id:'part-of-'+lot.name.toLowerCase()}));
}
const cycle=['Sun','Venus','Mercury','Moon','Saturn','Jupiter','Mars'];
const years={Sun:10,Venus:8,Mercury:13,Moon:9,Saturn:11,Jupiter:12,Mars:7,'North Node':3,'South Node':2};
// Node-last and node-after-Mars are established alternatives for nocturnal charts.
// Equal subperiods use the seven-planet Chaldean sequence; nodes are undivided.
function firdaria(age,day,nightNodes='after-mars'){
  if(!Number.isFinite(age)||age<0)throw new Error('Age must be nonnegative.');
  const planets=day?cycle:[...cycle.slice(3),...cycle.slice(0,3)];
  const nodes=['North Node','South Node'];
  const order=day||nightNodes==='last'?[...planets,...nodes]:[...planets.slice(0,4),...nodes,...planets.slice(4)];
  let start=Math.floor(age/75)*75;
  for(const lord of order){
    const end=start+years[lord];
    if(age<end){
      if(!cycle.includes(lord))return {lord,start,end,sub:null,subStart:null,subEnd:null};
      const duration=years[lord]/7,index=Math.min(6,Math.floor((age-start)/duration));
      return {lord,start,end,sub:cycle[(cycle.indexOf(lord)+index)%7],subStart:start+duration*index,subEnd:start+duration*(index+1)};
    }
    start=end;
  }
  throw new Error('Firdaria period unavailable.');
}
// Firmicus-style decennials: sect luminary begins, then natal zodiacal order.
const minorMonths={Sun:19,Moon:25,Mercury:20,Venus:8,Mars:15,Jupiter:12,Saturn:30};
function decennials(points,elapsedDays){
  if(!Number.isFinite(elapsedDays)||elapsedDays<0)throw new Error('A valid date is required.');
  const first=sect(points)==='day'?'Sun':'Moon';
  const anchor=requirePoint(points,first.toLowerCase());
  const order=Object.keys(minorMonths).sort((a,b)=>norm(requirePoint(points,a.toLowerCase())-anchor)-norm(requirePoint(points,b.toLowerCase())-anchor)||(a===first?-1:b===first?1:0));
  const length=129*30,index=Math.floor(elapsedDays/length),start=index*length,end=start+length;
  const lord=order[index%7];let subStart=start;
  for(let i=0;i<7;i++){
    const sub=order[(index+i)%7],subEnd=subStart+minorMonths[sub]*30;
    if(elapsedDays<subEnd)return {lord,start,end,sub,subStart,subEnd};
    subStart=subEnd;
  }
  throw new Error('Decennial period unavailable.');
}
// Valens sign-period lengths, 360-day Egyptian years and 30-day months.
const releasingYears=[15,8,20,25,19,20,8,15,12,27,30,12];
function releasing(longitude,elapsedDays){
  if(!Number.isFinite(longitude)||!Number.isFinite(elapsedDays)||elapsedDays<0)throw new Error('A valid Lot and date are required.');
  const total=releasingYears.reduce((a,b)=>a+b,0)*360;
  let start=Math.floor(elapsedDays/total)*total,index=Math.floor(norm(longitude)/30);
  for(let i=0;i<12;i++){
    const end=start+releasingYears[index]*360;
    if(elapsedDays<end){
      const parent=index;let subStart=start,subIndex=parent;
      // At the first complete zodiacal circuit inside the major period,
      // Valens releases the bond by moving to the opposite sign.
      for(let i=0;subStart<end;i++){
        if(i===12)subIndex=(parent+6)%12;
        const subEnd=Math.min(end,subStart+releasingYears[subIndex]*30);
        if(elapsedDays<subEnd)return {sign:signs[parent],lord:rulers[parent],start,end,subSign:signs[subIndex],subLord:rulers[subIndex],subStart,subEnd,loosing:i>=12};
        subStart=subEnd;subIndex=(subIndex+1)%12;
      }
    }
    start=end;index=(index+1)%12;
  }
  throw new Error('Releasing period unavailable.');
}
const antiscia=x=>norm(180-x),contraAntiscia=x=>norm(-x);
const twelfth=x=>norm(Math.floor(norm(x)/30)*30+12*(norm(x)%30));
// An exact opposition has two equally short arcs, so return both rather than
// choose a direction arbitrarily. Other pairs have one near and one far midpoint.
function midpoints(a,b){
  const arc=norm(b-a+180)-180,near=norm(a+arc/2),far=norm(near+180);
  return {near,far,ambiguous:Math.abs(Math.abs(arc)-180)<1e-9};
}
root.RelphiSkyCalculations=Object.freeze({lotIds,sign,ruler,sect,lots,firdaria,decennials,releasing,antiscia,contraAntiscia,twelfth,midpoints});
})(typeof window==='undefined'?globalThis:window);
