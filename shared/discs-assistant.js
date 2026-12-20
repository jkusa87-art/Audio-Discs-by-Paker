/* Paker Audio & Discs assistant — local read-only guide + explicit navigation.
   The guide never starts, erases, ejects, or queues a job. */
(function(root){
  'use strict';
  const terms={
    pl:['pomoc','chcę nagrać płytę CD','audio cd','płyta z danymi','dalej','otwórz nagrywanie','Wybierz Audio CD (muzyka) albo płytę z danymi. Potem powiedz „dalej”.','Po wykonaniu kroku powiedz „dalej” lub wpisz to polecenie.'],
    en:['help','I want to burn a CD','audio cd','data disc','next','open burning','Choose Audio CD (music) or a data disc. Then say “next”.','After completing this step, say or type “next”.'],
    de:['hilfe','ich möchte eine cd brennen','audio cd','datendisc','weiter','brennen öffnen','Wählen Sie Audio-CD (Musik) oder Datendisc. Dann sagen Sie „weiter“.','Nach diesem Schritt sagen oder schreiben Sie „weiter“.'],
    fr:['aide','je veux graver un cd','cd audio','disque de données','suivant','ouvrir la gravure','Choisissez CD audio (musique) ou disque de données. Puis dites « suivant ».','Après cette étape, dites ou tapez « suivant ».'],
    es:['ayuda','quiero grabar un cd','cd de audio','disco de datos','siguiente','abrir grabación','Elige CD de audio (música) o disco de datos. Después di «siguiente».','Tras este paso, di o escribe «siguiente».'],
    it:['aiuto','voglio masterizzare un cd','cd audio','disco dati','avanti','apri masterizzazione','Scegli CD audio (musica) o disco dati. Poi di’ «avanti».','Dopo questo passaggio, pronuncia o scrivi «avanti».'],
    pt:['ajuda','quero gravar um cd','cd de áudio','disco de dados','seguinte','abrir gravação','Escolha CD de áudio (música) ou disco de dados. Depois diga «seguinte».','Após este passo, diga ou escreva «seguinte».'],
    nl:['help','ik wil een cd branden','audio cd','gegevensschijf','volgende','branden openen','Kies audio-cd (muziek) of gegevensschijf. Zeg daarna “volgende”.','Zeg of typ na deze stap “volgende”.'],
    cs:['nápověda','chci vypálit cd','audio cd','datový disk','další','otevřít vypalování','Vyberte audio CD (hudba) nebo datový disk. Pak řekněte „další“.','Po tomto kroku řekněte nebo napište „další“.'],
    sk:['pomoc','chcem napáliť cd','audio cd','dátový disk','ďalej','otvoriť napaľovanie','Vyberte audio CD (hudba) alebo dátový disk. Potom povedzte „ďalej“.','Po tomto kroku povedzte alebo napíšte „ďalej“.'],
    uk:['допомога','хочу записати cd','аудіо cd','диск з даними','далі','відкрити запис','Виберіть аудіо CD (музика) або диск з даними. Потім скажіть «далі».','Після цього кроку скажіть або введіть «далі».'],
    ru:['помощь','хочу записать cd','аудио cd','диск с данными','далее','открыть запись','Выберите аудио CD (музыка) или диск с данными. Затем скажите «далее».','После этого шага скажите или введите «далее».'],
    tr:['yardım','cd yazmak istiyorum','ses cd','veri diski','ileri','yazmayı aç','Ses CD’si (müzik) veya veri diski seçin. Sonra “ileri” deyin.','Bu adımdan sonra “ileri” deyin veya yazın.'],
    zh:['帮助','我要刻录cd','音频cd','数据光盘','下一步','打开刻录','选择音频 CD（音乐）或数据光盘。然后说“下一步”。','完成此步骤后，请说或输入“下一步”。']
  };
  const labels={mode:'Nagrywanie',audio:'Audio CD',data:'Płyta z danymi',none:'Nie znaleziono nagrywarki CD/DVD/Blu-ray.',insert:'Włóż czystą płytę do nagrywarki {d}:.',incompatible:'Tej płyty nie da się nagrać w tym napędzie. Włóż czystą płytę CD-R/RW, DVD±R/RW lub BD-R/RE.',nonblank:'Płyta nie jest pusta.',readError:'Brak dostępu do napędu.',select:'Nagrywarka',add:'Dodaj pliki',tooBig:'Za dużo danych na tę płytę.',tooMany:'Audio CD mieści najwyżej 99 ścieżek.',burn:'Nagraj płytę',confirm:'Nagrać płytę?',wait:'Nie wyjmuj płyty i nie zamykaj programu, dopóki nagrywanie się nie skończy.',unsupported:'Ta funkcja działa tylko w Windows.',refresh:'Odśwież'};
  // A fresh snapshot, not cached media. Unknown data never becomes a positive readiness claim.
  function step(s,kind){
    if(!s.desktop)return 'unsupported';
    if(s.active)return 'wait';
    if(s.error)return 'readError';
    if(!s.writers.length)return 'none';
    if(!s.drive)return 'select';
    const m=s.media;
    if(!m||typeof m.present!=='boolean')return 'readError';
    if(!m.present)return 'insert';
    if(![2,3].includes(m.type)||m.writable!==true)return 'incompatible';
    if(m.blank!==true)return 'nonblank';
    if(s.tab!=='burn'||s.mode!==kind)return 'mode';
    if(s.count===0)return 'add';
    if(kind==='audio'&&s.count>99)return 'tooMany';
    if(!Number.isFinite(s.used)||s.used<=0||!Number.isFinite(m.freeSectors)||m.freeSectors<=0)return 'readError';
    const capacity=kind==='audio'?m.freeSectors/75:m.freeSectors*2048*.97;
    if(s.used>capacity)return 'tooBig';
    return 'burn';
  }
  function mount({locale,T,read,getRevision,openBurn}){
    const c=terms[locale]||terms.en;
    let choice=null;
    const hint=c[7], kindName=k=>T(labels[k]);
    const result=(text,status='success')=>({status,messageKey:'discs.guide',messageArgs:{text}});
    async function guide(kind){
      if(kind)choice=kind;
      if(!choice)return result(c[6]);
      const s=await read(choice);
      const k=step(s,choice);
      const text=k==='wait'&&s.jobStatus?s.jobStatus:k==='mode'?T(labels.mode)+' → '+kindName(choice):k==='burn'?T(labels.burn)+' → '+T(labels.confirm):k==='insert'?T(labels.insert,{d:s.drive}):T(labels[k]);
      // Click the original Burn button only manually; native dialog retains authority.
      return result(text+(['unsupported','wait'].includes(k)?'':'\n'+hint));
    }
    const aliases=(i)=>Object.fromEntries(Object.entries(terms).map(([l,v])=>[l,[v[i],...(l==='pl'&&i===1?['nagraj płytę cd','chcę nagrać cd']:[])]]));
    const make=(i,id,risk,execute)=>({id:'discs.'+id,titleKey:'discs.'+id+'.title',descriptionKey:'discs.'+id+'.description',risk,supportedModes:risk==='read'?['advisor','guide','executor']:['executor'],aliases:aliases(i),inputSchema:{type:'object',additionalProperties:false,properties:{},required:[]},summarize:()=>c[i],execute});
    const controller=root.PakerAssistantCore.createAssistant({getRevision,authorize:()=>true,capabilities:[
      make(0,'help','read',()=>result(c[6]+'\n'+c[5]+' → '+T(labels.mode))),
      make(1,'prepareCd','read',()=>{choice=null;return result(c[6]);}),
      make(2,'audioCd','read',()=>guide('audio')),
      make(3,'dataCd','read',()=>guide('data')),
      make(4,'next','read',()=>guide()),
      make(5,'openBurn','reversible',()=>result(openBurn()?T(labels.mode):T(labels.unsupported)))
    ]});
    return root.PakerAssistantPanel.mount({locale,controller,examples:[c[1],c[2],c[3],c[4],c[5]],parse:value=>({phrase:value,parameters:{}}),describeResult:r=>r?.messageArgs?.text||''});
  }
  root.PakerDiscsAssistant=Object.freeze({mount,step,terms,labels});
})(typeof window==='undefined'?globalThis:window);
