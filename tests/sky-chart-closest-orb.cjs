const assert=require('node:assert/strict'),vm=require('vm'),fs=require('fs');
for(const mode of ['custom','straight','harmonic'])for(const solar of [false,true]){
const window={addEventListener(){},RelphiSkyWorkingStorage:{getItem:key=>key==='relphiToleranceV1'?JSON.stringify({mode,solar,straight:12}):null}}
vm.runInNewContext(fs.readFileSync('sky-chart-harmonic-orb-v1.js','utf8'),{window,location:{pathname:'/sky-chart.html'},document:{addEventListener(){}}})
const m=window.RelphiHarmonicOrb;
function test(l,r,d,expected){
const result=Array.from(m.aspects).filter(a=>m.relation({id:l},{id:r},a,d,m.getWindow())).map(a=>a.id)
assert.deepEqual(result,expected?[expected]:[])
}
test('moon','north-node',90+18+7/60,mode==='harmonic'?undefined:'trine')
test('moon','south-node',90-18-7/60,'quintile')
test('sun','venus',17,solar?'conjunction':undefined)
test('venus','sun',17.001)
test('sun','mars',106)
test('moon','mars',16)
if(mode!=='harmonic'){
test('moon','jupiter',180-8-44/60,'opposition')
test('moon','asc',49.95,'octile')
test('moon','dsc',130.05,'tri-octile')
test('sun','ic',61+16/60,'sextile')
test('moon','uranus',136+26/60,'tri-octile')
test('sun','lilith',150+46/60,'quincunx')
test('moon','asc',66,'quintile')
}
console.log(mode,solar,'pass')
}
