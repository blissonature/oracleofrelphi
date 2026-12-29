import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=file=>readFileSync(file,'utf8');
const owner='relphi-sky-connector-v1';
const js=read(owner+'.js');
assert.equal(js.match(/class="connector-picker"/g)?.length,1,'Keep one picker template');
assert.equal(js.match(/class="connector-settings"/g)?.length,1,'Keep one settings template');
assert.doesNotMatch(js,/host\.id\s*={2,3}/,'The host cannot choose a connector variant');
const css=read(owner+'.css');
for(const part of ['.connector-picker','.connector-settings','.connector-popover','@media'])assert.ok(css.includes(part),part);
for(const path of readdirSync('.').filter(p=>/\.(html|css)$/.test(p))){
  if(path===owner+'.css')continue;
  const src=read(path);
  const html=path.endsWith('.html');
  const styles=html?[...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n'):src;
  assert.doesNotMatch(styles,/\.(?:relphi-sky-connector|connector-(?:picker|settings|popover|summary))\b|#celestialConnector\b/,path+' has tool-specific connector styles');
  if(!html)continue;
  assert.doesNotMatch(src,/class=["']connector-(picker|settings|popover)/,path+' duplicates connector markup');
  if(/id=["'](?:bookContext|celestialConnector)["']|RelphiSkyConnector\??\.mount\(|class=["']relphi-dedicated-board/.test(src)){
    assert.equal(src.match(/<link\b[^>]*relphi-sky-connector-v1\.css/g)?.length,1,path+' needs one shared stylesheet');
    assert.ok(src.indexOf('relphi-design-system.css')>=0&&src.indexOf('relphi-design-system.css')<src.indexOf(owner+'.css'),path+' needs the design system first');
  }
}
