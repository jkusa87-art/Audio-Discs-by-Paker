/* Manual, local guide. No job interface is exposed to voice input. */
(function(){
 'use strict';
 const G=window.PakerAudioGuide;if(!G)return;
 const lang=G.locale(document.documentElement.lang),platform=window.paker?'desktop':window.PakerAndroid?'android':'web';
 const L=lang==='pl'?{
 title:'Asystent Paker',close:'Zamknij',intro:'Przewodnik głosowy i tekstowy (lokalne reguły). Sam wykonujesz czynności w programie.',input:'Polecenie',hint:'np. chcę nagrać płytę CD',ask:'Pokaż instrukcję',listen:'Mów',read:'Przeczytaj krok',stop:'Stop',next:'Następny krok',prev:'Poprzedni krok',burn:'Nagraj CD',rip:'Zgraj CD',convert:'Konwertuj audio',unknown:'Nie rozpoznano polecenia. Wybierz jedną z dostępnych funkcji.',unsupported:'Ta funkcja wymaga komputerowej wersji programu z odpowiednim napędem.',unavailable:'Lokalna mowa niedostępna. Użyj tekstu.',permission:'Brak zgody na mikrofon. Użyj tekstu.',error:'Nie udało się użyć mowy. Użyj tekstu.',listening:'Słucham…',speaking:'Czytam…',checking:'Sprawdzam dostępność…',idle:''
 }:{
 title:'Paker Assistant',close:'Close',intro:'Local rule-based voice and text guide. You perform each action in the app.',input:'Command',hint:'e.g. I want to burn a CD',ask:'Show instructions',listen:'Speak',read:'Read step',stop:'Stop',next:'Next step',prev:'Previous step',burn:'Burn a CD',rip:'Rip a CD',convert:'Convert audio',unknown:'Command not recognized. Choose an available task.',unsupported:'This task requires the desktop app and a suitable drive.',unavailable:'Local speech unavailable. Use text.',permission:'Microphone permission denied. Use text.',error:'Speech failed. Use text.',listening:'Listening…',speaking:'Reading…',checking:'Checking availability…',idle:''
 };
 let panel=null,speech=null,step=0,steps=[];
 const e=(tag,text,id)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(id)a.id=id;return a;};
 const btn=(text,action,id)=>{const b=e('button',text,id);b.type='button';b.addEventListener('click',action);return b;};
 const launcher=btn(L.title,open,'paker-audio-guide');launcher.className='btn';const header=document.querySelector('header');if(header)header.appendChild(launcher);
 const oldBack=window.PakerBack;window.PakerBack=()=>{if(panel){close();return 'closed';}return typeof oldBack==='function'?oldBack():'none';};
 function close(){if(!panel)return;if(speech)speech.stop();speech=null;panel.remove();panel=null;document.removeEventListener('keydown',key,true);launcher.focus();}
 function key(ev){if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();close();}}
 function open(){if(panel){close();return;}step=0;steps=[];
  panel=e('section',null,'paker-audio-guide-panel');panel.setAttribute('role','dialog');panel.setAttribute('aria-label',L.title);
  const title=e('h2',L.title),closeBtn=btn(L.close,close);panel.append(title,e('p',L.intro),closeBtn);
  const label=e('label',L.input);label.htmlFor='paker-guide-input';const input=e('input',null,'paker-guide-input');input.maxLength=200;input.placeholder=L.hint;panel.append(label,input);
  const output=e('p',L.unknown,'paker-guide-step');output.setAttribute('role','status');
  const state=e('p','','paker-guide-state');state.setAttribute('role','status');
  const prev=btn(L.prev,()=>{if(step>0){step--;show();}}),next=btn(L.next,()=>{if(step+1<steps.length){step++;show();}});
  const read=btn(L.read,()=>{if(steps.length&&speech)speech.speak(steps[step]);else state.textContent=L.unavailable;});
  function show(message){output.textContent=message||((step+1)+' / '+steps.length+' — '+steps[step]);prev.disabled=step<=0||!steps.length;next.disabled=step+1>=steps.length;read.disabled=!steps.length;}
  function task(t){if(speech)speech.stop();const p=G.plan(t,platform,lang);steps=p.steps;step=0;show(p.status==='ready'?null:L[p.status]||L.unknown);}
  function ask(){task(G.recognize(input.value,lang));}
  const actions=e('div');actions.className='paker-guide-actions';actions.append(btn(L.burn,()=>task('burn-cd')),btn(L.rip,()=>task('rip-cd')),btn(L.convert,()=>task('convert')),btn(L.ask,ask),btn(L.listen,()=>{if(speech)speech.listen();else state.textContent=L.unavailable;}),btn(L.stop,()=>{if(speech)speech.stop();}));
  panel.append(actions,output,prev,next,read,state);document.body.appendChild(panel);
  if(window.PakerAssistantSpeech)speech=window.PakerAssistantSpeech.create({locale:lang,onState:s=>{if(panel)state.textContent=L[s]||'';},onTranscript:t=>{if(panel){input.value=t.slice(0,200);ask();}}});
  input.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();ask();}});document.addEventListener('keydown',key,true);show(L.unknown);input.focus();
 }
 window.addEventListener('pagehide',()=>{if(speech)speech.stop();});
})();
