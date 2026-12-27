import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const code=fs.readFileSync(new URL("../apps/web/app.js",import.meta.url),"utf8").replace(/\r\n/g,"\n");
function extract(name,scope={}) {
  const pos=code.search(new RegExp("^(?:async )?function "+name+"\\(","m"));
  assert.ok(pos>=0,name);
  return vm.runInNewContext("("+code.slice(pos,code.indexOf("\n}\n",pos)+2)+")",scope);
}
test("a valid session cookie suffices without storing the operator token",async()=>{
  let hidden=false, removed=false;
  await extract("ensureControlSession",{
    window:{localStorage:{removeItem(){removed=true},setItem:assert.fail}},
    fetch:async url=>({ok:url==="/healthz"}),requestControlToken:assert.fail,hideAuthOverlay(){hidden=true}
  })();
  assert.ok(removed&&hidden);
  assert.doesNotMatch(code,/setItem\("hermes_control_auth_token/);
});
test("an invalid cookie prompts for login and clears the password input",async()=>{
  const el={authTokenInput:{value:"sample"}},paths=[];
  const auth=extract("ensureControlSession",{
    el,window:{localStorage:{removeItem(){},setItem:assert.fail}},
    fetch:async (url,options)=>{ paths.push(url);assert.equal(options.credentials,"same-origin");
      return {ok:url==="/api/auth/session",status:url==="/healthz"?401:200}; },
    requestControlToken:async()=>"sample",hideAuthOverlay(){}
  });
  await auth();assert.deepEqual(paths,["/healthz","/api/auth/session"]);assert.equal(el.authTokenInput.value,"");
});
test("a notification resolves one task and preserves unrelated unread results",()=>{
 const state={completionNotices:[{source:"codex",taskId:"a",unread:true},{source:"codex",taskId:"b",unread:true}]};
 const mark=extract("markTaskCompletionsRead",{state,persistCompletionNotices(){},renderTaskCompletionIndicator(){}});
 mark("codex","a");assert.deepEqual(state.completionNotices.map(n=>n.unread),[false,true]);
 const select=extract("notificationTarget");
 const params=new URLSearchParams("notification=task&source=codex&task=a");
 const items=[{source:"hermes",taskId:"a"},{source:"codex",id:"a"}];
 assert.equal(select(params,items),items[1]);params.set("task","b");
 assert.equal(select(params,items),undefined);
});