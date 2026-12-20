/* Paker Assistant Core 0.1.0; źródło: commit 879170bf1de0bc462244b2a461e2529ca075b381. Wariant klasyczny dla file:// i WebView. */
(function(){
// Paker Assistant Core 0.1.0 — dependency-free local command controller.
const VERSION = '0.1.0';
const LOCALES = Object.freeze('en pl de fr es it pt nl cs sk uk ru tr zh'.split(' '));
const RISKS = ['read', 'reversible', 'consequential'];
const MODES = ['advisor', 'guide', 'executor'];
const STATUSES = ['success', 'partial', 'cancelled', 'failed', 'unavailable', 'needsInput', 'needsConfirmation'];
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const record = o => o !== null && typeof o === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(o));
const identifier = s => typeof s === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(s);
const actionIdentifier = s => identifier(s) && s.includes('.');
const key = s => identifier(s) && !['__proto__','constructor','prototype'].includes(s);
const msg = (requestId,status,messageKey,messageArgs={}) => Object.freeze({requestId,status,messageKey,messageArgs:Object.freeze({...messageArgs})});
const normalize = s => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ').replace(/[.!?]+$/u,'');
const scalar = v => typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v));

// Deliberately restricted schema subset: flat scalar parameters, no arbitrary objects or code.
function schemaCopy(schema) {
  if (!record(schema) || schema.type !== 'object' || schema.additionalProperties !== false || !record(schema.properties) || !Array.isArray(schema.required)) throw Error('Invalid schema');
  if (Object.keys(schema).some(k=>!['type','additionalProperties','properties','required'].includes(k))) throw Error('Unsupported schema keyword');
  const properties = Object.create(null);
  for (const [k,p] of Object.entries(schema.properties)) {
    if (!key(k) || !record(p) || !['string','boolean','integer','number'].includes(p.type)) throw Error('Invalid parameter schema');
    const allowed = ['type','enum',...(p.type==='string'?['maxLength','minLength']:['integer','number'].includes(p.type)?['minimum','maximum']:[])];
    if (Object.keys(p).some(k=>!allowed.includes(k))) throw Error('Unsupported parameter keyword');
    if (p.type==='string' && (!Number.isSafeInteger(p.maxLength) || p.maxLength<0 || p.maxLength>16384 || (own(p,'minLength') && (!Number.isSafeInteger(p.minLength)||p.minLength<0||p.minLength>p.maxLength)))) throw Error('Invalid string bounds');
    if (['integer','number'].includes(p.type) && (!Number.isFinite(p.minimum)||!Number.isFinite(p.maximum)||p.minimum>p.maximum)) throw Error('Invalid numeric bounds');
    if (own(p,'enum') && (!Array.isArray(p.enum)||!p.enum.length||!p.enum.every(scalar))) throw Error('Invalid enum');
    properties[k] = Object.freeze({...p,...(p.enum?{enum:Object.freeze([...p.enum])}:{})});
  }
  if (!schema.required.every(k=>typeof k==='string' && own(properties,k)) || new Set(schema.required).size!==schema.required.length) throw Error('Invalid required keys');
  return Object.freeze({type:'object',additionalProperties:false,properties:Object.freeze(properties),required:Object.freeze([...schema.required])});
}
function validate(schema, params) {
  if (!record(params) || Object.getOwnPropertySymbols(params).length) return null;
  const out = Object.create(null);
  for (const [k,v] of Object.entries(params)) {
    if (!own(schema.properties,k)) return null;
    const p=schema.properties[k];
    if (p.type==='string' && (typeof v!=='string'||v.length>(p.maxLength)||v.length<(p.minLength??0))) return null;
    if (p.type==='boolean' && typeof v!=='boolean') return null;
    if (['integer','number'].includes(p.type) && (typeof v!=='number'||!Number.isFinite(v)||(p.type==='integer'&&!Number.isSafeInteger(v))||v<p.minimum||v>p.maximum)) return null;
    if (p.enum && !p.enum.includes(v)) return null;
    out[k]=v;
  }
  if (!schema.required.every(k=>own(out,k))) return null;
  return Object.freeze(out);
}

// Only trusted application code receives host. Untrusted interpreters emit plain Intent data.
// Host callbacks must be synchronous except execute, and must not expose host to model/web content.
function createAssistant({capabilities, getRevision, authorize, now=Date.now, ttlMs=60000, maxRequests=1024}) {
  if (!Array.isArray(capabilities)||typeof getRevision!=='function'||typeof authorize!=='function'||typeof now!=='function'||!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>300000||!Number.isSafeInteger(maxRequests)||maxRequests<1||maxRequests>10000) throw Error('Invalid configuration');
  const registry = new Map(), pending=new Map(), seen=new Set();
  let sequence=0, mode='advisor', enabled=true, busy=false;
  for (const c of capabilities) {
    if (!record(c)||!actionIdentifier(c.id)||registry.has(c.id)||!identifier(c.titleKey)||!identifier(c.descriptionKey)||!RISKS.includes(c.risk)||!Array.isArray(c.supportedModes)||!c.supportedModes.length||!c.supportedModes.every(m=>MODES.includes(m))||(!c.supportedModes.includes('executor')&&c.risk!=='read')||typeof c.summarize!=='function'||typeof c.execute!=='function') throw Error('Invalid capability');
    const schema=schemaCopy(c.inputSchema), aliases=Object.create(null);
    for (const [locale,terms] of Object.entries(c.aliases??{})) {
      if (!LOCALES.includes(locale)||!Array.isArray(terms)||!terms.every(t=>typeof t==='string'&&t.length<=256&&normalize(t))) throw Error('Invalid aliases');
      aliases[locale]=Object.freeze(terms.map(normalize));
    }
    registry.set(c.id,Object.freeze({...c,inputSchema:schema,supportedModes:Object.freeze([...c.supportedModes]),aliases:Object.freeze(aliases)}));
  }
  const revision = () => { const r=getRevision(); if(typeof r!=='string'||!r.length||r.length>256) throw Error('Invalid revision'); return r; };
  const time = () => {const t=now(); if(!Number.isFinite(t))throw Error('Invalid clock');return t;};
  const valid = p => enabled && mode===p.mode && time()<p.plan.expiresAt && revision()===p.plan.contextRevision && authorize(p.plan.actionId,p.plan.normalizedParameters)===true;
  const drop = () => pending.clear();
  function interpret(text, locale, requestId, parameters={}) {
    if (!enabled||!identifier(requestId)||typeof text!=='string'||text.length>256||!LOCALES.includes(locale)) return msg(requestId,'unavailable','assistant.invalidInput');
    const phrase=normalize(text), matches=[...registry.values()].filter(c=>c.aliases[locale]?.includes(phrase));
    if(matches.length!==1) return msg(requestId,'needsInput',matches.length?'assistant.ambiguous':'assistant.unknownCommand');
    return Object.freeze({requestId,actionId:matches[0].id,parameters});
  }
  function propose(intent) {
    const id=intent?.requestId;
    if(!enabled||!record(intent)||!identifier(id)||Object.keys(intent).some(k=>!['requestId','actionId','parameters'].includes(k)))return msg(id,'unavailable','assistant.invalidInput');
    if(busy||seen.has(id)||seen.size>=maxRequests)return msg(id,'unavailable','assistant.duplicateOrBusy');
    // One active plan; any new valid request supersedes a pending confirmation.
    seen.add(id);drop();
    const c=registry.get(intent.actionId);
    if(!c||!c.supportedModes.includes(mode)||(mode!=='executor'&&c.risk!=='read'))return msg(id,'unavailable','assistant.actionUnavailable');
    const params=validate(c.inputSchema,intent.parameters);
    if(!params)return msg(id,'needsInput','assistant.invalidParameters');
    try {
      if(authorize(c.id,params)!==true)return msg(id,'unavailable','assistant.notAuthorized');
      const contextRevision=revision(), summary=c.summarize(params);
      if(typeof summary!=='string'||!summary.trim()||summary.length>4096)return msg(id,'failed','assistant.invalidSummary');
      const plan=Object.freeze({planId:'plan-'+(++sequence),requestId:id,actionId:c.id,normalizedParameters:params,summary,risk:c.risk,contextRevision,expiresAt:time()+ttlMs});
      pending.set(plan.planId,{plan,mode});
      return Object.freeze({plan,result:msg(id,c.risk==='consequential'?'needsConfirmation':'needsInput',c.risk==='consequential'?'assistant.confirmPlan':'assistant.ready')});
    } catch {return msg(id,'failed','assistant.planFailed');}
  }
  async function run(planId, confirmed) {
    const entry=pending.get(planId);
    if(!entry||busy)return msg(undefined,'unavailable','assistant.planUnavailable');
    const p=entry.plan;
    if(p.risk==='consequential'&&!confirmed)return msg(p.requestId,'needsConfirmation','assistant.confirmPlan');
    // Consume before running to prevent replay and concurrent invocation.
    pending.delete(planId);busy=true;
    try {
      if(!valid(entry))return msg(p.requestId,'unavailable','assistant.planExpiredOrChanged');
      const result=await registry.get(p.actionId).execute(p.normalizedParameters);
      if(!record(result)||!STATUSES.includes(result.status)||!identifier(result.messageKey)||!record(result.messageArgs??{})||!Object.values(result.messageArgs??{}).every(scalar))return msg(p.requestId,'failed','assistant.invalidResult');
      return msg(p.requestId,result.status,result.messageKey,result.messageArgs);
    }catch{return msg(p.requestId,'failed','assistant.executionFailed');}finally{busy=false;}
  }
  const host=Object.freeze({
    setMode(next){if(!MODES.includes(next))throw Error('Invalid mode');if(next!==mode){drop();mode=next;}},
    setEnabled(next){if(typeof next!=='boolean')throw Error('Invalid enabled');if(!next)drop();enabled=next;},
    executePrepared(planId){return run(planId,false);},
    // Call ONLY from the trusted, explicit confirmation UI for the displayed plan.
    confirmFromUi(planId){return run(planId,true);},
    cancel(planId){const entry=pending.get(planId);pending.delete(planId);return msg(entry?.plan.requestId,'cancelled','assistant.cancelled');}
  });
  return Object.freeze({interpret,propose,host});
}

window.PakerAssistantCore = Object.freeze({createAssistant, VERSION, LOCALES});
})();
