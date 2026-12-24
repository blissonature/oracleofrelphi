import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const sandbox={window:{}};
vm.createContext(sandbox);
for(const file of ['relphi-symbolic-reference.js','relphi-synthesis-v1.js'])vm.runInContext(readFileSync(file,'utf8'),sandbox,{filename:file});
const reference=sandbox.window.RELPHI_SYMBOLIC_REFERENCE,S=sandbox.window.RelphiSynthesis;
const plain=x=>JSON.parse(JSON.stringify(x));
const pair=(skySlot,planet,sign)=>{
  const subjectId=skySlot+':'+planet,condition=reference.traditionalCondition(planet,sign);
  return [{kind:'placement',id:skySlot+':placement:'+planet,value:planet+' in '+sign,subjectId,planet,sign,skySlot},
    {kind:'planet-relationship',id:skySlot+':relationship:'+planet,value:planet+' in '+sign,subjectId,planet,sign,skySlot,condition}];
};
const evidence=[...pair('A','Venus','Virgo'),...pair('A','Mars','Virgo'),...pair('A','Mercury','Libra'),...pair('A','Sun','Libra'),
  {kind:'ruler',id:'Mercury',value:'Mercury',count:4},
  {kind:'hit',id:'hermit',value:'The Hermit',count:2,subjectIds:['A:Venus','A:Mars']},
  {kind:'polarity',id:'active-passive',value:'Active 3 · Passive 4'}];
const analysis={perSky:[{slot:'A'}],evidence,polarityDiagnostic:{sign:'Virgo'}};
const run=(a=analysis,enabledKeys)=>plain(S.synthesize(a,{reference,enabledKeys}));
const first=run(),q=first.questions[0];
assert.equal(q.source,'synthesis');assert.match(q.text,/affection and protection.*understanding.*Virgo/i);
assert.equal(q.pack,'full');assert.deepEqual(q.proposition.subjects,['A:Mars','A:Venus']);
assert.equal(q.proposition.evidenceKeys.length,4);
assert.ok(!first.questions.some(x=>x.evidence.id==='hermit'||x.source==='ruler'&&x.evidence.value==='Mercury'));
assert.deepEqual(first.questions,run({...analysis,evidence:[...evidence].reverse()}).questions);
const keys=new Set(evidence.map(S.evidenceKey));keys.delete(S.evidenceKey(evidence[2]));
const reduced=run(analysis,keys);assert.ok(!reduced.questions.some(x=>x.proposition.subjects.includes('A:Mars')));
assert.ok(reduced.questions.some(x=>x.proposition.subjects.includes('A:Venus')));
const two=run({perSky:[{slot:'A'},{slot:'B'}],evidence:[...pair('A','Venus','Virgo'),...pair('B','Mars','Virgo')]});
assert.ok(!two.questions.some(x=>x.source==='synthesis'),'Identical sign in different skies is not an aspect or shared jurisdiction within one sky');
const experiment=run({perSky:[{slot:'A'}],evidence:[evidence.at(-1)],polarityDiagnostic:{sign:'Virgo'}});
assert.equal(experiment.questions[0].proposition.experimental,true);
const placements=new Map([...pair('A','Mercury','Libra'),...pair('A','Mars','Aries'),...pair('B','Moon','Cancer'),...pair('B','Saturn','Capricorn')].filter(e=>e.kind==='placement').map(e=>[e.subjectId,e]));
const [a,b,u,v]=['A:Mercury','A:Mars','B:Moon','B:Saturn'];
const edge=(left,right,aspect)=>({left,right,aspect});
const graph={type:'cradle',vertices:[a,b,u,v],edges:[edge(a,b,'opposition'),edge(a,u,'trine'),edge(b,u,'sextile'),edge(b,v,'trine'),edge(a,v,'sextile'),edge(u,v,'sextile')]};
const plan=plain(S.configurationPlan(graph,placements,reference));assert.equal(plan.edges.length,6);assert.deepEqual(plan.roles.axis,[b,a].sort());assert.match(plan.question,/feedback/);assert.match(plan.question,/freedom/);
assert.deepEqual(plain(S.configurationPlan({...graph,vertices:[...graph.vertices].reverse(),edges:[...graph.edges].reverse()},placements,reference)),plan);
assert.equal(S.configurationPlan({...graph,edges:graph.edges.slice(1)},placements,reference),null);
const ts={type:'t-square',vertices:[a,b,u],edges:[edge(a,b,'opposition'),edge(a,u,'square'),edge(b,u,'square')]};
assert.equal(S.configurationPlan(ts,placements,reference).roles.apex,u);
const yod={type:'yod',vertices:[a,b,u],edges:[edge(a,b,'sextile'),edge(a,u,'quincunx'),edge(b,u,'quincunx')]};
assert.equal(S.configurationPlan(yod,placements,reference).roles.apex,u);
const hammer={type:'thors-hammer',vertices:[a,b,u],edges:[edge(a,b,'square'),edge(a,u,'tri-octile'),edge(b,u,'tri-octile')]};
assert.equal(S.configurationPlan(hammer,placements,reference).roles.apex,u);
const trine={type:'grand-trine',vertices:[a,b,u],edges:[edge(a,b,'trine'),edge(a,u,'trine'),edge(b,u,'trine')]};
assert.equal(S.configurationPlan(trine,placements,reference).edges.length,3);
const graphEvidence={kind:'pattern',id:'cradle-fixture',value:'Cradle',subjectIds:graph.vertices,raw:{type:'configuration',value:'Cradle',graph}};
const combined=run({perSky:[{slot:'A'},{slot:'B'}],evidence:[...placements.values(),graphEvidence]});
assert.equal(combined.questions[0].proposition.geometry.edges.length,6);
assert.equal(combined.questions[0].proposition.evidenceKeys.length,5);
assert.equal(combined.questions.filter(x=>x.source==='configuration').length,1);
console.log('PASS shared jurisdiction, stable evidence identity, filter recomputation, cross-sky separation, experimental distinction and verified topology');
console.log('Example:',q.text);
console.log('Cradle:',plan.question);
