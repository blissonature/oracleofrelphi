import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const s=fs.readFileSync('sky-chart-aspect-configurations-v1.js','utf8');
const pick=(start,end)=>s.slice(s.indexOf(start),s.indexOf(end,s.indexOf(start)));
const keys=pick('function edgeKey(','function phaseError(');
const detector=pick('function getEdge(','function patternScope(');
const types=JSON.parse(JSON.stringify(['grand-trine','kite','yod','mystic-rectangle','t-square','grand-cross','minor-grand-trine','grand-sextile','cradle','thors-hammer'].map(id=>({id}))));
const graphFor=(n,seed)=>{
 let state=seed;
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
 const nodes=new Map(Array.from({length:n},(_,i)=>['A:'+i,{value:360*i/n}]));
 const keys=[...nodes.keys()],edges=new Map(),aspects=['trine','sextile','opposition','square','quincunx','tri-octile','conjunction','quintile'];
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const left=keys[i],right=keys[j],byAspect=new Map();
  for(const aspect of aspects)if(rand()<.24)byAspect.set(aspect,{left,right,aspect,phase:rand()*6});
  if(byAspect.size)edges.set([left,right].sort().join('|'),byAspect);
 }
 return {nodes,edges,windowValue:6};
};
function run(graph,brute){
 const fallback=`function* exhaustive(graph,nodes,size){function* walk(start,pick){if(pick.length===size){yield pick;return}for(let i=start;i<=nodes.length-(size-pick.length);i++)yield* walk(i+1,[...pick,nodes[i]])}yield* walk(0,[])}`;
 const code=keys+detector+(brute?fallback+'\nconnectedCombinations=exhaustive;':'')+'\nJSON.stringify(detect(false,6).patterns)';
 return vm.runInNewContext(code,{collectGraph:()=>graph,TYPES:types,resultNorm:x=>((x%360)+360)%360});
}
for(let seed=1;seed<=30;seed++){const graph=graphFor(12+seed%7,seed);assert.equal(run(graph,false),run(graph,true),'Pruning changed pattern identity, phase, edge order or apex at seed '+seed)}
console.log('30 exhaustive graph parity checks passed');
