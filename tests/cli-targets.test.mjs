import test from "node:test";
import assert from "node:assert/strict";
import { CodexRuntimeAdapter } from "../apps/server/src/adapters/codex/CodexRuntimeAdapter.mjs";
import { CodexCliClient } from "../apps/server/src/adapters/codex/CodexCliClient.mjs";

const A = "20000000-0000-4000-8000-000000000001";
const B = "20000000-0000-4000-8000-000000000002";
const conversationId = "codex:" + A;
function setup() {
  const calls = [], writes = [], stops = [], events = [];
  const adapter = new CodexRuntimeAdapter({executable:process.execPath,approvalPolicy:"on-request"}, {publish(e){events.push(e)}});
  adapter.cli = {
    isAvailable:()=>true,
    start(_,opts) {
      const args = CodexCliClient.prototype.buildArgs.call({config:{}}, opts);
      calls.push({args,opts});
      return {args};
    },
    async stop(id){ stops.push(id); return true; },
    write(...args){ writes.push(args); return true; }
  };
  return {adapter,calls,writes,stops,events};
}
async function seed(kit,threadId) {
  const {task}=await kit.adapter.sendMessage({content:"first",clientId:"tab",requestId:threadId});
  const {onEvent}=kit.calls.at(-1).opts;
  onEvent({type:"thread.started", thread_id:threadId});
  onEvent({type:"turn.completed"});
  return task;
}

for(const action of ["PROMPT","TASK","RUN"]){
  test(action+" follows an explicit CLI thread even with a newer sibling", async()=>{
    const k=setup();
    await seed(k,A);
    await seed(k,B);
    const input={conversationId,resumeLast:true,content:"follow up",clientId:"tab",requestId:"owned"};
    if(action==="PROMPT") await k.adapter.sendMessage(input);
    if(action==="TASK") await k.adapter.startTask(input);
    if(action==="RUN") await k.adapter.runAction("continue",input);
    const {args,opts}=k.calls[2];
    assert.deepEqual(args.slice(-6),["exec","resume",A,"--json","--skip-git-repo-check","-"]);
    opts.onEvent({type:"thread.started",thread_id:A});
    assert.equal(k.adapter.conversations.length,2);
    assert.deepEqual(k.events.at(-1).payload,{threadId:A,surface:"cli",clientId:"tab",requestId:"owned"});
    assert.equal(k.adapter.conversations[0].taskIds.length,2);
  });
}
test("a missing or stale CLI target never resumes the latest chat",async()=>{
  const k=setup();
  for(const id of [undefined,conversationId,"hermes:"+A,"codex:desktop:"+A,"codex:conversation:1"]){
    await assert.rejects(k.adapter.sendMessage({content:"x",conversationId:id,resumeLast:true}),/confirmed CLI/);
  }
  assert.equal((await k.adapter.runAction("new-task")).metadata.draft,true);
  assert.equal(k.calls.length,0);
});
test("STOP and approvals never fall through to a sibling task", async()=>{
  const k=setup();
  const {task}=await k.adapter.sendMessage({content:"x",approvalPolicy:"never"});
  const {opts}=k.calls[0];
  assert.equal(opts.approvalPolicy,"on-request");
  opts.onEvent({type:"thread.started",thread_id:A});
  opts.onEvent({type:"approval.requested",approval:{id:"one",command:"fixture"}});
  assert.equal((await k.adapter.cancelTask("unknown")).metadata.noop,true);
  assert.equal((await k.adapter.runAction("stop",{conversationId:"codex:"+B})).metadata.noop,true);
  assert.equal((await k.adapter.decideApproval({decision:"approve"})).status,"idle");
  const approve={approvalId:"one",conversationId,decision:"approve",taskId:task.id};
  await assert.rejects(k.adapter.decideApproval({...approve,conversationId:"codex:"+B}), /target/);
  await assert.rejects(k.adapter.decideApproval({...approve,approvalScope:"session"}), /single/);
  assert.deepEqual(k.stops,[]);assert.deepEqual(k.writes,[]);
  k.adapter.cli.write=()=>false;
  await assert.rejects(k.adapter.decideApproval(approve),/closed/);
  assert.equal(k.adapter.approvals[0].status,"pending");
  opts.onExit({code:0});
  assert.equal(k.adapter.approvals[0].status,"cancelled");
});
test("an unexpected resumed thread fails without changing the remembered ID",async()=>{
  const k=setup();await seed(k,A);
  const {task}=await k.adapter.sendMessage({conversationId,resumeLast:true,content:"x"});
  k.calls.at(-1).opts.onEvent({type:"thread.started",thread_id:B});
  assert.equal(task.status,"failed");assert.equal(task.metadata.threadId,A);
  assert.deepEqual(k.stops,[task.id]);
});
test("known CLI advisory lines are suppressed and real errors remain visible",()=>{
  const k=setup();
  k.adapter.handleCliStderr("test","- To review requests yourself, run this turn from the TUI.");
  k.adapter.handleCliStderr("test","- To review requests yourself, invalid operation");
  k.adapter.handleCliStderr("test","provider unavailable");
  assert.equal(k.events.filter(e=>e.type==="runtime.error").length,2);
});
