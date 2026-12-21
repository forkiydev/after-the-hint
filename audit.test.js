'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {join} = require('node:path');
const A = require('./audit.js');
const packet=require('./example.json');
const rows=packet.traces;
const one=(i=0)=>structuredClone(rows[i]);
const d=(n,b=true)=>({minimumHours:n,requireDifferentPrompt:b});
test('replays the archived result, including row-level decisions',()=>assert.deepEqual(A.verify(packet),packet));
test('same scorer ships in browser and Node',()=>{
  const text = f=>fs.readFileSync(join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
  assert.ok(text('index.html').includes(text('audit.js').trim()));
  assert.ok(text('index.html').includes(JSON.stringify(rows,null,2)));
});
test('separates assistance at practice from subsequent assistance',()=>{
  const r=A.evaluate(rows);assert.deepEqual(r.followup.numerator,['R01','R05','R09']);
  assert.deepEqual(r.followup.denominator,['R01','R02','R05','R09','R11']);
  assert.deepEqual(r.followup.excluded.aided,['R04','R12']);assert.equal(r.practice.assistedCorrect.length,7);
});
test('no grade and no response stay outside the denominator',()=>{
  const r=A.evaluate([one(2),one(7)]);assert.equal(r.followup.fraction,null);
  assert.equal(r.coverage.fraction,0);assert.deepEqual(r.followup.excluded,{missing:['R03'],unscored:['R08']});
});
test('inclusive time boundary, insensitive to subsequent correct retry',()=>{
  const t=one(1);t.checks[0].hours=168;const r=A.evaluate([t]);assert.equal(r.followup.total,1);assert.equal(r.followup.count,0);
  t.checks[0].hours=167;assert.equal(A.evaluate([t]).followup.total,0);
});
test('an earlier test prevents cherry-picking a later correct test',()=>{
  assert.equal(A.evaluate([one(6)]).decisions[0].status,'early');
  assert.equal(A.evaluate([one(6)],d(24)).decisions[0].status,'pass');
});
test('matching prompts ignore case, formatting and Unicode width',()=>{
  const t=one();t.checks[0].prompt=' Ｍovie  TONIGHT? ';
  assert.equal(A.evaluate([t]).decisions[0].status,'repeat');
  assert.equal(A.evaluate([t],d(168,false)).decisions[0].status,'pass');
});
test('multiple disqualifications kept in a stable order, counted once',()=>{
  const t=one();Object.assign(t.checks[0],{hours:12,help:'hint',prompt:t.practice.prompt,result:'unscored'});
  const r=A.evaluate([t]);assert.deepEqual(r.decisions[0].exclusions,['early','aided','repeat','unscored']);assert.deepEqual(r.followup.excluded,{early:['R01']});
});
test('sensitivity and complete accounting across six policies',()=>{
  for(const [h,n,a,b] of [[168,true,3,5],[72,true,3,6],[24,true,4,7],[168,false,4,6],[72,false,4,7],[24,false,5,8]]){
    const r=A.evaluate(rows,d(h,n));assert.equal(r.followup.count,a);assert.equal(r.followup.total,b);
    const all=[...Object.values(r.followup.excluded).flat(),...r.followup.denominator];assert.equal(all.length,rows.length);assert.equal(new Set(all).size,rows.length);
  }
});
test('rejects invalid ID, duplicate ID and malformed event order',()=>{
  assert.throws(()=>A.evaluate([one(),one()]),/ID/);const t=one(1);t.checks.reverse();assert.throws(()=>A.evaluate([t]),/ordered/);
  assert.throws(()=>A.evaluate([{...one(),id:'bad id'}]),/ID/);
});
test('rejects invalid labels, missing fields, wrong types and unexpected metadata',()=>{
  for(const op of [t=>t.practice.result='true',t=>t.checks[0].help='n/a',t=>t.checks[0].hours=-2,t=>delete t.checks,t=>t.extra=1]){
    let t=one();op(t);assert.throws(()=>A.evaluate([t]));
  }
  assert.throws(()=>A.evaluate(rows,d(0,'yes')));assert.throws(()=>A.evaluate([],d(24)));
});
test('changed decisions, IDs or totals fail replay, version changes fail too',()=>{
  for(const op of [t=>t.result.coverage.count++,t=>t.result.followup.numerator.reverse(),t=>t.result.decisions[0].status='fail',t=>t.version='0.2.0',t=>t.source='live']){
    const t=structuredClone(packet);op(t);assert.throws(()=>A.verify(t));
  }
});
test('key order is irrelevant and replays are deterministic',()=>{
  const v=JSON.stringify(packet);const t=structuredClone(packet);t.result=Object.fromEntries(Object.entries(t.result).reverse());
  assert.deepEqual(A.verify(t),packet);assert.deepEqual(A.evaluate(rows),A.evaluate(rows));assert.equal(JSON.stringify(packet),v);
});
