const LABELS=Object.freeze({PERSON:"人物",SCHOOL:"学校",EMAIL:"メール",PHONE:"電話番号",POSTAL:"郵便番号",ADDRESS:"住所",SECRET:"秘密情報",URL:"URL",SOCIAL:"SNSアカウント",BIRTHDAY:"生年月日",ID_NUMBER:"個人番号",DRIVER_LICENSE:"免許証番号",PASSPORT:"旅券番号",BANK_ACCOUNT:"口座番号",CARD:"カード番号",IP:"IPアドレス"});
const INPUT_TOKEN=/【(?:人物|学校|メール|電話番号|郵便番号|住所|秘密情報|URL|SNSアカウント|生年月日|個人番号|免許証番号|旅券番号|口座番号|カード番号|IPアドレス)ID:\d{29}】/u;
const OUTPUT_TOKEN=/【(人物|学校|メール|電話番号|郵便番号|住所|秘密情報|URL|SNSアカウント|生年月日|個人番号|免許証番号|旅券番号|口座番号|カード番号|IPアドレス)ID:(\d{29})】/gu;
const GENERIC=new Set(["皆","みな","みんな","たく","お客","店員","学生","生徒","職員","先生方","皆様","友達","友人","先輩","後輩","同級生","部員","顧問","担任","先生","担当者","申請者","保護者","話","こと","事","人","自分","本人"]);
const RELATION=/(友達|友人|同級生|先輩|後輩|顧問|担任|先生|部員|保護者|家族|母|父|兄|姉|弟|妹)の\s*$/u;
const ROLE_NAME=/(友達|友人|同級生|先輩|後輩|顧問|担任|先生|部員|保護者|家族|母|父|兄|姉|弟|妹)の\s*([一-龯々]{1,8}(?:先生|さん|くん|君|ちゃん|先輩|氏)?)(?=[、。！？\s　]|が|は|を|に|と|へ|も)/gu;
function normalize(value,kind){const v=String(value).normalize("NFKC").trim();return kind==="EMAIL"?v.toLowerCase():v;}
function numeric96(bytes){let n=0n;for(const b of bytes)n=(n<<8n)|BigInt(b);return n.toString(10).padStart(29,"0");}
function luhn(value){const d=value.normalize("NFKC").replace(/\D/gu,"");if(d.length<13||d.length>19)return false;let sum=0,twice=false;for(let i=d.length-1;i>=0;i--){let n=Number(d[i]);if(twice){n*=2;if(n>9)n-=9;}sum+=n;twice=!twice;}return sum%10===0;}
function findCandidates(text){
 const found=[];
 const add=(kind,re,priority,filter=null)=>{for(const m of text.matchAll(re)){const raw=m[0];if(filter&&!filter(raw))continue;found.push({kind,start:m.index,end:m.index+raw.length,raw,key:normalize(raw,kind),priority});}};
 add("SECRET",/(?:パスワード|暗証番号|認証コード|ワンタイムコード|api[_ -]?key|access[_ -]?token|secret|password|passcode)\s*(?:は|:|：|=|が)?\s*[^\s、。;；,，]+/giu,1);
 add("EMAIL",/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/giu,2);
 add("SOCIAL",/(?<![\p{L}\p{N}._%+-])@[A-Z0-9_]{2,30}\b/giu,3);
 add("URL",/(?:https?:\/\/|www\.)[^\s、。！？<>"'）)]+/giu,4);
 add("ID_NUMBER",/(?:マイナンバー|個人番号)\s*(?:は|:|：|=)?\s*[0-9０-９]{12}/gu,5);
 add("DRIVER_LICENSE",/運転免許証番号\s*(?:は|:|：|=)?\s*[0-9０-９]{12}/gu,5);
 add("PASSPORT",/(?:旅券番号|パスポート番号)\s*(?:は|:|：|=)?\s*[A-ZＡ-Ｚ]{2}[0-9０-９]{7}/giu,5);
 add("BANK_ACCOUNT",/(?:銀行口座番号|口座番号)\s*(?:は|:|：|=)?\s*[0-9０-９]{7,8}/gu,5);
 add("BIRTHDAY",/(?:生年月日|誕生日|birthday|date of birth)\s*(?:は|:|：|=)?\s*(?:(?:明治|大正|昭和|平成|令和)\s*[0-9０-９]{1,2}年[0-9０-９]{1,2}月[0-9０-９]{1,2}日?|(?:19|20)[0-9０-９]{2}[年/.-][0-9０-９]{1,2}[月/.-][0-9０-９]{1,2}日?)/giu,6);
 add("POSTAL",/(?<![0-9０-９ー－-])〒?[0-9０-９]{3}(?:[-ー－][0-9０-９]{4}|[0-9０-９]{4})(?![0-9０-９ー－-])/gu,7);
 add("PHONE",/(?<![0-9０-９])(?:[+＋]81[ -]?0?|[0０])(?:[ -ー－]?[0-9０-９]){9,10}(?![0-9０-９])/gu,8);
 add("CARD",/(?<![0-9０-９])(?:[0-9０-９][ -ー－]?){13,19}(?![0-9０-９])/gu,9,luhn);
 add("IP",/(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/gu,10,v=>v.split(".").every(x=>Number(x)<=255));
 add("IP",/(?<![0-9A-F:])(?:[0-9A-F]{1,4}:){2,7}[0-9A-F:]{1,4}(?![0-9A-F:])/giu,10);
 add("ADDRESS",/(?:北海道|東京都|京都府|大阪府|[一-龯々]{2,3}県)[^\s、。]{0,24}?(?:市|区|町|村)[^\s、。]{0,18}?(?:[0-9０-９]{1,4}(?:丁目|番地?|号)?(?:[-ー－][0-9０-９]{1,4})*)/gu,11);
 add("SCHOOL",/[一-龯々ぁ-ゖァ-ヺーA-Za-z0-9]{2,20}(?:高等学校|高校|中学校|大学|専門学校|小学校)/gu,12,v=>!new Set(["うちの高校","近くの高校","その高校","ある高校","地元の高校"]).has(v));
 const NAME_FIELD=/(?:氏名|名前|担当者名|申請者名|保護者名|顧問名|担任名)\s*[:：=]\s*([^\s、。;；\r\n]{2,16}(?:[ 　][^\s、。;；\r\n]{1,8})?)/gu;
 for(const m of text.matchAll(NAME_FIELD)){const raw=m[1].trim();const start=m.index+m[0].indexOf(m[1]);if(raw.length>=2)found.push({kind:"PERSON",start,end:start+raw.length,raw,key:normalize(raw,"PERSON"),priority:12});}
 for(const m of text.matchAll(ROLE_NAME)){const name=m[2],base=name.replace(/(先生|さん|くん|君|ちゃん|先輩|氏)$/u,"");if(!base||GENERIC.has(base))continue;const start=m.index+m[0].lastIndexOf(name);found.push({kind:"PERSON",start,end:start+base.length,raw:base,key:m[1]+"\u0000"+normalize(base,"PERSON"),priority:13});}
 const honorific=/(?:[一-龯々〆ヵヶ]{1,8}|[一-龯々〆ヵヶ]{1,5}[ 　][一-龯々〆ヵヶ]{1,5}|[ァ-ヺー]{2,8}|[A-Za-z][A-Za-z'-]{1,24})(?:先生|さん|くん|君|ちゃん|先輩|氏)/gu;
 for(const m of text.matchAll(honorific)){const raw=m[0],base=raw.replace(/(先生|さん|くん|君|ちゃん|先輩|氏)$/u,"");if(!base||GENERIC.has(base))continue;const prev=text.slice(Math.max(0,m.index-24),m.index),rel=prev.match(RELATION)?.[1]||"";found.push({kind:"PERSON",start:m.index,end:m.index+base.length,raw:base,key:rel+"\u0000"+normalize(base,"PERSON"),priority:rel?14:15});}
 found.sort((a,b)=>a.start-b.start||a.priority-b.priority||(b.end-b.start)-(a.end-a.start));const result=[];let end=-1;for(const x of found){if(x.start<end)continue;result.push(x);end=x.end;}return result;
}
export async function createPseudonymizer({secret,scope,cryptoProvider=globalThis.crypto}){
 if(typeof secret!=="string"||new TextEncoder().encode(secret).byteLength<32)throw new Error("MASK_SECRET_TOO_SHORT");
 if(typeof scope!=="string"||!scope||scope.length>512)throw new Error("MASK_SCOPE_INVALID");
 if(!cryptoProvider?.subtle||typeof cryptoProvider.subtle.importKey!=="function"||typeof cryptoProvider.subtle.sign!=="function")throw new Error("MASK_CRYPTO_UNAVAILABLE");
 const key=await cryptoProvider.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const tokenOriginals=new Map(),canonicalTokens=new Map(),stats=Object.create(null);
 async function makeToken(kind,raw,canonical){const k=kind+"\u0000"+String(canonical??normalize(raw,kind));if(canonicalTokens.has(k))return canonicalTokens.get(k);const data=new TextEncoder().encode(scope+"\u0000"+k),sig=new Uint8Array(await cryptoProvider.subtle.sign("HMAC",key,data)),token="【"+LABELS[kind]+"ID:"+numeric96(sig.slice(0,12))+"】";const prior=tokenOriginals.get(token);if(prior!==undefined&&prior!==raw)throw new Error("MASK_TOKEN_COLLISION");tokenOriginals.set(token,raw);canonicalTokens.set(k,token);return token;}
 async function maskText(input){if(typeof input!=="string")throw new Error("MASK_INPUT_INVALID");if(INPUT_TOKEN.test(input))throw new Error("MASK_PLACEHOLDER_COLLISION");const list=findCandidates(input);if(!list.length)return input;let output="",cursor=0;for(const item of list){output+=input.slice(cursor,item.start)+await makeToken(item.kind,item.raw,item.key);stats[item.kind]=(stats[item.kind]||0)+1;cursor=item.end;}return output+input.slice(cursor);}
 function restoreText(input,{allowedTokens=null}={}){if(typeof input!=="string")throw new Error("RESTORE_INPUT_INVALID");return input.replace(OUTPUT_TOKEN,token=>tokenOriginals.has(token)&&(!allowedTokens||allowedTokens.has(token))?tokenOriginals.get(token):token);}
 return {maskText,restoreText,getStats:()=>({...stats}),getTokens:()=>[...tokenOriginals.keys()]};
}
const REFERENCE_TOKEN_PATTERN = /(【(?:人物|学校|メール|電話番号|郵便番号|住所|秘密情報|URL|SNSアカウント|生年月日|個人番号|免許証番号|旅券番号|口座番号|カード番号|IPアドレス)ID:\d{29}】)/u;
const REFERENCE_TOKEN_EXACT = /^【(?:人物|学校|メール|電話番号|郵便番号|住所|秘密情報|URL|SNSアカウント|生年月日|個人番号|免許証番号|旅券番号|口座番号|カード番号|IPアドレス)ID:\d{29}】$/u;

async function maskTextPreservingTokens(value, maskText) {
  if (typeof value !== "string") throw new Error("MASK_INPUT_INVALID");
  const parts = value.split(REFERENCE_TOKEN_PATTERN);
  let result = "";
  for (const part of parts) {
    result += REFERENCE_TOKEN_EXACT.test(part) ? part : await maskText(part);
  }
  return result;
}

export async function maskAssistantText(text, maskText) {
  if (typeof maskText !== "function") throw new Error("MASK_FUNCTION_REQUIRED");
  return maskTextPreservingTokens(text, maskText);
}

export async function maskReferenceMetadata(references, options = {}) {
  if (!Array.isArray(references) || references.length > 8) {
    throw new Error("MASK_REFERENCES_INVALID");
  }
  let maskText = options.maskText;
  if (typeof maskText !== "function") {
    const pseudonymizer = await createPseudonymizer({
      secret: options.secret,
      scope: options.scope
    });
    maskText = pseudonymizer.maskText;
  }

  const textLimits = Object.freeze({ id: 128, title: 120, source: 500, bandId: 128 });
  const scopes = new Set(["club", "band", "personal"]);
  const certainties = new Set(["confirmed", "user_stated", "observed", "reported", "historical", "inferred", "hypothesis", "unverified"]);
  const validities = new Set(["current", "historical", "both", "past"]);

  return Promise.all(references.map(async (reference) => {
    if (!reference || typeof reference !== "object" || Array.isArray(reference)) {
      throw new Error("MASK_REFERENCE_INVALID");
    }
    const result = {};
    for (const [key, maxLength] of Object.entries(textLimits)) {
      const value = reference[key];
      if (typeof value !== "string") continue;
      if (value.length > maxLength) throw new Error("MASK_REFERENCE_FIELD_TOO_LONG:" + key);
      result[key] = await maskTextPreservingTokens(value, maskText);
    }
    if (typeof reference.scope === "string") {
      if (!scopes.has(reference.scope)) throw new Error("MASK_REFERENCE_SCOPE_INVALID");
      result.scope = reference.scope;
    }
    if (typeof reference.certainty === "string" && reference.certainty) {
      if (!certainties.has(reference.certainty)) throw new Error("MASK_REFERENCE_CERTAINTY_INVALID");
      result.certainty = reference.certainty;
    }
    if (typeof reference.validity === "string" && reference.validity) {
      if (!validities.has(reference.validity)) throw new Error("MASK_REFERENCE_VALIDITY_INVALID");
      result.validity = reference.validity;
    }
    if (!result.id || !result.title || !result.scope) {
      throw new Error("MASK_REFERENCE_REQUIRED_FIELD_MISSING");
    }
    return result;
  }));
}

export async function maskConversationHistory(history, options) {
  if (!Array.isArray(history) || !history.length || history.length > 20) {
    throw new Error("MASK_HISTORY_INVALID");
  }
  const pseudonymizer = await createPseudonymizer(options);
  const masked = [];
  const restorableTokens = new Set();
  let remaining = 20000;

  for (const item of history) {
    if (!item || !["user", "assistant"].includes(item.role) ||
        typeof item.content !== "string" || !item.content.trim() ||
        item.content.length > remaining) {
      throw new Error("MASK_HISTORY_INVALID");
    }

    // Only identifiers in user-authored messages are eligible for restoration.
    // Assistant/source-only identifiers stay pseudonymized across later turns.
    const content = item.role === "user"
      ? await pseudonymizer.maskText(item.content)
      : await maskTextPreservingTokens(item.content, pseudonymizer.maskText);
    if (item.role === "user") {
      for (const match of content.matchAll(OUTPUT_TOKEN)) restorableTokens.add(match[0]);
    }
    masked.push({ role: item.role, content });
    remaining -= item.content.length;
  }

  return {
    history: masked,
    maskText: pseudonymizer.maskText,
    restoreText: (input) => pseudonymizer.restoreText(input, { allowedTokens: restorableTokens }),
    stats: pseudonymizer.getStats()
  };
}
