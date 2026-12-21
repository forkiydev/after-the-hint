'use strict';
const fs = require('node:fs');
const {join} = require('node:path');
const audit = require('./audit.js');
try {
  const path = process.argv[2] || join(__dirname, 'example.json');
  if (fs.statSync(path).size > 1000000) throw new Error('Use a packet smaller than 1 MB.');
  const packet = audit.verify(JSON.parse(fs.readFileSync(path,'utf8')));
  const {practice, followup, coverage} = packet.result;
  if (process.argv.includes('--json')) console.log(JSON.stringify(packet.result,null,2));
  else {
    console.log('Reproduced from synthetic records. Rule v'+audit.version);
    console.log('Delay >= '+packet.rule.minimumHours+' h. Require different text: '+packet.rule.requireDifferentPrompt);
    console.log('Final practice: '+practice.count+'/'+practice.total+' ('+practice.assistedCorrect.length+' assisted successes)');
    console.log('Unaided first checks: '+(followup.total ? followup.count+'/'+followup.total : 'undefined'));
    console.log('Coverage: '+coverage.count+'/'+coverage.total);
    for(const d of packet.result.decisions)console.log(d.id+'   '+audit.reasons[d.status]);
  }
} catch(err) {
  console.error('Cannot reproduce this file. '+err.message);
  process.exitCode = 1;
}
