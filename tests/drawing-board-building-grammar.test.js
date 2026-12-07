const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('drawing-board-workflow-v2.js','utf8');
const canon=fs.readFileSync('relphi-symbolic-reference.js','utf8');
const start=source.indexOf('  const REFERENT_ELEMENTS'),end=source.indexOf('  function suggestionMarkup',start);
assert.ok(start>=0&&end>start);
const context=vm.createContext({window:{}});
vm.runInContext(canon+'\n'+source.slice(start,end)+'\nthis.grammar={candidateQuestionsFromBlocks,REFERENT_ELEMENTS,REFERENT_PLANETS,REFERENT_SIGNS,REFERENT_ASPECTS,REFERENT_UNIVERSAL_HUMAN_NEEDS,REFERENT_NEED_QUESTIONS}',context);
const g=context.grammar,build=g.candidateQuestionsFromBlocks;
const sun=build({planet:'Sun',sign:'Libra',house:1});
assert.match(sun[1],/express who I am/);
assert.match(sun[1],/body and personal presence/);
assert.match(sun[1],/fairness and mutual recognition/);
assert.match(build({planet:'Saturn'})[0],/autonomy/);
assert.deepEqual(Array.from(build({need:'Subsistence'})),Array.from(g.REFERENT_NEED_QUESTIONS.Subsistence,item=>item.text));
let count=0;
for(const planet of ['',...Object.keys(g.REFERENT_PLANETS)])
for(const sign of ['',...Object.keys(g.REFERENT_SIGNS)])
for(let house=0;house<=12;house++)
for(const element of ['',...Object.keys(g.REFERENT_ELEMENTS)])
for(const aspect of ['',...Object.keys(g.REFERENT_ASPECTS)])
for(const need of ['',...g.REFERENT_UNIVERSAL_HUMAN_NEEDS]){
 const q=build({planet,sign,house,element,aspect,need});
 assert.equal(q.length,3);
 assert.equal(new Set(q).size,3);
 assert.ok(q.every(x=>x.endsWith('?')&&!/undefined|  |\?\?/.test(x)));
 count++;
}
console.log('Validated '+count+' deterministic Building Blocks combinations');
