import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import vm from "node:vm";
const code=fs.readFileSync(new URL("../apps/web/app.js",import.meta.url),"utf8").replace(/\r\n/g,"\n");
function extract(name,scope={}) {
  const pos=code.search(new RegExp("^(?:async )?function "+name+"\\(","m"));
  assert.ok(pos>=0,name);
  return vm.runInNewContext("("+code.slice(pos,code.indexOf("\n}\n",pos)+2)+")",scope);
}
test("a disconnected stream and partial reads outrank cached success",()=>{
 const label=extract("connectionLabel");
 const v={open:true,lastOk:1,partial:[]};
 assert.equal(label(v,5),"LIVE");v.partial=["hermes"];assert.equal(label(v,10),"PARTIAL");
 assert.equal(label(v,18000),"STALE");v.open=false;assert.equal(label(v,10),"LINK");
 const merge=extract("mergeSessions");
 const old=[{source:"hermes",id:"a"},{source:"codex",id:"b"}];
 const next=[{source:"codex",id:"c"}];
 assert.deepEqual([...merge(old,next,["hermes"])],[next[0],old[0]]);
 assert.deepEqual([...merge(old,next,[])],next);
});
test("manual sync skips the cooldown without starting duplicate reads",async()=>{
 let runs=0,done;
 const state={lastFullRefreshAt:Date.now()};
 const sync=extract("refreshAll",{state,performFullRefresh(){runs++;return new Promise(ok=>{done=ok})}});
 await sync({force:true});assert.equal(runs,0);
 const a=sync({force:true,manual:true}),b=sync({force:true,manual:true});
 assert.equal(runs,1);done();await Promise.all([a,b]);
 assert.equal(state.fullRefreshPromise,undefined);
});

test("read polling leaves capacity for authenticated commands inside the same limit",()=>{
  const text=fs.readFileSync(new URL("../apps/server/src/server.mjs",import.meta.url),"utf8").replace(/\r\n/g,"\n");
  const start=text.indexOf("function allowRate(");
  const allow=vm.runInNewContext("("+text.slice(start,text.indexOf("\n}\n",start)+2)+")",
    {rateBuckets:new Map(),config:{server:{rateLimitMax:20,rateLimitWindowMs:60000}}});
  const read={method:"GET",socket:{remoteAddress:"fixture"}};
  const action={...read,method:"POST"};
  for(let i=0;i<18;i++)assert.equal(allow(read),true);
  assert.equal(allow(read),false);
  assert.equal(allow(action),true);assert.equal(allow(action),true);
  assert.equal(allow(action),false);
});
