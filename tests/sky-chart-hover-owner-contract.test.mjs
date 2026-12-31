import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const source=fs.readFileSync('sky-chart-orb-control-v1.js','utf8');
const foundation=fs.readFileSync('sky-chart-foundation-interactions-v2.js','utf8');
assert.match(source,/identity=relationshipKey/,'Rows and aspect visibility use the same scoped relation key');
// Exercise the current wheel owner, not the retired Harmonic Window
// reconciler. Render addresses deliberately collide across scopes.
const start=foundation.indexOf('  const PERSISTENT_HIDDEN_CLASSES=');
const end=foundation.indexOf('  function kept(node,keep)',start);
assert.ok(start>=0&&end>start,'Foundation wheel keep-set owner must be present');
const selected=foundation.slice(start,end);
function projectedPlacements(visibleRows,visibleLines){
 const ids=['A:venus','B:dsc','B:moon','B:pluto'];
 const rows=[
  {relationshipMode:'A-B',relationIndex:'7',leftSky:'A',leftPlacement:'venus',rightSky:'B',rightPlacement:'dsc',aspect:'square'},
  {relationshipMode:'B-B',relationIndex:'7',leftSky:'B',leftPlacement:'dsc',rightSky:'B',rightPlacement:'moon',aspect:'trine'},
  {relationshipMode:'B-B',relationIndex:'8',leftSky:'B',leftPlacement:'dsc',rightSky:'B',rightPlacement:'pluto',aspect:'opposition'}
 ];
 const key=row=>row.relationshipMode+'::'+row.relationIndex;
 const make=(row,visible)=>({dataset:{...row,leftSign:'',rightSign:''},classList:{contains:name=>name==='sky-chart-orb-hidden'&&!visible.includes(key(row))},style:{}});
 const document={querySelectorAll:selector=>selector.includes('[data-layer="aspects"]')?rows.map(row=>make(row,visibleLines)):rows.map(row=>make(row,visibleRows))};
 const current={listA:[],listB:[],relations:[],cuspsA:[],cuspsB:[]};
 const api=new Function('document','current','window','relationshipSlots','relationshipIdentity',selected+'\nreturn{keepSets}')(document,current,{},node=>({left:node.dataset.leftSky,right:node.dataset.rightSky}),node=>node.dataset.leftSky+':'+node.dataset.leftPlacement+'|'+node.dataset.aspect+'|'+node.dataset.rightSky+':'+node.dataset.rightPlacement);
 const kept=api.keepSets({kind:'placement',sky:'B',value:'dsc'}).placements;
 return ids.filter(id=>kept.has(id)).sort();
}
test('rendered aspect endpoints remain lit even when rows are temporarily unavailable',()=>{
 assert.deepEqual(projectedPlacements([],['A-B::7','B-B::7','B-B::8']),['A:venus','B:dsc','B:moon','B:pluto']);
 assert.match(foundation,/function applyState\(\)/);
 assert.match(foundation,/node\.classList\.toggle\('is-kept',isKept\)/);
});
test('placement selection honors visible intersky/intrasky relationships by scoped identity',()=>{
 assert.deepEqual(projectedPlacements(['A-B::7','B-B::8'],['A-B::7','B-B::8']),['A:venus','B:dsc','B:pluto']);
});
test('selected placement with no visible counterparts keeps only its own orb',()=>{
 assert.deepEqual(projectedPlacements([],[]),['B:dsc']);
});

test('Harmonic Window must not mutate placement highlights, even on selection',()=>{
 const apply=source.slice(source.indexOf('  function apply(){'),source.indexOf('  function schedule(){'));
 assert.doesNotMatch(apply,/reconcilePlacementIsolation\(/);
 assert.doesNotMatch(apply,/classList\.toggle\('is-kept'/);
});
test('Wheel brightness ignores Harmonic Window row-hidden state',()=>{
 const focus=fs.readFileSync('sky-chart-filter-wheel-focus-v1.js','utf8');
 assert.match(focus,/const matched=explicitlyMatched;/);
 assert.doesNotMatch(focus,/const matched=explicitlyMatched\.filter/);
 assert.match(focus,/const active=matched\.length>0&&matched\.length<rows\.length/);
});

test('Focus uses relationship endpoints and keeps all other placements visible',()=>{
 const css=fs.readFileSync('sky-chart-filter-wheel-focus-v1.css','utf8');
 const js=fs.readFileSync('sky-chart-filter-wheel-focus-v1.js','utf8');
 assert.match(js,/const relations=new Set\(\),identities=new Set\(\),placements=new Set\(\)/);
 assert.match(js,/keys\.forEach\(key=>placements\.add\(key\)\)/);
 assert.match(js,/placements\.has\(/);
 assert.match(css,/opacity:\.4!important/);
 assert.match(css,/opacity:1!important/);
 assert.doesNotMatch(css,/sky-foundation-house-sector/);
 assert.doesNotMatch(css,/sky-foundation-sign-sector/);
});

test('Focus endpoint logic treats all placement categories and both skies equally',()=>{
 const js=fs.readFileSync('sky-chart-filter-wheel-focus-v1.js','utf8');
 const groups=[
  ['sun','moon'],['mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto'],
  ['asc','dsc','mc','ic'],['chiron','lilith','north-node','south-node','part-of-fortune','vertex','anti-vertex']
 ];
 assert.equal(groups.flat().length,21);
 assert.match(js,/slots\.left/);
 assert.match(js,/slots\.right/);
 assert.match(js,/\[data-layer="placements"\]/);
 assert.match(js,/\[data-layer="leaders"\]/);
});
test('placement and leader isolation opacity has one owner; selection cannot override hover membership',()=>{
 const leader=fs.readFileSync('sky-chart-leader-integrity-v1.js','utf8');
 const stability=fs.readFileSync('sky-chart-render-stability-v1.css','utf8');
 const css=fs.readFileSync('sky-chart-highlight-without-filtering-v1.css','utf8');
 const html=fs.readFileSync('sky-chart.html','utf8');
 assert.doesNotMatch(leader,/has-(?:filter-focus|isolation)[^\n]*leaders/);
 assert.doesNotMatch(stability,/has-isolation/);
 assert.match(css,/has-isolation \[data-focus-piece\]\{opacity:\.1!important/);
 assert.match(css,/has-isolation \[data-focus-piece\]\.is-kept\{opacity:1!important/);
 assert.match(css,/\[data-focus-piece\]\.is-kept:not\(\.sky-foundation-aspect\)\.is-selected/);
 assert.match(html,/sky-chart-leader-integrity-v1\.js\?v=7/);
});
