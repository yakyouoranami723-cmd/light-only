import { MEMORY_SCHEMA_VERSION, restoreMemoryRecord } from "./memory-schema.js";
export const BACKUP_SNAPSHOT_SCHEMA=2;
export const LEGACY_BACKUP_SNAPSHOT_SCHEMA=1;
export const BACKUP_MAX_MEMORIES=500;
export const BACKUP_MAX_CONVERSATIONS=50;
export const BACKUP_MAX_MESSAGES_PER_CONVERSATION=200;

export function personalMemorySignature(memory){
 const version=memory?.schemaVersion??1;
 if(version===1)return JSON.stringify([1,memory.category,memory.details,memory.source||"",memory.certainty,memory.validity]);
 return JSON.stringify([2,memory.category,memory.details,memory.source||"",memory.sourceType,memory.sourceId||"",memory.assertionType,memory.certainty,memory.validity,memory.memoryType,memory.memoryPriority,memory.referencePriority,memory.temporary===true,memory.reviewAfterYears??null,Array.isArray(memory.tags)?memory.tags:[]]);
}
function assertArray(value,max,label){if(!Array.isArray(value)||value.length>max)throw new Error(label+"の件数が上限を超えています。");}
export function createPersonalBackupSnapshot({uid,exportedAt=new Date().toISOString(),memories=[],conversations=[]}){
 if(!uid)throw new Error("ログイン状態を確認できません。");
 assertArray(memories,BACKUP_MAX_MEMORIES,"個人記憶");
 assertArray(conversations,BACKUP_MAX_CONVERSATIONS,"会話履歴");
 for(const c of conversations)assertArray(c.messages,BACKUP_MAX_MESSAGES_PER_CONVERSATION,"会話メッセージ");
 return {format:"raimei-personal-data",schemaVersion:BACKUP_SNAPSHOT_SCHEMA,uid,exportedAt,included:["memories","conversationHistory"],excluded:["profile","notifications","clubMembership","bandMembership","sharedClubData","sharedBandData","pdfOriginalAndRenderedPages"],memories,conversations};
}
function validLegacyMemory(m){
 return Boolean(m&&typeof m.sourceId==="string"&&m.sourceId.length>0&&m.sourceId.length<=128&&
 ["profile","preference","experience","goal","learning","note"].includes(m.category)&&
 typeof m.details==="string"&&m.details.trim()&&m.details.length<=4000&&
 typeof m.source==="string"&&m.source.length<=500&&
 ["confirmed","historical","inferred","unverified"].includes(m.certainty)&&
 ["current","historical","both"].includes(m.validity));
}
function validV2Memory(m){
 if(!m||m.schemaVersion!==MEMORY_SCHEMA_VERSION||typeof m.sourceRecordId!=="string"||!m.sourceRecordId||m.sourceRecordId.length>128)return false;
 try{restoreMemoryRecord({uid:"backup-validation-uid",memory:m});return true;}catch{return false;}
}
function validMemory(m,version){
 if(version===LEGACY_BACKUP_SNAPSHOT_SCHEMA)return (m?.schemaVersion===undefined||m.schemaVersion===1)&&validLegacyMemory(m);
 if(m?.schemaVersion===2)return version===BACKUP_SNAPSHOT_SCHEMA&&validV2Memory(m);
 return (m?.schemaVersion===undefined||m.schemaVersion===1)&&validLegacyMemory(m);
}
export function validatePersonalBackupSnapshot(snapshot,expectedUid){
 if(!snapshot||snapshot.format!=="raimei-personal-data"||![LEGACY_BACKUP_SNAPSHOT_SCHEMA,BACKUP_SNAPSHOT_SCHEMA].includes(snapshot.schemaVersion)||typeof snapshot.uid!=="string"||snapshot.uid!==expectedUid)throw new Error("このバックアップは別のアカウント向けか、対応していない形式です。");
 if(Array.isArray(snapshot.documents)&&snapshot.documents.length>0)throw new Error("文字だけの旧PDFバックアップは復元できません。PDF原本とページ画像を保持する新方式に対応したバックアップ形式ではありません。");
 assertArray(snapshot.memories,BACKUP_MAX_MEMORIES,"個人記憶");
 assertArray(snapshot.conversations,BACKUP_MAX_CONVERSATIONS,"会話履歴");
 for(const memory of snapshot.memories)if(!validMemory(memory,snapshot.schemaVersion))throw new Error("バックアップ内の個人記憶が不正です。");
 for(const c of snapshot.conversations){
  if(!c||typeof c.sourceId!=="string"||typeof c.title!=="string"||c.title.length>120||
   !["auto","oto"].includes(c.mode)||!["active","archived"].includes(c.status)||!Array.isArray(c.messages)||c.messages.length>BACKUP_MAX_MESSAGES_PER_CONVERSATION||
   c.messages.some(m=>!m||!["user","assistant"].includes(m.role)||typeof m.text!=="string"||!m.text.trim()||m.text.length>20000))throw new Error("バックアップ内の会話履歴が不正です。");
 }
 return snapshot;
}
