export const MEMORY_SCHEMA_VERSION = 2;
export const MEMORY_MAX_RECORDS = 500;

export function assertMemoryCapacity(currentCount, increment = 1) {
  if (!Number.isInteger(currentCount) || currentCount < 0 || !Number.isInteger(increment) || increment < 0 || currentCount + increment > MEMORY_MAX_RECORDS) {
    throw new Error(`個人記憶は最大${MEMORY_MAX_RECORDS}件です。既存データを保持するため、これ以上追加・復元できません。`);
  }
}

export const MEMORY_CATEGORIES = Object.freeze(["profile","preference","experience","goal","learning","note"]);
export const MEMORY_CERTAINTIES = Object.freeze(["confirmed","user_stated","reported","observed","inferred","hypothesis","unverified"]);
export const MEMORY_VALIDITIES = Object.freeze(["current","historical","past","superseded"]);
export const MEMORY_TYPES = Object.freeze(["fact","judgment"]);
export const MEMORY_SOURCE_TYPES = Object.freeze(["manual_entry","user_statement","admin_input","conversation_extract","third_party_report","observation","official_document","user_correction","candidate_approval_confirmed"]);
export const MEMORY_ASSERTION_TYPES = Object.freeze(["verified_fact","user_statement","human_observation","third_party_report","inference","hypothesis"]);
export const MEMORY_REFERENCE_PRIORITIES = Object.freeze(["context-dependent"]);
export const LEGACY_MEMORY_CERTAINTIES = Object.freeze(["confirmed","historical","inferred","unverified"]);
export const LEGACY_MEMORY_VALIDITIES = Object.freeze(["current","historical","both"]);

export function getMemoryReviewAfterYears(priority){
  if(!Number.isInteger(priority)||priority<1||priority>10)throw new Error("重要度は1〜10で指定してください。");
  if(priority<=3)return 1;
  if(priority<=5)return 2;
  if(priority<=7)return 5;
  return null;
}
function validText(value,max,label,required=false){
  if(typeof value!=="string"||value.length>max||(required&&!value.trim()))throw new Error(label);
}
export function createMemoryRecord({
  uid,category,details,source="",sourceType="manual_entry",sourceId="",
  assertionType="user_statement",certainty="user_stated",validity="current",
  memoryType="fact",memoryPriority=5,referencePriority="context-dependent",
  temporary=false,tags=[]
}){
  if(!uid)throw new Error("ログイン状態を確認できません。");
  if(!MEMORY_CATEGORIES.includes(category))throw new Error("記憶の分類が不正です。");
  validText(details,4000,"内容は1〜4000文字で入力してください。",true);
  validText(source,500,"出典は500文字以内です。");
  validText(sourceId,128,"出典IDは128文字以内です。");
  if(!MEMORY_SOURCE_TYPES.includes(sourceType))throw new Error("出典の種類が不正です。");
  if(!MEMORY_ASSERTION_TYPES.includes(assertionType))throw new Error("主張の種類が不正です。");
  if(!MEMORY_CERTAINTIES.includes(certainty))throw new Error("確度の指定が不正です。");
  if(!MEMORY_VALIDITIES.includes(validity))throw new Error("有効期間の指定が不正です。");
  if(!MEMORY_TYPES.includes(memoryType))throw new Error("記憶の種類が不正です。");
  const reviewAfterYears=getMemoryReviewAfterYears(memoryPriority);
  if(!MEMORY_REFERENCE_PRIORITIES.includes(referencePriority))throw new Error("参照優先度は文脈依存である必要があります。");
  if(typeof temporary!=="boolean")throw new Error("一時記録の指定が不正です。");
  if(!Array.isArray(tags)||tags.length>16||tags.some(t=>typeof t!=="string"||!t.trim()||t.length>80))throw new Error("タグは80文字以内で16件まで指定できます。");
  return {
    ownerUid:uid,createdByUid:uid,scopeType:"personal",scopeId:uid,
    privacy:"private",classificationStatus:"classified",
    category,details:details.trim(),source:source.trim(),sourceType,sourceUid:uid,sourceId:sourceId.trim(),
    assertionType,certainty,validity,memoryType,memoryPriority,referencePriority,temporary,
    reviewAfterYears,tags:tags.map(t=>t.trim()),schemaVersion:MEMORY_SCHEMA_VERSION
  };
}

// V1 values are preserved as-is. In particular, certainty="historical" and
// validity="both" are never silently converted into the V2 taxonomy.
export function restoreMemoryRecord({uid,memory}){
  if(!uid||!memory||typeof memory!=="object")throw new Error("復元する記憶の所有者または内容が不正です。");
  const version=memory.schemaVersion??1;
  if(version===1){
    if(!MEMORY_CATEGORIES.includes(memory.category)||
       typeof memory.details!=="string"||!memory.details.trim()||memory.details.length>4000||
       typeof (memory.source??"")!=="string"||(memory.source??"").length>500||
       !LEGACY_MEMORY_CERTAINTIES.includes(memory.certainty)||
       !LEGACY_MEMORY_VALIDITIES.includes(memory.validity))throw new Error("旧形式の個人記憶を復元できません。");
    return {ownerUid:uid,category:memory.category,details:memory.details.trim(),source:memory.source??"",certainty:memory.certainty,validity:memory.validity,schemaVersion:1};
  }
  if(version===MEMORY_SCHEMA_VERSION)return createMemoryRecord({...memory,uid});
  throw new Error("対応していない個人記憶の形式です。");
}
export function isLegacyMemoryRecord(memory){return (memory?.schemaVersion??1)===1;}
