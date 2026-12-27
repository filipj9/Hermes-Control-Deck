import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import assert from "node:assert/strict";
const source=fs.readFileSync(new URL("../apps/web/app.js", import.meta.url),"utf8").replace(/\r\n/g,"\n");
function get(name) {
  const start=source.search(new RegExp("^(?:async )?function "+name+"\\(","m"));
  assert.ok(start>=0,name);
  return source.slice(start,source.indexOf("\n}\n",start)+2);
}
const id="20000000-0000-4000-8000-000000000001";
function fixture(surface) {
  const state={activeRuntime:"codex",codexSurfaceMode:surface,codexNewTaskPending:true,clientId:"first",codexPendingRequestId:"r1",
    conversations:[],sectionRefreshPromises:{},approvals:[],selectionBySource:{}};
  const calls=[];
  const ctx=vm.createContext({state,calls,el:{streamPanel:{dataset:{}}},showTargetDraft(){},addLocalEvent:assert.fail,
    setTimeout:fn=>fn(),refreshSection:async (section,options)=>{
      calls.push([section,options.force]);
      state.conversations.push({source:"codex",id:state.selectedConversationId});
    }});
  vm.runInContext(["bindSubmittedSession","refreshSubmittedSession","selectedConversationIdFor","shouldResumeCurrent","selectedPendingApprovalFor"].map(get).join("\n"),ctx);
  return ctx;
}
for(const surface of ["desktop","cli"]){
  test(surface+" binds only after a matching event and refreshes a missing title after an older read",async()=>{
    const ctx=fixture(surface);
    const target=(surface==="desktop"?"codex:desktop:":"codex:")+id;
    const event={source:"codex",type:surface==="desktop"?"conversation.message.created":"conversation.created",
      conversationId:target,payload:{role:"user",clientId:"first",requestId:"r1",threadId:id,surface}};
    const stale={...event,payload:{...event.payload,requestId:"other"}};
    ctx.bindSubmittedSession(stale);
    ctx.bindSubmittedSession({...event,payload:{...event.payload,clientId:"other"}});
    assert.equal(ctx.selectedConversationIdFor("codex"),undefined);
    let release;
    ctx.state.sectionRefreshPromises.sessions=new Promise(resolve=>{release=resolve});
    ctx.bindSubmittedSession(event);
    assert.equal(ctx.selectedConversationIdFor("codex"),target);
    assert.equal(ctx.shouldResumeCurrent("codex","send"),true);
    assert.deepEqual(ctx.calls,[]);
    release();
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(ctx.calls,[["sessions",true]]);
    ctx.bindSubmittedSession(event);
    assert.equal(ctx.calls.length,1);
    ctx.state.approvals=[{source:"codex",conversationId:"another",status:"pending"}];
    assert.equal(ctx.selectedPendingApprovalFor("codex"),undefined);
  });
}
test("a fresh CLI page never guesses the last thread",()=>{
  const ctx=fixture("cli");
  ctx.state.codexSessionMode="current";
  assert.equal(ctx.shouldResumeCurrent("codex","send"),false);
});
