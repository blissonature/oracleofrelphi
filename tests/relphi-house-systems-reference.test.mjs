import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const sandbox={window:{}};
vm.runInNewContext(readFileSync('relphi-house-systems.js','utf8'),sandbox);
const engine=sandbox.window.RelphiHouseSystems;
// Independent Swiss Ephemeris 2.10.03 houses_armc reference vectors, first six
// cusps (the opposite six are antipodal). Inputs in degrees, tropical zodiac.
// Reproduce with swisseph.houses_armc(armc, latitude, 23.4367, code).
const cases=[
 {lst:285.5261011687223,lat:40.7608,systems:{
 'whole-sign':[0,30,60,90,120,150],'equal-house':[26.317926753,56.317926753,86.317926753,116.317926753,146.317926753,176.317926753],
 porphyry:[26.317926753,52.311926959,78.305927166,104.299927372,138.305927166,172.311926959],
 placidus:[26.317926753,59.998046486,83.369331544,104.299927372,127.572057915,159.244117507],
 regiomontanus:[26.317926753,64.139925872,86.578016062,104.299927372,124.59881879,157.092436745],
 campanus:[26.317926753,70.544984668,90.473597059,104.299927372,119.671846949,147.348266653],
 alcabitius:[26.317926753,53.826907019,79.414555431,104.299927372,136.028901415,170.692127989],
 koch:[26.317926753,58.912018263,83.792811355,104.299927372,131.543862683,167.134639162]}},
 {lst:250.25,lat:-33.8688,systems:{
 'whole-sign':[330,0,30,60,90,120],'equal-house':[343.357867317,13.357867317,43.357867317,73.357867317,103.357867317,133.357867317],
 porphyry:[343.357867317,12.827671817,42.297476316,71.767280816,102.297476316,132.827671817],
 placidus:[343.357867317,9.348850744,39.291152939,71.767280816,104.436114887,135.305980902],
 regiomontanus:[343.357867317,8.917592595,37.774553906,71.767280816,106.780804813,137.192748344],
 campanus:[343.357867317,13.23237075,42.444949768,71.767280816,101.871229026,132.67454593],
 alcabitius:[343.357867317,14.331611265,44.180763099,71.767280816,100.777805439,130.740272896],
 koch:[343.357867317,13.110477358,42.499048117,71.767280816,104.650818859,134.03895031]}},
 {lst:92,lat:60,systems:{
 'whole-sign':[180,210,240,270,300,330],'equal-house':[181.245005574,211.245005574,241.245005574,271.245005574,301.245005574,331.245005574],
 porphyry:[181.245005574,211.441709711,241.638413849,271.835117986,301.638413849,331.441709711],
 placidus:[181.245005574,203.12882033,232.651014844,271.835117986,310.634012316,339.740371246],
 regiomontanus:[181.245005574,201.080822656,228.718282361,271.835117986,314.406210281,341.544198944],
 campanus:[181.245005574,217.155086083,246.853331995,271.835117986,296.608036437,325.736995219],
 alcabitius:[181.245005574,213.664639564,243.722994592,271.835117986,299.552009569,329.308893349],
 koch:[181.245005574,209.828270013,238.197101508,271.835117986,304.304043781,332.624625908]}},
 {lst:173,lat:-59,systems:{
 'whole-sign':[270,300,330,0,30,60],'equal-house':[298.997830036,328.997830036,358.997830036,28.997830036,58.997830036,88.997830036],
 porphyry:[298.997830036,316.791110987,334.584391939,352.377672891,34.584391939,76.791110987],
 placidus:[298.997830036,311.429065078,327.860424556,352.377672891,32.24559668,84.06084125],
 regiomontanus:[298.997830036,315.348012282,330.500353675,352.377672891,37.263216181,91.513004814],
 campanus:[298.997830036,324.292636042,338.784342425,352.377672891,13.057899754,61.191927353],
 alcabitius:[298.997830036,315.965387548,333.810121069,352.377672891,38.079855136,79.356300729],
 koch:[298.997830036,316.900082349,334.553444115,352.377672891,70.16941668,99.156258934]}}
];
const norm=x=>(x%360+360)%360;
const close=(a,b,msg)=>assert.ok(Math.abs(norm(a-b+180)-180)<0.000001,msg+': '+a+' vs '+b);
for(const {lst,lat,systems} of cases){
 test('Swiss Ephemeris reference: latitude '+lat+', sidereal '+lst,()=>{
  const input={siderealDegrees:lst,latitude:lat,obliquityDegrees:23.4367};
  const angles=engine.anglesFromSidereal(input);
  for(const [system,half] of Object.entries(systems)){
   const actual=engine.calculateCusps({...input,...angles,system}).cusps;
   const expected=[...half,...half.map(v=>norm(v+180))];
   assert.equal(actual.length,12);
   actual.forEach((v,i)=>close(v,expected[i],system+' H'+(i+1)));
  }
 });
}
test('Whole Sign and Equal House need no MC, Porphyry needs both axes',()=>{
 assert.equal(engine.calculateCusps({system:'whole-sign',ascendant:168.37}).cusps[0],150);
 close(engine.calculateCusps({system:'equal-house',ascendant:168.37}).cusps[0],168.37,'equal');
 assert.throws(()=>engine.calculateCusps({system:'porphyry',ascendant:168.37}),/Midheaven/);
});
test('latitude changes ASC but not MC, and opposite axes are exact',()=>{
 const a=engine.anglesFromSidereal({siderealDegrees:0,latitude:45,obliquityDegrees:23.4367});
 const b=engine.anglesFromSidereal({siderealDegrees:0,latitude:-45,obliquityDegrees:23.4367});
 close(a.midheaven,b.midheaven,'same MC');assert.ok(Math.abs(a.ascendant-b.ascendant)>40);
 close(a.descendant,norm(a.ascendant+180),'DSC');close(a.imumCoeli,norm(a.midheaven+180),'IC');
});
test('all eight methods produce ordered twelve-house partitions across teaching domain',()=>{
 for(let latitude=-65;latitude<=65;latitude+=5)for(let siderealDegrees=0;siderealDegrees<360;siderealDegrees+=10){
  const input={latitude,siderealDegrees,obliquityDegrees:23.4367};
  const angles=engine.anglesFromSidereal(input);
  for(const system of Object.keys(engine.systems)){
   const {cusps}=engine.calculateCusps({...input,...angles,system});
   const spans=cusps.map((v,i)=>norm(cusps[(i+1)%12]-v));
   assert.ok(spans.every(v=>v>0&&v<180),system+' invalid span');
   assert.ok(Math.abs(spans.reduce((a,b)=>a+b,0)-360)<1e-7,system+' invalid total');
  }
 }
});
