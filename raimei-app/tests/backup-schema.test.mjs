import test from "node:test";
import assert from "node:assert/strict";
import {createPersonalBackupSnapshot,validatePersonalBackupSnapshot,personalMemorySignature,BACKUP_SNAPSHOT_SCHEMA} from "../src/backup-schema.js";
import {createMemoryRecord} from "../src/memory-schema.js";
function sample(){return createPersonalBackupSnapshot({uid:"uid-1",memories:[{sourceId:"memory-1",category:"note",details:"Keep the manual",source:"Manual entry",certainty:"confirmed",validity:"current"}],conversations:[{sourceId:"conversation-1",title:"PA setup",mode:"auto",status:"active",messages:[{sourceId:"m1",role:"user",text:"How to connect it?"},{sourceId:"m2",role:"assistant",text:"Check the signal path."}]}]});}
test("new backup envelope v2 may contain preserved legacy v1 memory records",()=>{
 const s=sample();assert.equal(BACKUP_SNAPSHOT_SCHEMA,2);assert.equal(s.schemaVersion,2);assert.equal(s.memories[0].schemaVersion,undefined);
 assert.equal(validatePersonalBackupSnapshot(s,"uid-1").memories.length,1);
});
test("personal backup contains only account-owned memories and conversation history",()=>{
 const s=sample();assert.equal(s.uid,"uid-1");assert.deepEqual(s.included,["memories","conversationHistory"]);assert.ok(s.excluded.includes("clubMembership"));assert.ok(s.excluded.includes("pdfOriginalAndRenderedPages"));assert.equal(Object.hasOwn(s,"documents"),false);
});
test("backup rejects other account IDs, invalid conversation roles and text-only PDFs",()=>{
 const s=sample();assert.throws(()=>validatePersonalBackupSnapshot(s,"other-uid"),/別のアカウント/);
 const invalid=structuredClone(s);invalid.conversations[0].messages[0].role="system";assert.throws(()=>validatePersonalBackupSnapshot(invalid,"uid-1"),/会話履歴/);
 const pdf=structuredClone(s);pdf.documents=[{title:"Text only",chunks:["No diagram"]}];assert.throws(()=>validatePersonalBackupSnapshot(pdf,"uid-1"),/文字だけの旧PDF/);
});
test("personal memory signatures preserve legacy v1 semantics and include v2 metadata",()=>{
 const v1={category:"note",details:"PA setup",source:"Teacher",certainty:"confirmed",validity:"current"};
 assert.equal(personalMemorySignature(v1),personalMemorySignature({...v1}));
 const v2=createMemoryRecord({uid:"uid-1",category:"note",details:"PA setup",source:"Teacher",memoryPriority:6});
 assert.notEqual(personalMemorySignature(v2),personalMemorySignature({...v2,memoryPriority:5}));
});
test("backup validation rejects missing record IDs and excessive counts",()=>{
 const s=sample();delete s.memories[0].sourceId;assert.throws(()=>validatePersonalBackupSnapshot(s,"uid-1"),/個人記憶/);
 const tooMany=sample();tooMany.memories=Array.from({length:501},(_,i)=>({sourceId:"m"+i,category:"note",details:"Entry "+i,source:"Manual",certainty:"confirmed",validity:"current"}));assert.throws(()=>validatePersonalBackupSnapshot(tooMany,"uid-1"),/個人記憶/);
 const tooManyMsgs=sample();tooManyMsgs.conversations[0].messages=Array.from({length:201},(_,i)=>({sourceId:"x"+i,role:"user",text:"Message"}));assert.throws(()=>validatePersonalBackupSnapshot(tooManyMsgs,"uid-1"),/会話履歴/);
});
test("legacy V1 envelope remains readable and keeps historical certainty untouched",()=>{
 const s=sample();s.schemaVersion=1;delete s.memories[0].schemaVersion;s.memories[0].certainty="historical";s.memories[0].validity="current";
 const ok=validatePersonalBackupSnapshot(s,"uid-1");assert.equal(ok.memories[0].certainty,"historical");assert.equal(ok.memories[0].validity,"current");
});
test("V2 backup exports and validates source reference separately from stable record ID",()=>{
 const m=createMemoryRecord({uid:"uid-1",category:"learning",details:"PA gain staging",sourceType:"official_document",sourceId:"manual-page-8",assertionType:"verified_fact",certainty:"confirmed",validity:"current",memoryPriority:7,tags:["PA","基礎"]});
 const s=createPersonalBackupSnapshot({uid:"uid-1",memories:[{sourceRecordId:"memory-2",...m}],conversations:[]});
 assert.equal(validatePersonalBackupSnapshot(s,"uid-1").memories[0].sourceId,"manual-page-8");
 const bad=structuredClone(s);bad.memories[0].memoryPriority=99;assert.throws(()=>validatePersonalBackupSnapshot(bad,"uid-1"),/個人記憶/);
});
