'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const fixture = require('./experimentalBudgetFixture.cjs');

function executable(group, worker) {
  const file=path.join(group.directory,worker.workerId+'.cjs');
  fs.writeFileSync(file,`if(process.argv.includes('app-server')){
    require(${JSON.stringify(require.resolve('./parentBatchHookFixture.cjs'))}).run();
    }else{const fs=require('node:fs');
    const Database=require(${JSON.stringify(require.resolve('better-sqlite3'))});
    const marker=${JSON.stringify(path.join(group.directory,worker.workerId+'.started.json'))};
    const db=new Database(process.env.GENOS_DB_PATH,{readonly:true});
    const row=db.prepare('SELECT status,reserved_tokens FROM experimental_model_budget_sessions WHERE agent_id=? ORDER BY rowid DESC LIMIT 1').get(${JSON.stringify(worker.workerId)});
    fs.writeFileSync(marker,JSON.stringify(row));db.close();
    const deadline=Date.now()+15000;process.stdin.resume();process.stdin.on('end',()=>{
      const timer=setInterval(()=>{
        const peers=fs.readdirSync(${JSON.stringify(group.directory)}).filter(name=>name.endsWith('.started.json'));
        if(peers.length<2&&Date.now()<deadline)return;
        clearInterval(timer);
        const report={outcome:'unresolved',claims:[],uncertainties:['Deterministic parallel CLI fixture; no model executed.']};
        const events=[{type:'turn.started'},{type:'item.completed',item:{type:'agent_message',text:JSON.stringify(report)}},
          {type:'turn.completed',usage:{input_tokens:80,cached_input_tokens:40,output_tokens:10}}];
        for(const event of events)process.stdout.write(JSON.stringify(event)+'\\n');
      },25);
    });}`);
  return file;
}

async function mission(group, worker) {
  await require('../../src/services/topologyWorkerPersistenceService').ensureTopologyWorker(group.db,{
    workerId:worker.workerId,parentId:group.parentId,workspaceId:group.workspace.id,
    role:worker.assignment.workerKind,workerKind:worker.assignment.workerKind,
    workerAssignment:worker.assignment,methodContract:worker.assignment.methodContract,
    mission:worker.mission,workerTokenLimit:worker.tokens,executionBudget:{...group.budget,tokens:worker.tokens} });
  await require('../../src/services/missionIdentityService').attachAgent(group.db,{
    missionId:group.missionId,agentId:worker.workerId,role:worker.assignment.workerKind });
  const row=await group.db.get('SELECT metadata_json FROM agents WHERE id=?',worker.workerId);
  return {...fixture.mission(group,worker.workerId),workerKind:worker.assignment.workerKind,
    role:worker.assignment.workerKind,workerContractJson:JSON.stringify(JSON.parse(row.metadata_json).workerContract),
    executionBudgetJson:JSON.stringify({...group.budget,tokens:worker.tokens}),
    executionPolicyJson:JSON.stringify({allowFileEdits:false,allowedCommands:[]})};
}

async function run(group, worker) {
  const input=await mission(group,worker);const file=executable(group,worker);
  const result=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[path.join(__dirname,'../../bin/genos-agent-runtime.cjs')],{
      env:{...process.env,CODEX_EXECUTABLE:file,GENOS_DB_BOOTSTRAP_SKIP:'1'},windowsHide:true,stdio:['pipe','pipe','pipe']});
    let stderr='';const chunks=[];child.stdout.on('data',chunk=>chunks.push(chunk));child.stderr.on('data',chunk=>{stderr+=chunk;});
    child.on('error',reject);child.on('close',code=>{
      const failures=[];
      require('../../src/services/runtimeProtocol').decodeEvents(Buffer.concat(chunks),event=>{
        if(['AGENT_RUNTIME_ERROR','BUDGET_EXHAUSTED','WORKER_CONTRACT_VIOLATION'].includes(event.eventType))failures.push(event);
      });
      resolve({code,stderr,failures});
    });
    child.stdin.end(require('../../src/services/runtimeProtocol').encodeMission(input));
  });
  const marker=path.join(group.directory,worker.workerId+'.started.json');
  const observed=fs.existsSync(marker)?JSON.parse(fs.readFileSync(marker,'utf8')):null;
  return {...result,reservationBeforeSpawn:observed?.status==='active'&&observed.reserved_tokens===worker.tokens};
}

module.exports={run};
