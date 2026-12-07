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

// Intuition-first review must not exist visibly until symbolic selection.
const focusStart=source.indexOf('  function buildingValues');
const focusEnd=source.indexOf('  function buildingFields()',focusStart);
const ui=vm.createContext({buildingFields:()=>[{key:'element',items:[{value:'Fire',label:'Fire'},{value:'Water',label:'Water'}]}],buildingPreference:()=>({value:'Fire',label:'Fire'}),buildingDisplayMarkup:(_field,item)=>'<span>'+item.value+'</span>',escapeHtml:String,questionSettingsBar:()=>'<div>Settings cog</div>',questionImportButtonMarkup:()=>'<button>Import</button>',candidateSettings:()=>({pack:'full'}),packLabel:String});
vm.runInContext(source.slice(focusStart,focusEnd)+'\nthis.review=suggestionMarkup',ui);
const empty={building:{element:[]},suggestions:[],draft:{}};
assert.match(ui.review(empty),/data-building-review hidden/);
const chosen={building:{element:['Fire','Water']},suggestions:[],draft:{}};
const html=ui.review(chosen);
assert.doesNotMatch(html,/data-building-review hidden/);
assert.ok(html.indexOf('Focus on these principles')<html.indexOf('Write your question'));
assert.ok(html.indexOf('Write your question')<html.indexOf('Surface referents'));
assert.doesNotMatch(html,/Settings cog/);
const populated=ui.review({...chosen,suggestions:['What matters?']});
assert.match(populated,/Settings cog/);
assert.equal((populated.match(/data-question-select=/g)||[]).length,1);
console.log('Intuition-first visibility and reader-first ordering verified');

assert.match(html,/Fire<\/span>.*Water<\/span>/);
assert.equal((html.match(/relphi-building-focus-token\"/g)||[]).length,2);
