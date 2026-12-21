/* After the Hint • local, deterministic replay • no external dependencies */
'use strict';
const HintAudit = (() => {
  const format = 'after-the-hint/1';
  const version = '0.1.0';
  const standard = Object.freeze({minimumHours:168, requireDifferentPrompt:true});
  const reasons = Object.freeze({
    pass:'Correct', fail:'Incorrect', missing:'No follow-up',
    early:'Too early', aided:'Help at follow-up', repeat:'Prompt repeated', unscored:'No grade'
  });
  const check = (v, msg) => {if (!v) throw new Error(msg)};
  const strict = (obj, fields) => {
    check(obj && Object.getPrototypeOf(obj)===Object.prototype &&
      JSON.stringify(Object.keys(obj).sort())===JSON.stringify(fields.split(' ').sort()),
      'Unexpected or missing fields. See the input format.');
  };
  const clean = s => s.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
  function validateTurn(turn,isCheck) {
    strict(turn, 'prompt answer help result'+(isCheck?' hours':''));
    for (const field of ['prompt','answer']) {
      const t=turn[field];
      check(typeof t==='string' && t.trim().length && t.length<=400, 'Invalid prompt or response');
    }
    check(['none','hint','answer'].includes(turn.help), 'Unknown assistance label');
    check(['correct','incorrect',...(isCheck?['unscored']:[])].includes(turn.result), 'Unknown grade');
    if (isCheck) check(Number.isSafeInteger(turn.hours) && turn.hours>=0, 'Invalid time since practice');
  }
  function evaluate(traces,rule=standard) {
    strict(rule,'minimumHours requireDifferentPrompt');
    check(Number.isInteger(rule.minimumHours)&&rule.minimumHours>=0&&rule.minimumHours<=8760&&
      typeof rule.requireDifferentPrompt==='boolean','Invalid follow-up rule');
    check(Array.isArray(traces)&&traces.length>0&&traces.length<=500,'Expected 1 to 500 records');
    const seen=new Set(), excluded={}, decisions=[], practiceIds=[], assistedIds=[], numerator=[], denominator=[];
    for (const t of traces) {
      strict(t,'id skill practice checks');
      check(typeof t.id==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(t.id)&&!seen.has(t.id),'Invalid or duplicate ID');
      seen.add(t.id);
      check(typeof t.skill==='string'&&t.skill.trim().length&&t.skill.length<100, 'Missing skill');
      validateTurn(t.practice,false);
      check(Array.isArray(t.checks)&&t.checks.length<=100,'Bad follow-up list');
      let last=-1;
      for(const obs of t.checks){
        validateTurn(obs,true);
        check(obs.hours>last,'Follow-ups must be strictly ordered by elapsed hours');
        last=obs.hours;
      }
      if(t.practice.result==='correct'){
        practiceIds.push(t.id);
        if(t.practice.help!=='none')assistedIds.push(t.id);
      }
      // Only the very first check is eligible. A later retry cannot replace it.
      const probe=t.checks[0], reasonsHere=[];
      if(!probe) reasonsHere.push('missing');
      else{
        if(probe.hours<rule.minimumHours)reasonsHere.push('early');
        if(probe.help!=='none')reasonsHere.push('aided');
        if(rule.requireDifferentPrompt && clean(probe.prompt)===clean(t.practice.prompt))reasonsHere.push('repeat');
        if(probe.result==='unscored')reasonsHere.push('unscored');
      }
      let status=reasonsHere[0];
      if(status) (excluded[status]??=[]).push(t.id);
      else {
        denominator.push(t.id);
        status=probe.result==='correct'?'pass':'fail';
        if(status==='pass')numerator.push(t.id);
      }
      decisions.push({id:t.id,status,exclusions:reasonsHere,ignoredRetries:Math.max(0,t.checks.length-1)});
    }
    const ratio=(n,d)=>({count:n,total:d,fraction:d?n/d:null});
    return {
      practice:{...ratio(practiceIds.length,traces.length),correct:practiceIds,assistedCorrect:assistedIds},
      followup:{...ratio(numerator.length,denominator.length),numerator,denominator,excluded},
      coverage:ratio(denominator.length,traces.length),decisions
    };
  }
  const pack=(traces,rule=standard)=>({
    format,version,source:'synthetic',rule:{...rule},traces:JSON.parse(JSON.stringify(traces)),result:evaluate(traces,rule)
  });
  const sorted=v=> Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
  const verify=packet=>{
    strict(packet,'format version source rule traces result');
    check(packet.format===format && packet.version===version && packet.source==='synthetic','Unsupported packet type or version');
    const actual=pack(packet.traces,packet.rule);
    check(JSON.stringify(sorted(actual.result))===JSON.stringify(sorted(packet.result)),
      'The reported results differ from the replay.');
    return actual;
  };
  return Object.freeze({format,version,standard,reasons,evaluate,pack,verify});
})();
if(typeof module!=='undefined' && module.exports)module.exports=HintAudit;
