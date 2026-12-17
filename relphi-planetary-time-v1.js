/* Relphi's canonical temporal heptagram. All temporal consumers use this model.
   Civil dates identify sunrise candidates; planetary hours are unequal intervals.
   Chaldean vertices: hour +1, half-day +12 = -2, day +24 = +3 (mod 7). */
(function(root){
'use strict';
const ORDER=Object.freeze(['saturn','jupiter','mars','sun','venus','mercury','moon']);
const WEEK=Object.freeze(['sun','moon','mars','mercury','jupiter','venus','saturn','sun']);
const COLORS=Object.freeze({saturn:'#8c7a42',jupiter:'#41752f',mars:'#c9211e',sun:'#d08a00',venus:'#b23b79',mercury:'#277390',moon:'#58628a'});
const clamp=n=>Math.max(0,Math.min(1,n));
const step=(key,n)=>ORDER[(ORDER.indexOf(key)+n%7+7)%7];
const title=key=>key.charAt(0).toUpperCase()+key.slice(1);
const valid=date=>date instanceof Date&&Number.isFinite(date.getTime());
function dayRuler(instant,tz){
  const weekday=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short'}).format(instant);
  return WEEK[['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(weekday)];
}
function frame(instant,latitude,longitude,tz){
  instant=new Date(instant);
  const DT=root.luxon?.DateTime,solar=root.SunCalc;
  if(!valid(instant)||!DT||!solar||!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)return null;
  const local=DT.fromJSDate(instant).setZone(tz);
  if(!local.isValid)return null;
  const times=offset=>solar.getTimes(local.plus({days:offset}).set({hour:12,minute:0,second:0,millisecond:0}).toJSDate(),latitude,longitude);
  const today=times(0);
  if(!valid(today.sunrise))return null;
  const after=instant>=today.sunrise,first=after?today:times(-1),last=after?times(1):today;
  const start=first.sunrise,sunset=first.sunset,end=last.sunrise;
  if(![start,sunset,end].every(valid)||!(start<sunset&&sunset<end&&instant>=start&&instant<end))return null;
  return {start,sunrise:start,sunset,end,localNow:instant};
}
function rows(f,key){
  if(!f||!ORDER.includes(key)||![f.start,f.sunset,f.end].every(valid)||!(f.start<f.sunset&&f.sunset<f.end))return [];
  const a=+f.start,b=+f.sunset,c=+f.end;
  // Each boundary is rounded once, so adjacent intervals share the same exact millisecond.
  const boundary=n=>new Date(Math.round(n<=12?a+(b-a)*n/12:b+(c-b)*(n-12)/12));
  return Array.from({length:24},(_,i)=>({index:i+1,ordinal:i+1,ruler:step(key,i),isBright:i<12,bright:i<12,start:boundary(i),end:boundary(i+1)}));
}
function describe(f,key,hours,instant){
  if(!f||!hours.length||!valid(instant))return null;
  const i=hours.findIndex(r=>instant>=r.start&&instant<r.end);
  if(i<0)return null;
  const row=hours[i],hourKey=typeof row.ruler==='string'?row.ruler:row.ruler.key;
  const hourFraction=clamp((instant-row.start)/(row.end-row.start));
  const bright=i<12,halfFraction=clamp(bright?(instant-f.start)/(f.sunset-f.start):(instant-f.sunset)/(f.end-f.sunset));
  const recurrence=Math.floor(i/7)+1,totalOccurrences=Math.floor((23-i%7)/7)+1;
  return {dayKey:key,hourKey,hourNumber:i+1,hourFraction,dayFraction:(i+hourFraction)/24,bright,halfFraction,halfHour:i%12+1,recurrence,totalOccurrences,sunsetKey:step(key,12),nextDayKey:step(key,24),phaseLabel:(bright?'Bright':'Dark')+' hour '+(i%12+1)+' of 12',recurrenceLabel:title(hourKey)+' '+recurrence+' of '+totalOccurrences};
}
function at(instant,latitude,longitude,tz){
  const f=frame(instant,latitude,longitude,tz);
  if(!f)return null;
  const key=dayRuler(f.start,tz),hours=rows(f,key);
  const model=describe(f,key,hours,f.localNow);
  return model?{...model,frame:f,rows:hours}:null;
}
function point(key,radius=142){
  const angle=(-90+ORDER.indexOf(key)*360/7)*Math.PI/180;
  return {x:180+Math.cos(angle)*radius,y:180+Math.sin(angle)*radius,angle};
}
function segment(from,to,fraction,cls,extra=''){
  const a=point(from),b=point(to),f=clamp(fraction);
  return '<line class="'+cls+'" x1="'+a.x.toFixed(4)+'" y1="'+a.y.toFixed(4)+'" x2="'+(a.x+(b.x-a.x)*f).toFixed(4)+'" y2="'+(a.y+(b.y-a.y)*f).toFixed(4)+'" data-from="'+from+'" data-to="'+to+'" data-fraction="'+f+'" '+extra+'/>';
}
function trackMarkup(m,kind){
  const prefix=kind==='full'?'ph-core-heptagram-':'sky-ph-';
  const week=prefix+(kind==='full'?'week':'week-segment'),hour=prefix+(kind==='full'?'hour':'hour-segment');
  const circle=kind==='full'?'ph-core-heptagram-':'sky-ph-';
  let svg='<circle class="'+circle+'circle" cx="180" cy="180" r="142"/><circle class="'+circle+'guide" cx="180" cy="180" r="142"/>';
  const weekIndex=WEEK.indexOf(m.dayKey);
  for(let i=0;i<7;i++){
    if(i>=weekIndex)svg+=segment(WEEK[i],WEEK[i+1],1,week+' future');
  }
  for(const key of ORDER)svg+=segment(key,step(key,1),1,hour+' future');
  // All seven half-day chords are present; only today's two are traced.
  const guide='stroke="#aaa39a" stroke-width="3" stroke-opacity=".55" fill="none" stroke-linecap="round"';
  const bright='stroke="#bb8500" stroke-width="5.5" fill="none" stroke-linecap="round"';
  const dark='stroke="#536c90" stroke-width="5.5" fill="none" stroke-linecap="round"';
  for(const key of ORDER)svg+=segment(key,step(key,12),1,'relphi-time-half-guide',guide);
  svg+=segment(m.dayKey,m.sunsetKey,m.bright?m.halfFraction:1,'relphi-time-half-bright',bright);
  if(!m.bright)svg+=segment(m.sunsetKey,m.nextDayKey,m.halfFraction,'relphi-time-half-dark',dark);
  // Put traced red paths above the muted complete circuit.
  for(let i=0;i<weekIndex;i++)svg+=segment(WEEK[i],WEEK[i+1],1,week+' past');
  svg+=segment(WEEK[weekIndex],WEEK[weekIndex+1],m.dayFraction,week+' current');
  svg+=segment(m.hourKey,step(m.hourKey,1),m.hourFraction,hour+' current');
  return svg;
}
function renderSunTimes(container,f,format){
  // One sunrise-to-sunrise sequence: sunset is a shared boundary, not a repeated time.
  const doc=container.ownerDocument,ns='http://www.w3.org/2000/svg';
  const node=(tag,attrs={},label)=>{
    const e=doc.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))e.setAttribute(key,String(value));
    if(label!==undefined)e.textContent=label;
    return e;
  };
  const sunrise=format(f.sunrise),sunset=format(f.sunset),nextSunrise=format(f.end);
  const svg=node('svg',{class:'ph-solar-timeline',viewBox:'0 0 240 144',width:240,height:144,role:'img','aria-label':'Sunrise '+sunrise+'. Bright hours until sunset '+sunset+'. Dark hours until next sunrise '+nextSunrise+'.'});
  Object.assign(svg.style,{display:'block',width:'100%',height:'auto',maxWidth:'18rem',marginInline:'auto'});
  // Equal-height bands identify the halves, not their unequal durations.
  const bright=node('rect',{x:110,y:17,width:129,height:54,rx:8,fill:'#fff0c9',stroke:'#d9b663','data-solar-half':'bright'});
  const dark=node('rect',{x:110,y:73,width:129,height:54,rx:8,fill:'#26384f','data-solar-half':'dark'});
  svg.append(bright,dark,
    node('line',{x1:96,y1:18,x2:96,y2:72,stroke:'#bb8500','stroke-width':4,'stroke-linecap':'round','aria-hidden':'true'}),
    node('line',{x1:96,y1:72,x2:96,y2:126,stroke:'#536c90','stroke-width':4,'stroke-linecap':'round','aria-hidden':'true'}));
  const boundary=(key,label,time,y,color)=>{
    const group=node('g',{'data-solar-boundary':key});
    group.append(
      node('circle',{cx:96,cy:y,r:5,fill:'#fffdfa',stroke:color,'stroke-width':2}),
      node('text',{x:2,y:y-2,'font-size':13.5,'font-weight':600,fill:'#2d2926',class:'ph-solar-time'},time),
      node('text',{x:2,y:y+11,'font-size':10.5,fill:'#5f5750',class:'ph-solar-boundary-label'},label));
    return group;
  };
  svg.append(boundary('sunrise','Sunrise',sunrise,18,'#bb8500'),
    boundary('sunset','Sunset',sunset,72,'#8d847a'),
    boundary('next-sunrise','Next sunrise',nextSunrise,126,'#536c90'),
    node('text',{x:174.5,y:48,'text-anchor':'middle','font-size':14,'font-weight':700,fill:'#684900'},'Bright hours'),
    node('text',{x:174.5,y:104,'text-anchor':'middle','font-size':14,'font-weight':700,fill:'#fff'},'Dark hours'));
  container.replaceChildren(svg);
}
function annotate(svg,m){
  Object.assign(svg.dataset,{temporalHeptagram:'v1',planetaryDay:m.dayKey,planetaryHour:m.hourKey,hourNumber:String(m.hourNumber),half:m.bright?'bright':'dark',halfHour:String(m.halfHour),halfProgress:String(m.halfFraction),recurrence:String(m.recurrence),totalOccurrences:String(m.totalOccurrences),planetaryHourPath:'chaldean-perimeter',heptagramGeometryV7:'true'});
  svg.setAttribute('aria-label',title(m.dayKey)+' planetary day; '+title(m.hourKey)+' planetary hour '+m.hourNumber+' of 24; '+m.phaseLabel+'; '+m.recurrenceLabel+'. Sunrise '+title(m.dayKey)+', sunset '+title(m.sunsetKey)+', next sunrise '+title(m.nextDayKey)+'.');
}
function skyMarkup(m){
  return trackMarkup(m,'sky')+ORDER.map(key=>{
    const p=point(key),day=key===m.dayKey,hour=key===m.hourKey;
    return '<g class="sky-ph-planet sky-ph-'+key+(day?' is-day-ruler':'')+(hour?' is-hour-ruler':'')+'" style="color:'+COLORS[key]+'"><circle cx="'+p.x+'" cy="'+p.y+'" r="18" class="sky-ph-node'+(day?' day':'')+(hour?' hour':'')+'"/><g transform="translate('+p.x+' '+p.y+')" class="sky-ph-node-glyph"/></g>';
  }).join('');
}
function renderSky(svg,m){svg.innerHTML=skyMarkup(m);annotate(svg,m);}
root.RelphiPlanetaryTime=Object.freeze({ORDER,WEEK,COLORS,step,dayRuler,frame,rows,describe,at,point,trackMarkup,renderSunTimes,annotate,renderSky});
})(typeof window!=='undefined'?window:globalThis);
