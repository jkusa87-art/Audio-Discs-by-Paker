const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const R=path.join(__dirname,'..','shared');
const I=require(path.join(R,'i18n.js'));
const win={};
for(const file of ['assistant-core.js','assistant-speech.js','discs-assistant.js'])new Function('window',fs.readFileSync(path.join(R,file),'utf8'))(win);
const A=win.PakerDiscsAssistant, step=A.step;
const ready={desktop:true,active:false,writers:[{letter:'D',writer:true}],drive:'D',media:{present:true,type:2,blank:true,writable:true,freeSectors:360000},tab:'burn',mode:'audio',count:3,used:600};
test('real state gates, no ready without confirmed writable blank CD',()=>{
  for(const [patch,key] of [[{desktop:false},'unsupported'],[{active:true},'wait'],[{error:true},'readError'],[{writers:[]},'none'],[{drive:''},'select'],[{media:null},'readError'],[{media:{present:false}},'insert'],[{media:{...ready.media,type:7}},'incompatible'],[{media:{...ready.media,writable:false}},'incompatible'],[{media:{...ready.media,blank:false}},'nonblank'],[{tab:'conv'},'mode'],[{count:0},'add'],[{count:100},'tooMany'],[{used:5000},'tooBig'],[{media:{...ready.media,freeSectors:0}},'readError'],[{},'burn']]) assert.equal(step({...ready,...patch},'audio'),key,JSON.stringify(patch));
  assert.equal(step({...ready,mode:'data',used:740000000},'data'),'tooBig');
  assert.equal(step({...ready,mode:'data',used:200000000},'data'),'burn');
});
test('all 14 languages; every guide label exists in translation catalog',()=>{
  assert.equal(Object.keys(A.terms).length,14);
  for(const k of Object.values(A.labels)){assert.ok(I.D[k],k);assert.equal(I.D[k].length,13);}
  for(const [locale,terms] of Object.entries(A.terms)){assert.equal(terms.length,8);assert.ok(terms.every(s=>s.trim())); const translated=I.translator(locale); assert.ok(translated(A.labels.insert,{d:'D'}).includes('D'));}
});
test('assistant uses core, refreshed state, no write capability, requires executor for navigation',async()=>{
  for(const [locale,terms] of Object.entries(A.terms)){
    let panel, reads=0, opens=0, snap={...ready,media:{present:false}};
    win.PakerAssistantPanel={mount:o=>{panel=o;return {closeIfOpen:()=>false};}};
    A.mount({locale,T:I.translator(locale),read:async()=>{reads++;return snap;},getRevision:()=> 'r',openBurn:()=>{opens++;return true;}});
    let id=0;
    const run=async phrase=>{const intent=panel.controller.interpret(phrase,locale,'r'+(++id),{});if(!intent.actionId)return intent;const p=panel.controller.propose(intent);return p.plan?panel.controller.host.executePrepared(p.plan.planId):(p.result||p);};
    assert.equal((await run(terms[1])).status,'success');assert.equal(reads,0);
    assert.ok((await run(terms[2])).messageArgs.text.includes('D'));assert.equal(reads,1);
    snap={...ready,count:0};assert.ok((await run(terms[4])).messageArgs.text.includes(I.translator(locale)(A.labels.add)));assert.equal(reads,2);
    snap={...ready};assert.ok((await run(terms[4])).messageArgs.text.includes(I.translator(locale)(A.labels.burn)));assert.equal(reads,3);
    assert.equal((await run(terms[5])).status,'unavailable');assert.equal(opens,0);
    panel.controller.host.setMode('executor');assert.equal((await run(terms[5])).status,'success');assert.equal(opens,1);
    assert.equal((await run('erase disk')).status,'needsInput');
  }
});
