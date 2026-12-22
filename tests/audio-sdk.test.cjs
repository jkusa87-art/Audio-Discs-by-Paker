const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const G=require('../shared/audio-guide.js'),H=require('../shared/audio-profile-host.js'),S=require('../shared/paker-settings-sdk.js'),I=require('../shared/i18n.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/\r\n/g,'\n');
test('PL and EN fixed command matching, no arbitrary action',()=>{
 assert.equal(G.recognize('Chcę nagrać płytę CD!','pl'),'burn-cd');assert.equal(G.recognize('I want to burn a CD','en'),'burn-cd');assert.equal(G.recognize('chcę zgrać płytę cd','pl'),'rip-cd');assert.equal(G.recognize('convert audio','en'),'convert');
 for(const s of ['burn cd and erase disk','<script>','format C:','x'.repeat(201),null])assert.equal(G.recognize(s,'en'),null);
});
test('disc guides only on desktop; other platforms have no disc steps',()=>{
 for(const t of ['burn-cd','rip-cd']){
  const p=G.plan(t,'desktop','pl');assert.equal(p.status,'ready');assert.equal(p.steps.length,4);assert.ok(Object.isFrozen(p.steps));
  for(const platform of ['web','android'])assert.deepEqual(G.plan(t,platform,'pl'),{status:'unsupported',steps:[]});
 }
 for(const p of ['desktop','web','android'])assert.equal(G.plan('convert',p,'en').status,'ready');
 assert.equal(G.plan('unknown','desktop','en').status,'unknown');
});
test('guide contains manual instruction only; no native job invocation or automatic action',()=>{
 const s=read('shared/audio-guide-ui.js');assert.doesNotMatch(s,/\.jobStart|\.jobCancel|\.jobAnswer|\.click\(|location\.reload/);
 assert.match(s,/speech\.listen\(\)/);assert.match(s,/speech\.speak\(steps\[step\]\)/);
 assert.match(G.plan('burn-cd','desktop','pl').steps[3],/samodzielnie/);
});
test('deferred settings host is localized and does not reload, call native job API or write via host',()=>{
 assert.deepEqual([...H.locales].sort(),[...S.LOCALES].sort());
 const elements={'#paker-profile-apply':{},'#paker-profile-status':{},'#paker-profile':{prepend(n){this.note=n}}};
 let params,disposed=false;
 const container={querySelector:s=>elements[s]};const doc={createElement:()=>({})};
 const ui={mount(p){params=p;return ()=>{disposed=true;}}};
 const cleanup=H.mount({container,locale:'pl',storage:{},format:()=>'',ui,doc});
 assert.equal(elements['#paker-profile-apply'].textContent,'Zapisz profil');assert.match(elements['#paker-profile'].note.textContent,/po ponownym otwarciu/);
 params.onApplied();assert.match(elements['#paker-profile-status'].textContent,/Zapisano/);cleanup();assert.ok(disposed);
 assert.doesNotMatch(read('shared/audio-profile-host.js'),/location\.reload|\.jobStart|\.setItem/);
});
test('45 profiles preserve existing audio prefs and system resolution',()=>{
 for(const language of [...S.LOCALES,'system'])for(const theme of S.THEMES){
  const m=new Map([['paker-ad-burn','synthetic'],['paker-ad-queue','synthetic']]);
  const st=S.createLegacyStore({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
  const plan=st.prepareImport(S.exportProfile({language,theme}));assert.equal(m.size,2);assert.equal(st.applyFromUi(plan),'applied');
  assert.equal(I.pick(m.get('paker-lang'),['pl-PL','en']),language==='system'?'pl':language);
  assert.equal(m.get('paker-ad-burn'),'synthetic');assert.equal(m.get('paker-ad-queue'),'synthetic');
 }
});
test('actual entrypoint loads SDK and guide, generation includes shared files',()=>{
 const html=read('shared/index.html');for(const f of ['paker-settings-sdk.js','settings-profile-ui.js','audio-profile-host.js','paker-theme.js','app.js','assistant-speech.js','audio-guide.js','audio-guide-ui.js'])assert.ok(html.includes('src="'+f+'"'));
 assert.ok(html.indexOf('audio-profile-host.js')<html.indexOf('paker-theme.js'));assert.ok(html.indexOf('app.js')<html.indexOf('audio-guide-ui.js'));
 assert.match(read('shared/paker-theme.js'),/profileCleanup = window.PakerAudioProfile.mount/);
 assert.match(read('sync.sh'),/cp -r shared\/\* "\$d\/"/);
});
