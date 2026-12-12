import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const header=fs.readFileSync('sky-chart-inline-expanded-header-v1.js','utf8');
const progressive=fs.readFileSync('sky-chart-inline-progressive-contract-v3.js','utf8');
const transit=fs.readFileSync('sky-chart-relationship-transit-meta-v4.js','utf8');
const html=fs.readFileSync('sky-chart.html','utf8');

test('expanded relationship timing shares aspect referent token rather than header row',()=>{
  assert.match(header,/grid-template-areas:"left aspect right" "left orb right" "detail detail detail"/);
  assert.doesNotMatch(header,/grid-area:timing!important/);
  assert.match(header,/const aspect=detail\?\.querySelector\('\.inline-rel-progressive-strip \[data-inline-progressive-token="aspect"\]'\)/);
  assert.match(header,/if\(slot&&aspect&&slot\.parentElement!==aspect\)aspect\.appendChild\(slot\)/);
  assert.match(header,/\[data-inline-progressive-token="aspect"\]>\[data-inline-relationship-timing\]/);
  assert.match(progressive,/\$\{tokenMarkup\(row,'aspect'\)\}/);
  assert.match(transit,/row\.querySelector\(':scope>\.inline-rel-detail \[data-inline-relationship-timing\]'\)/);
});

test('compact layout reserves Copy in the mini-wheel column without overlapping endpoint houses',()=>{
  assert.match(header,/grid-template-rows:38px 18px auto!important/);
  assert.match(header,/padding-top:8px!important/);
  const owner=fs.readFileSync('sky-chart-inline-relationship-v5.js','utf8');
  assert.match(owner,/wheel\.prepend\(button\)/);
  assert.match(header,/\.inline-rel-tile-copy\{[\s\S]*?position:relative;[\s\S]*?justify-self:center;/);
  assert.doesNotMatch(header,/top:-34px|padding-top:45px/);
  assert.match(header,/\[data-inline-progressive-token="aspect"\] \.inline-rel-transit-window/);
  assert.match(header,/width:min\(100%,112px\)!important/);
  assert.match(header,/max-width:62px!important/);
  assert.ok(html.includes('sky-chart-inline-expanded-header-v1.js?v=20261212-center-copy'));
});
