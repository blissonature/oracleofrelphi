// Simulate asynchronous childList notifications after each frame, including same-value text replacements.
const assert=require('node:assert/strict');
const simulate=src=>{
let frames=[],watch,changes=[],passes=0,limit=6,listeners={},attr={},row={dataset:{phaseError:'7',relationIndex:'1'},classList:{contains:()=>false,toggle(){}},getAttribute:k=>attr[k],setAttribute:(k,v)=>attr[k]=v};
function output(){let value='';return {dataset:{},setAttribute(){},get textContent(){return value},set textContent(v){changes.push({type:'childList',addedNodes:v?[{nodeType:3}]:[],removedNodes:value?[{nodeType:3}]:[]});value=v}}}
let more=output(),count=output(),host={addEventListener(){}},doc={readyState:'complete',documentElement:{dataset:{}},querySelector:()=>null,querySelectorAll:sel=>sel.startsWith('.sky-foundation-relationship-row')?(passes++,[row]):[],getElementById:id=>({skyFoundationRelationshipCount:count,skyFoundationRelationshipList:{querySelector:()=>more},skyFoundationRoot:host,skyFoundationRelationships:host})[id]};
let win={RelphiHarmonicOrb:{getWindow:()=>limit,setWindow:x=>limit=x,relationshipIdentity:x=>x.dataset.relationIndex},dispatchEvent(){},addEventListener:(k,f)=>listeners[k]=f};
new Function('location','document','window','MutationObserver','requestAnimationFrame','CustomEvent',src)({pathname:'/sky-chart.html'},doc,win,class{constructor(f){watch=f} observe(){}},f=>frames.push(f),class{});
function drain(){for(let i=0;i<120&&frames.length;i++){frames.splice(0).forEach(f=>f());if(changes.length)watch(changes.splice(0))}return [passes,frames.length,count.textContent,more.textContent,row.hidden]}
let result=[drain()];limit=8;listeners['relphi:sky-harmonic-window-model-changed']();result.push(drain());watch([{addedNodes:[{nodeType:1,matches:()=>true}],removedNodes:[],type:'childList'}]);result.push(drain());return result
};
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','sky-chart-orb-control-v1.js'),'utf8');
assert.deepEqual(simulate(source),[
  [1,0,'0','1 more beyond 6° · Increase to 7°',true],
  [2,0,'1','',false],
  [3,0,'1','',false]
]);
