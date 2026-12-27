import assert from "node:assert/strict";
import test from "node:test";
import { createSnapshotCache } from "../apps/server/src/infrastructure/SnapshotCache.mjs";

test("100 overlapping reads share one loader, then expire by TTL", async () => {
  let n=0, now=0;
  const cache=createSnapshotCache(()=>now);
  const read=()=>cache.read("health",{ttl:20},async()=>({items:[++n]}));
  const results=await Promise.all(Array.from({length:100},read));
  assert.equal(n,1);
  assert.ok(results.every(item=>item.items[0]===1));
  assert.equal((await read()).phase,"warm");
  now=20;
  assert.equal((await read()).items[0],2);
});
test("an invalidated slow result cannot replace the next generation",async()=>{
  const cache=createSnapshotCache();
  const hold=deferred();
  const stale=cache.read("tasks",{ttl:500},()=>hold.promise);
  cache.clear();
  await cache.read("tasks",{ttl:500},()=>({items:["new"]}));
  hold.resolve({items:["old"]});
  await stale;
  assert.equal((await cache.read("tasks",{ttl:500},assert.fail)).items[0],"new");
});
test("failed refresh and partial answers are not retained",async()=>{
  const cache=createSnapshotCache();
  const read=fn=>cache.read("sessions",{ttl:500},fn);
  await assert.rejects(read(()=>Promise.reject(new Error("offline"))),/offline/);
  const partial=await read(()=>({errors:[{source:"hermes"}]}));
  assert.equal(partial.errors.length,1);
  assert.equal((await read(()=>({items:["back"]}))).items[0],"back");
});

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}
