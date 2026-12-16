'use strict';

const path = require('node:path');
const readline = require('node:readline');
const fs = require('node:fs');

function run() {
  const lines=readline.createInterface({input:process.stdin});
  lines.on('line',line=>{
    const request=JSON.parse(line);
    if(request.id===undefined)return;
    const sourcePath=path.join(process.env.CODEX_HOME,'hooks.json');
    const configuration=JSON.parse(fs.readFileSync(sourcePath,'utf8'));
    const hook={sourcePath:path.join(process.env.CODEX_HOME,'hooks.json'),enabled:true,
      eventName:'preToolUse',trustStatus:'trusted',matcher:'.*',
      command:configuration.hooks.PreToolUse[0].hooks[0].command,key:'deterministic-fixture',currentHash:'fixture-only'};
    const result=request.method==='hooks/list'?{data:[{hooks:[hook]}]}:{};
    process.stdout.write(JSON.stringify({id:request.id,result})+'\n');
  });
}

module.exports={run};
