// Offline exact-pass seed generator. Run: node scripts/build-celestial-event-index.cjs
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const vendor=fs.readFileSync(path.join(root,'vendor/astronomy-engine/astronomy.browser.min.js'),'utf8');
const sky=fs.readFileSync(path.join(root,'relphi-sky-calculation-v1.js'),'utf8');
const moduleBox={exports:{}};
vm.runInNewContext(vendor,{module:moduleBox,exports:moduleBox.exports});
const window={Astronomy:moduleBox.exports};
vm.runInNewContext(sky,{window,Date});
const L=window.RelphiSkyCalculation.astronomyLongitude;
const day=86400000,start=Date.parse('1000-01-01T00:00:00Z'),end=Date.parse('2100-01-01T00:00:00Z');
function scan(stepDays){
 const f=t=>((L('Saturn',new Date(t))-L('Neptune',new Date(t))+540)%360)-180;
 let a=start,p=f(a),rows=[];
 while(a<end){
  const b=Math.min(end,a+stepDays*day),q=f(b);
  if(p*q<0&&Math.abs(p-q)<180){
   let lo=a,hi=b,fl=p;
   while(hi-lo>1000){const mid=(lo+hi)/2,z=f(mid);if(z*fl>0)lo=mid;else hi=mid;}
   const date=new Date((lo+hi)/2);
   rows.push({date:date.toISOString(),longitude:L('Saturn',date)});
  }
  a=b;p=q;
 }
 return rows;
}
const rows=scan(5),check=scan(10);
if(rows.length!==check.length||rows.some((r,i)=>Math.abs(Date.parse(r.date)-Date.parse(check[i].date))>2000))throw Error('Sampling convergence failed');
const hash=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const index={schemaVersion:1,coverage:{start:new Date(start).toISOString(),end:new Date(end).toISOString(),status:'sampled-crossings-only',stepDays:5,comparisonStepDays:10},sources:{astronomyEngineBlob:hash(vendor),skyCalculationBlob:hash(sky)},definitions:[{id:'saturn-neptune-conjunction',bodies:['Saturn','Neptune'],aspect:'conjunction',coordinate:'apparent geocentric tropical longitude',kind:'exact-pass',occurrences:rows}]};
const dest=path.join(root,'data','celestial-event-index-v1.json');fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(index,null,2)+'\n');
