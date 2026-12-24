import test from "node:test";
import assert from "node:assert/strict";
import {createMemoryRecord,restoreMemoryRecord,getMemoryReviewAfterYears,MEMORY_SCHEMA_VERSION,MEMORY_MAX_RECORDS,assertMemoryCapacity} from "../src/memory-schema.js";
test("new personal memory uses schema v2 and separates provenance, assertion, certainty, validity and priority",()=>{
 assert.deepEqual(createMemoryRecord({uid:"uid-a",category:"learning",details:"PAの基礎を学習中",source:"本人の手動登録",certainty:"user_stated",validity:"current",memoryPriority:5,sourceType:"manual_entry",assertionType:"user_statement"}),{
  ownerUid:"uid-a",createdByUid:"uid-a",scopeType:"personal",scopeId:"uid-a",privacy:"private",classificationStatus:"classified",
  category:"learning",details:"PAの基礎を学習中",source:"本人の手動登録",sourceType:"manual_entry",sourceUid:"uid-a",sourceId:"",
  assertionType:"user_statement",certainty:"user_stated",validity:"current",memoryType:"fact",memoryPriority:5,
  referencePriority:"context-dependent",temporary:false,reviewAfterYears:2,tags:[],schemaVersion:MEMORY_SCHEMA_VERSION
 });
});
test("new memory defaults conservatively and keeps reference priority context-dependent",()=>{
 const m=createMemoryRecord({uid:"uid-a",category:"note",details:"作業手順の確認"});
 assert.equal(m.certainty,"user_stated");assert.equal(m.memoryPriority,5);assert.equal(m.reviewAfterYears,2);
 assert.equal(m.referencePriority,"context-dependent");assert.equal(m.privacy,"private");
});
test("priority review horizons are metadata and never schedule automatic deletion",()=>{
 assert.equal(getMemoryReviewAfterYears(1),1);assert.equal(getMemoryReviewAfterYears(3),1);
 assert.equal(getMemoryReviewAfterYears(4),2);assert.equal(getMemoryReviewAfterYears(5),2);
 assert.equal(getMemoryReviewAfterYears(6),5);assert.equal(getMemoryReviewAfterYears(7),5);
 assert.equal(getMemoryReviewAfterYears(8),null);assert.equal(getMemoryReviewAfterYears(10),null);
 assert.throws(()=>getMemoryReviewAfterYears(0));assert.throws(()=>getMemoryReviewAfterYears(11));
});
test("new schema rejects legacy certainty/validity values that conflated two concepts",()=>{
 assert.throws(()=>createMemoryRecord({uid:"u",category:"note",details:"x",certainty:"historical"}));
 assert.throws(()=>createMemoryRecord({uid:"u",category:"note",details:"x",validity:"both"}));
});
test("legacy V1 restore preserves historical certainty and both validity without reinterpretation",()=>{
 const r=restoreMemoryRecord({uid:"uid-a",memory:{sourceId:"m1",category:"note",details:"Old",source:"Manual",certainty:"historical",validity:"both"}});
 assert.deepEqual(r,{ownerUid:"uid-a",category:"note",details:"Old",source:"Manual",certainty:"historical",validity:"both",schemaVersion:1});
});
test("legacy V1 malformed records and unsupported versions fail closed",()=>{
 assert.throws(()=>restoreMemoryRecord({uid:"u",memory:{category:"note",details:"",source:"",certainty:"confirmed",validity:"current"}}));
 assert.throws(()=>restoreMemoryRecord({uid:"u",memory:{schemaVersion:9}}));
});
test("V2 validates source/assertion values, priority, tags and temporary flag",()=>{
 const base={uid:"u",category:"note",details:"x"};
 assert.throws(()=>createMemoryRecord({...base,sourceType:"bad"}));
 assert.throws(()=>createMemoryRecord({...base,assertionType:"bad"}));
 assert.throws(()=>createMemoryRecord({...base,memoryPriority:0}));
 assert.throws(()=>createMemoryRecord({...base,memoryType:"internal_thought"}));
 assert.throws(()=>createMemoryRecord({...base,temporary:"yes"}));
 assert.throws(()=>createMemoryRecord({...base,tags:["x".repeat(81)]}));
});
test("V2 backup restore preserves validated fields and ownership",()=>{
 const m=createMemoryRecord({uid:"uid-a",category:"preference",details:"回答には根拠を示す",memoryPriority:8,tags:["回答方針"]});
 const r=restoreMemoryRecord({uid:"uid-a",memory:{...m,sourceRecordId:"m2"}});
 assert.equal(r.schemaVersion,2);assert.equal(r.memoryPriority,8);assert.equal(r.reviewAfterYears,null);assert.equal(r.ownerUid,"uid-a");
});

test("backup-supplied uid metadata cannot override the authenticated restore owner", () => {
  const memory = createMemoryRecord({
    uid: "original-owner", category: "note", details: "Private note",
    sourceType: "user_statement", assertionType: "user_statement"
  });
  const restored = restoreMemoryRecord({
    uid: "current-authenticated-owner",
    memory: { ...memory, uid: "attacker-supplied-uid", sourceRecordId: "record-1" }
  });
  assert.equal(restored.ownerUid, "current-authenticated-owner");
  assert.equal(restored.createdByUid, "current-authenticated-owner");
  assert.equal(restored.scopeId, "current-authenticated-owner");
  assert.equal(restored.sourceUid, "current-authenticated-owner");
});

test("manual memory create/list/backup/restore share a hard record-count ceiling", () => {
  assert.equal(MEMORY_MAX_RECORDS, 500);
  assert.doesNotThrow(() => assertMemoryCapacity(499));
  assert.doesNotThrow(() => assertMemoryCapacity(450, 50));
  assert.throws(() => assertMemoryCapacity(500), /最大500件/);
  assert.throws(() => assertMemoryCapacity(499, 2), /最大500件/);
  assert.throws(() => assertMemoryCapacity(-1), /最大500件/);
});
