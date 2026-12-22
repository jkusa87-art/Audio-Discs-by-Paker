'use strict';
const {mkdtempSync,writeFileSync,copyFileSync,readFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');const {join}=require('node:path');const {pathToFileURL}=require('node:url');const {spawnSync}=require('node:child_process');const assert=require('node:assert/strict');
const base=mkdtempSync(join(tmpdir(),'paker-audio-ui-'));
try{
 const shared=join(__dirname,'..','shared');
 for(const f of ['app.js','i18n.js','style.css','paker-theme.js','paker-settings-sdk.js','settings-profile-ui.js','settings-profile.css','audio-profile-host.js','audio-guide.css','audio-guide.js','audio-guide-ui.js','assistant-speech.js'])copyFileSync(join(shared,f),join(base,f));
 const html=readFileSync(join(shared,'index.html'),'utf8').replace(/<script src="paker-ads.js"[^>]*><\/script>/,'').replace('</body>','<pre id="result">NOT RUN</pre><script src="test.js"></script></body>');
 writeFileSync(join(base,'index.html'),html);
 writeFileSync(join(base,'test.js'),`window.addEventListener('DOMContentLoaded',()=>{
  const result=document.getElementById('result');
  try{
   const get=id=>document.getElementById(id),check=(v,m)=>{if(!v)throw Error(m)};
   const before=document.documentElement.lang;
   localStorage.setItem('paker-ad-test-private','keep');
   get('paker-settings').click();get('paker-profile-export').click();const field=get('paker-profile-text');
   check(JSON.parse(field.value).language==='system','default preference');
   field.value=PakerSettings.exportProfile({language:before==='pl'?'en':'pl',theme:'dark'});
   get('paker-profile-preview').click();check(!get('paker-profile-apply').disabled,'preview enabled');
   check(localStorage.getItem('paker-lang')===null,'no write on preview');
   get('paker-profile-apply').click();
   check(document.documentElement.lang===before,'no language reload');
   check(localStorage.getItem('paker-theme')==='dark','profile saved');
   check(localStorage.getItem('paker-ad-test-private')==='keep','private setting unchanged');
   check(get('paker-profile-status').textContent.length>0,'saved status');
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
   get('paker-audio-guide').click();const cmd=get('paker-guide-input');
   cmd.value=before==='pl'?'chcę nagrać płytę cd':'i want to burn a cd';
   cmd.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
   check(get('paker-guide-step').textContent.includes(before==='pl'?'komputerowej':'desktop'),'unsupported disc task in web');
   cmd.value=before==='pl'?'konwertuj audio':'convert audio';cmd.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
   check(get('paker-guide-step').textContent.startsWith('1 / 3'),'manual conversion guide');
   check(window.PakerBack()==='closed'&&!get('paker-audio-guide-panel'),'back closes guide');
   result.textContent='PASS: deferred audio profile and manual guide';
  }catch(e){result.textContent='FAIL: '+e.message;}
 });`);
 const p=spawnSync(process.env.CHROMIUM||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--disable-sync','--user-data-dir='+join(base,'browser'),'--virtual-time-budget=5000','--dump-dom',pathToFileURL(join(base,'index.html')).href],{encoding:'utf8',timeout:30000,maxBuffer:4**20});
 if(p.error)throw p.error;assert.equal(p.status,0,p.stderr);assert.equal(p.stdout.match(/<pre id="result">([^<]+)<\/pre>/)?.[1],'PASS: deferred audio profile and manual guide');console.log('PASS: deferred audio profile and manual guide');
}finally{rmSync(base,{recursive:true,force:true});}
