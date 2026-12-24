import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const source=fs.readFileSync('sky-chart-harmonic-orb-v1.js','utf8');
const context={window:{addEventListener(){},RelphiSkyWorkingStorage:{getItem(){return null}}},document:{addEventListener(){}}};
vm.runInNewContext(source,context);
const {nextRevealWindow}=context.window.RelphiHarmonicOrb;
test('next reveal skips empty degrees, respects the ceiling and handles exact thresholds',()=>{
 assert.equal(nextRevealWindow([2,7.01,10.1],3,12),8);
 assert.equal(nextRevealWindow([7,8],7,12),8);
 assert.equal(nextRevealWindow([8.0000000001],7,12),8);
 assert.equal(nextRevealWindow([NaN,3,12.2],3,12),null);
 assert.equal(nextRevealWindow([12],11.95,12),12);
 assert.equal(nextRevealWindow([12],12,12),null);
});
test('relationships and configurations both use the model reveal calculation',()=>{
 assert.match(fs.readFileSync('sky-chart-orb-control-v1.js','utf8'),/model\(\)\.nextRevealWindow\(candidates,current,max\)/);
 assert.match(fs.readFileSync('sky-chart-aspect-configurations-v1.js','utf8'),/model\.nextRevealWindow\(remaining\.map\(pattern=>pattern\.maxPhase\),current,max\)/);
});
