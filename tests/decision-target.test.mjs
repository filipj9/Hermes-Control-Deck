import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { HermesRuntimeAdapter } from "../apps/server/src/adapters/hermes/HermesRuntimeAdapter.mjs";
import { mapHermesBridgeEvent } from "../apps/server/src/adapters/hermes/HermesBridgeReceiver.mjs";

function gateway(status="pending") {
  const request = {id:"hermes-approval:open", sessionId:"one", taskId:"task-a", status};
  const calls = [];
  const receiver = {
    getApproval:id=>id===request.id ? request : undefined,
    listApprovals:()=>[request],
    queueDecision:x=>{calls.push(x);return {id:"one",status:"queued"}}
  };
  const runtime=Object.assign(Object.create(HermesRuntimeAdapter.prototype),{
    bridgeReceiver:receiver,source:"hermes",eventBus:{publish(){}}
  });
  return {runtime,request,calls};
}
test("a stale approval cannot use a different pending bridge item",async()=>{
  const {runtime,request,calls}=gateway();
  const base={conversationId:"hermes:one",decision:"approve",approvalId:request.id};
  const stale=await runtime.decideApproval({...base,approvalId:"hermes-approval:stale"});
  assert.equal(stale.metadata.noop,true);
  await assert.rejects(runtime.decideApproval({...base,conversationId:"hermes:two"}),/no longer pending/);
  await assert.rejects(runtime.decideApproval({...base,taskId:"hermes:bridge:other"}),/target|task/i);
  assert.equal(runtime.resolveBridgeApproval({conversationId:"hermes:two"}),undefined);
  assert.equal(calls.length,0);
  const queued=await runtime.decideApproval({...base,taskId:"hermes:bridge:task-a"});
  assert.equal(queued.metadata.decisionStatus,"queued");
  assert.equal(queued.taskId,"hermes:bridge:task-a");
  assert.equal(calls.length,1);
});
test("do not submit twice while the gateway owns a decision",async()=>{
  const {runtime,request,calls}=gateway("decision_queued");
  await assert.rejects(runtime.decideApproval({approvalId:request.id,decision:"reject"}), /acknowledgement/);
  assert.equal(calls.length,0);
});
test("only the same task may clear a gateway decision on the same thread",()=>{
  const event=mapHermesBridgeEvent({stage:"approval_requested", taskId:"open", eventId:"one",sessionId:"alpha",gatewayId:"qa",approvalId:"hermes-approval:sample",command:"fixture",runId:"qa-run",timestamp:"2026-01-01T10:00:00Z",profile:"default"})[0];
  const approval=event.payload.approval;
  assert.equal(approval.taskId,event.taskId);
  const state={tasks:[],approvals:[approval],streams:[{source:"hermes",conversationId:approval.conversationId,taskId:"hermes:bridge:other",status:"done",lastAt:Date.parse("2026-01-01T10:01:00Z")}]};
  const source=fs.readFileSync(new URL("../apps/web/app.js",import.meta.url),"utf8").replace(/\r\n/g,"\n");
  const i=source.indexOf("function selectedPendingApprovalFor(");
  const selected=vm.runInNewContext("("+source.slice(i,source.indexOf("\n}\n",i)+2)+")",{state,selectedConversationIdFor:()=>approval.conversationId});
  for(const entry of [approval,{...approval,taskId:undefined}]) {
    state.approvals=[entry];state.streams[0].taskId="hermes:bridge:other";
    assert.equal(selected("hermes"),entry);
    state.streams[0].taskId=undefined;
    assert.equal(selected("hermes"),entry);
    state.streams[0].taskId=event.taskId;
    assert.equal(selected("hermes"),undefined);
  }
});
