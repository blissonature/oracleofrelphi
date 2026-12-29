// Offline collective event index. Run node scripts/build-celestial-event-index.cjs [start ISO] [end ISO]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),day=86400000;
const files=['vendor/astronomy-engine/astronomy.browser.min.js','relphi-sky-calculation-v1.js','sky-chart-extra-points-v3.js','sky-chart-harmonic-orb-v1.js'];
const sources=Object.fromEntries(files.map(p=>[p,fs.readFileSync(path.join(root,p),'utf8')]));
const moduleBox={exports:{}};
vm.runInNewContext(sources[files[0]],{module:moduleBox,exports:moduleBox.exports});
const window={Astronomy:moduleBox.exports,addEventListener(){}};
const context=vm.createContext({window,Date,location:{pathname:'/offline'},document:{addEventListener(){}}});
for(const p of files.slice(1))vm.runInContext(sources[p],context);
const sky=window.RelphiSkyCalculation, harmonic=window.RelphiHarmonicOrb;
const bodies=Object.keys(window.Astronomy.Body).filter(b=>['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto'].includes(b));
bodies.push('North Node'); // South Node is the complementary axis, not a second independent event.
const start=Date.parse(process.argv[2]||'0001-01-01T00:00:00Z'),end=Date.parse(process.argv[3]||'3000-01-01T00:00:00Z');
if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)throw Error('Invalid coverage');
const norm=x=>((x%360)+360)%360,delta=(a,b)=>sky.zodiacSignedDelta(a,b);
function longitude(body,t){
 const date=new Date(t);
 if(body!=='North Node')return sky.astronomyLongitude(body,date);
 const record={placements:{Sun:{longitude:0}},calcProfile:{dateISO:date.toISOString(),timeUnknown:true}};
 window.RelphiSkyExtraPoints.enrich(record,{reading:true});
 return record.placements['North Node'].longitude;
}
const targets=harmonic.aspects.flatMap(a=>a.angle===0||a.angle===180?[{angle:a.angle,id:a.id}]:[{angle:a.angle,id:a.id},{angle:360-a.angle,id:a.id}]).sort((a,b)=>a.angle-b.angle);
const pairs=bodies.flatMap((a,i)=>bodies.slice(i+1).map(b=>({a,b,id:[a,b].map(x=>x.toLowerCase().replaceAll(' ','-')).join('--')})));
const hash=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const out=path.join(root,'data','celestial-events');fs.mkdirSync(out,{recursive:true});
const manifest={schemaVersion:2,coverage:{start:new Date(start).toISOString(),end:new Date(end).toISOString(),status:'sampled-crossings-only',limitations:['Tangencies and multiple crossings within a sampling interval may be missed','Exact passes are not activation episodes','No claims outside coverage']},sources:Object.fromEntries(files.map(p=>[p,hash(sources[p])])),coordinate:'apparent geocentric tropical longitude; mean North Node',bodies,aspects:harmonic.aspects.map(({id,angle,harmonic})=>({id,angle,harmonic})),pairs:[]};
for(const pair of pairs.filter(p=>!process.argv[4]||p.id===process.argv[4])){
 const {a,b,id}=pair,step=(a==='Moon'||b==='Moon'?0.25:1)*day;
 const phase=t=>norm(longitude(b,t)-longitude(a,t));
 const rows=[];let lo=start,p=phase(lo);
 while(lo<end){
  const hi=Math.min(end,lo+step),q=phase(hi),move=delta(p,q);
  for(const target of targets){
   const offset=delta(p,target.angle);
   if(!((move>0&&offset>0&&offset<=move)||(move<0&&offset<0&&offset>=move)))continue;
   let l=lo,h=hi;
   while(h-l>1000){const mid=(l+h)/2,z=delta(p,phase(mid));if(move>0?z<offset:z>offset)l=mid;else h=mid;}
   const t=Math.round((l+h)/2);
   rows.push([t,target.id,longitude(a,t),longitude(b,t)]);
  }
  lo=hi;p=q;
 }
 rows.sort((x,y)=>x[0]-y[0]);
 const shard={pair:[a,b],columns:['unixMilliseconds','aspect','longitudeA','longitudeB'],stepDays:step/day,occurrences:rows};
 const file=id+'.json';fs.writeFileSync(path.join(out,file),JSON.stringify(shard)+'\n');
 manifest.pairs.push({id,file,count:rows.length,stepDays:step/day});
}
fs.writeFileSync(path.join(out,process.argv[4]?'manifest-'+process.argv[4]+'.json':'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
