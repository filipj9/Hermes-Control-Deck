import test from "node:test";
import assert from "node:assert/strict";
import { CodexRuntimeAdapter } from "../apps/server/src/experimental/codex-desktop/CodexRuntimeAdapter.mjs";

for (const status of ["idle", "running", "completed"]) {
  test("background approval follows only its thread with " + status + " foreground", () => {
    const runtime = new CodexRuntimeAdapter({mode:"stub",desktopEnabled:false}, {publish() {}});
    const pending = {threadId:"back",turnId:"back-turn",callId:"back-call"};
    const foreground = {
      threadId:"front",turnId:"front-turn",hasTurnState:status !== "idle",
      working:status === "running",pendingApprovals:[pending]
    };
    if (status === "completed") {
      runtime.tasks.push({id:"done",source:"codex",status,conversationId:"codex:desktop:front",
        metadata:{threadId:"front",turnId:"front-turn",nativeDesktop:true,surface:"desktop"}});
    }
    const seen = [];
    runtime.sessionObserver = {
      snapshot: () => foreground,
      snapshotForThread(threadId) {
        seen.push(threadId);
        const waitingApproval = foreground.pendingApprovals.length > 0;
        return {threadId,turnId:"back-turn",hasTurnState:true,working:waitingApproval,
          waitingApproval,pendingApprovals:foreground.pendingApprovals,
          ...(!waitingApproval && {terminalStatus:"completed",assistantText:"Finished"})};
      }
    };
    const approvals = () => runtime.approvals.filter(a=>a.status==="pending");
    runtime.pollSessionObserver();
    runtime.pollSessionObserver();
    assert.equal(approvals().length,1);
    assert.equal(approvals()[0].conversationId,"codex:desktop:back");
    assert.equal(approvals()[0].metadata.callId,"back-call");
    foreground.pendingApprovals = [];
    runtime.pollSessionObserver();
    assert.deepEqual(seen,["back","back","back"]);
    assert.equal(approvals().length,0);
    assert.equal(runtime.tasks.find(task=>task.metadata.threadId==="back").status,"completed");
  });
}

test("a stale visible thread cannot inherit a pending decision", async () => {
  const adapter = new CodexRuntimeAdapter({mode:"stub",desktopEnabled:false},{publish() {}});
  const pending = {metadata:{threadId:"wanted"}};
  let activations = 0;
  adapter.desktopBridge = {
    isConnected: () => true,
    async activateThread() { activations++; },
    async snapshot() { return {activeThreadKey:"other",waitingApproval:true}; },
    approve: assert.fail,
    reject: assert.fail
  };
  await assert.rejects(adapter.decideObservedDesktopApproval({decision:"approve",conversationId:"codex:desktop:wrong"}, pending), /target changed/);
  assert.equal(activations,0);
  await assert.rejects(adapter.decideObservedDesktopApproval({decision:"reject"}, pending), /target changed/);
  assert.equal(activations,1);
});

test("CDP alone cannot report a working Desktop on an incompatible renderer", async () => {
  const adapter = new CodexRuntimeAdapter({mode:"stub",desktopEnabled:false,surface:"desktop"},{publish() {}});
  adapter.desktopBridge = {isConnected:()=>true,describe:()=>({})};
  assert.equal((await adapter.health("desktop")).ok,false);
  adapter.microHealth = { ready:true, mechanism:"fixture" };
  adapter.desktopBridgeReady = true;
  assert.equal((await adapter.health("desktop")).ok,true);
});

test("a single visible approval card stays pending when the log has not caught up",()=>{
  const adapter = new CodexRuntimeAdapter({mode:"stub",desktopEnabled:false},{publish() {}});
  const native={activeThreadKey:"selected",waitingApproval:true,approvalDetection:"approval-card"};
  const observer={threadId:"selected",hasTurnState:true,waitingApproval:false,pendingApprovals:[]};
  assert.equal(adapter.reconcileNativeApprovalSnapshot(native,observer).waitingApproval,true);
  assert.equal(adapter.reconcileNativeApprovalSnapshot({...native,approvalDetection:"command-registry"},observer).waitingApproval,false);
});
