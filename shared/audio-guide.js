/* Fixed local guidance only: this module cannot call native commands or start jobs. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PakerAudioGuide=api;})(typeof globalThis==='undefined'?window:globalThis,function(){
 'use strict';
 const tasks=Object.freeze(['burn-cd','rip-cd','convert']);
 const aliases={
  pl:{'burn-cd':['chcę nagrać płytę cd','chcę nagrać płytę','nagraj płytę cd','nagraj cd','nagrywanie cd','nagrać cd'],'rip-cd':['chcę zgrać płytę cd','zgraj cd','zgraj płytę','zgrywanie cd'],'convert':['chcę przekonwertować audio','konwertuj audio','konwersja audio','zmień format audio']},
  en:{'burn-cd':['i want to burn a cd','burn a cd','burn cd','burn an audio cd'],'rip-cd':['rip cd','rip a cd','i want to rip a cd'],'convert':['convert audio','i want to convert audio','change audio format']}
 };
 const steps={
  pl:{
   'burn-cd':['Włóż odpowiednią czystą płytę CD do nagrywarki. Nie kontynuuj, jeśli na płycie są potrzebne dane.','Otwórz zakładkę Nagrywanie. Wybierz Audio CD dla odtwarzacza lub płytę z danymi. Dodaj pliki.','Sprawdź wybrany napęd, miejsce na płycie i ustawienia weryfikacji.','Jeśli wszystko się zgadza, samodzielnie wybierz przycisk nagrywania i przeczytaj potwierdzenia. Poczekaj na wynik.'],
   'rip-cd':['Włóż płytę audio CD do napędu.','Otwórz Zgrywanie CD i wybierz napęd. Poczekaj na listę utworów.','Wybierz format, utwory i folder docelowy. Sprawdź wolne miejsce.','Samodzielnie rozpocznij zgrywanie. Po zakończeniu sprawdź raport i zapisane pliki.'],
   convert:['Otwórz Konwersja i dodaj pliki audio.','Wybierz format wyjściowy i jakość. Sprawdź miejsce docelowe lub sposób zapisania plików.','Samodzielnie wybierz Konwertuj. Po zakończeniu sprawdź i zapisz wynik.']
  },
  en:{
   'burn-cd':['Insert a suitable blank CD into the writer. Do not proceed if the disc contains data you need.','Open Burning. Choose Audio CD for a player or a data disc. Add your files.','Check the selected drive, available disc capacity, and verification settings.','If everything is correct, select the burn button yourself and read any confirmations. Wait for the result.'],
   'rip-cd':['Insert the audio CD into your drive.','Open CD ripping and select the drive. Wait for the track list.','Choose the format, tracks and destination folder. Check free space.','Start ripping yourself. Afterwards, check the report and saved files.'],
   convert:['Open Conversion and add your audio files.','Choose the output format and quality. Check the destination or saving method.','Select Convert yourself. After completion, check and save the result.']
  }
 };
 function locale(code){return code==='pl'?'pl':'en';}
 function normalize(s){return typeof s==='string'&&s.length<=200?s.normalize('NFKC').toLowerCase().trim().replace(/[.!?]+$/,'').replace(/\s+/gu,' '):'';}
 function recognize(text,lang){const q=normalize(text);if(!q)return null;return tasks.find(t=>aliases[locale(lang)][t].includes(q))||null;}
 function plan(task,platform,lang){
  if(!tasks.includes(task)||!['desktop','android','web'].includes(platform))return Object.freeze({status:'unknown',steps:Object.freeze([])});
  if(task!=='convert'&&platform!=='desktop')return Object.freeze({status:'unsupported',steps:Object.freeze([])});
  return Object.freeze({status:'ready',steps:Object.freeze([...steps[locale(lang)][task]])});
 }
 return Object.freeze({tasks,locale,recognize,plan});
});
