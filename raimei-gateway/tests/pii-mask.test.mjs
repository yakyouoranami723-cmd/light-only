import test from "node:test";
import assert from "node:assert/strict";
import {createPseudonymizer,maskConversationHistory,maskReferenceMetadata,maskAssistantText} from "../src/pii-mask.js";
const SECRET="test-only-hmac-secret-that-is-at-least-thirty-two-bytes";
const tokens=(s,label)=>[...s.matchAll(new RegExp("【"+label+"ID:(\\d{29})】","gu"))].map(m=>m[0]);
test("names receive distinct numeric IDs and restore only known values",async()=>{const p=await createPseudonymizer({secret:SECRET,scope:"u1:c1"});const src="田中先生に相談した。友達の佐藤さんにも話した。",masked=await p.maskText(src);assert.doesNotMatch(masked,/田中|佐藤/u);assert.equal(tokens(masked,"人物").length,2);assert.match(masked,/【人物ID:\d{29}】/u);assert.equal(p.restoreText(masked),src);});
test("repeat names reuse IDs, but distinct people and relationship contexts do not alias",async()=>{const p=await createPseudonymizer({secret:SECRET,scope:"u1:c1"});const a=await p.maskText("田中先生。佐藤さん。友達の佐藤さんと顧問の佐藤先生。"),b=await p.maskText("また田中先生。");assert.equal(tokens(a,"人物")[0],tokens(b,"人物")[0]);assert.notEqual(tokens(a,"人物")[1],tokens(a,"人物")[2]);assert.notEqual(tokens(a,"人物")[2],tokens(a,"人物")[3]);});
test("the same name is not linkable across conversations",async()=>{const a=await createPseudonymizer({secret:SECRET,scope:"u1:c1"}),b=await createPseudonymizer({secret:SECRET,scope:"u1:c2"});assert.notEqual(tokens(await a.maskText("田中先生"),"人物")[0],tokens(await b.maskText("田中先生"),"人物")[0]);});
test("email, phone, postal, secret, social and URL are masked",async()=>{const p=await createPseudonymizer({secret:SECRET,scope:"u1:c1"}),s="ryusei@example.jp 090-1234-5678 〒123-4567 パスワード: abc123 @account https://example.jp/path",m=await p.maskText(s);for(const raw of ["ryusei@example.jp","090-1234-5678","123-4567","abc123","@account","https://example.jp/path"])assert.ok(!m.includes(raw),raw);for(const label of ["メール","電話番号","郵便番号","秘密情報","SNSアカウント","URL"])assert.ok(tokens(m,label).length);assert.equal(p.restoreText(m),s);});
test("birthday, Japanese address, school, personal number and IP are masked",async()=>{const p=await createPseudonymizer({secret:SECRET,scope:"u1:c1"}),s="誕生日: 2007-04-12 東京都新宿区西新宿2丁目8-1 青葉高校 IP 192.168.1.10 マイナンバー: 123456789012",m=await p.maskText(s);for(const raw of ["2007-04-12","東京都新宿区西新宿2丁目8-1","青葉高校","192.168.1.10","123456789012"])assert.ok(!m.includes(raw),raw);assert.equal(p.restoreText(m),s);});
test("unknown, altered and pre-existing tokens do not restore",async()=>{const p=await createPseudonymizer({secret:SECRET,scope:"u1:c1"}),valid=tokens(await p.maskText("田中先生"),"人物")[0],altered=valid.replace(/\d/u,"9"),unknown="【人物ID:12345678901234567890123456789】";assert.equal(p.restoreText(altered),altered);assert.equal(p.restoreText(unknown),unknown);await assert.rejects(()=>p.maskText(unknown),/MASK_PLACEHOLDER_COLLISION/);});
test("weak key and malformed history fail closed",async()=>{await assert.rejects(()=>createPseudonymizer({secret:"short",scope:"u1"}),/MASK_SECRET_TOO_SHORT/);await assert.rejects(()=>maskConversationHistory([],{secret:SECRET,scope:"u1"}),/MASK_HISTORY_INVALID/);await assert.rejects(()=>maskConversationHistory([{role:"system",content:"x"}],{secret:SECRET,scope:"u1"}),/MASK_HISTORY_INVALID/);});
test("history shares one mapping and restores known tokens",async()=>{const r=await maskConversationHistory([{role:"user",content:"田中先生に話した。"},{role:"assistant",content:"田中先生の話を整理しよう。"},{role:"user",content:"また田中先生の件。"}],{secret:SECRET,scope:"u1:c1"}),ids=r.history.map(x=>tokens(x.content,"人物")[0]);assert.equal(ids[0],ids[1]);assert.equal(ids[1],ids[2]);assert.equal(r.restoreText(ids[0]+"先生に確認しよう"),"田中先生に確認しよう");});
test("common Japanese words and invalid card candidates are not over-masked",async()=>{const p=await createPseudonymizer({secret:SECRET,scope:"u1:c1"}),ordinary="皆さんにたくさん話した。友達の話を聞いた。";assert.equal(await p.maskText(ordinary),ordinary);assert.equal(await p.maskText("番号 4111 1111 1111 1112"),"番号 4111 1111 1111 1112");assert.ok(tokens(await p.maskText("カード番号 4111 1111 1111 1111"),"カード番号").length);});

test("long Japanese names, labeled names and Japanese-era dates are masked",async()=>{
 const p=await createPseudonymizer({secret:SECRET,scope:"u1:extended"});
 const source="佐々木小次郎さんに相談した。氏名：佐々木 美咲。生年月日：平成8年4月12日。";
 const masked=await p.maskText(source);
 assert.doesNotMatch(masked,/佐々木|小次郎|美咲|平成8年4月12日/u);
 assert.equal(tokens(masked,"人物").length,2);
 assert.equal(tokens(masked,"生年月日").length,1);
 assert.equal(p.restoreText(masked),source);
});
test("bank account, passport, driver-license, fullwidth phone and postal values are masked",async()=>{
 const p=await createPseudonymizer({secret:SECRET,scope:"u1:extended"});
 const source="口座番号: 1234567。旅券番号: TR1234567。運転免許証番号: 123456789012。電話: ０９０－１２３４－５６７８。〒１２３－４５６７。";
 const masked=await p.maskText(source);
 for(const raw of ["1234567","TR1234567","123456789012","０９０－１２３４－５６７８","１２３－４５６７"])assert.ok(!masked.includes(raw),"PII remained: "+raw);
 assert.equal(tokens(masked,"口座番号").length,1);
 assert.equal(tokens(masked,"旅券番号").length,1);
 assert.equal(tokens(masked,"免許証番号").length,1);
 assert.equal(tokens(masked,"電話番号").length,1);
 assert.equal(tokens(masked,"郵便番号").length,1);
 assert.equal(p.restoreText(masked),source);
});
test("IPv6 addresses are pseudonymized",async()=>{
 const p=await createPseudonymizer({secret:SECRET,scope:"u1:ipv6"});
 const source="接続元アドレスは2001:db8::1です。";
 const masked=await p.maskText(source);
 assert.doesNotMatch(masked,/2001:db8::1/u);
 assert.equal(tokens(masked,"IPアドレス").length,1);
 assert.equal(p.restoreText(masked),source);
});
test("role words are not treated as a person's name",async()=>{
 const p=await createPseudonymizer({secret:SECRET,scope:"u1:roles"});
 const source="担任の先生に相談した。顧問の先生にも確認した。";
 const masked=await p.maskText(source);
 assert.equal(tokens(masked,"人物").length,0);
 assert.equal(masked,source);
});

test("masker accepts a full 20,000-character message and rejects overflow",async()=>{
 const p=await createPseudonymizer({secret:SECRET,scope:"u1:limit"});
 const result=await maskConversationHistory([{role:"user",content:"あ".repeat(20000)}],{secret:SECRET,scope:"u1:limit"});
 assert.equal(result.history[0].content.length,20000);
 await assert.rejects(()=>maskConversationHistory([{role:"user",content:"あ".repeat(20001)}],{secret:SECRET,scope:"u1:limit"}),/MASK_HISTORY_INVALID/);
});

test("honorifics remain in place while one person's numeric ID stays stable",async()=>{
 const p=await createPseudonymizer({secret:SECRET,scope:"u1:honorifics"});
 const source="田中さんと田中先生に相談した。";
 const masked=await p.maskText(source);
 const ids=tokens(masked,"人物");
 assert.equal(ids.length,2);
 assert.equal(ids[0],ids[1]);
 assert.match(masked,/【人物ID:\d{29}】さんと【人物ID:\d{29}】先生/u);
 assert.equal(p.restoreText(masked),source);
});
test("conversation pseudonymization enforces a 20,000-character aggregate budget",async()=>{
 const options={secret:SECRET,scope:"u1:total-limit"};
 await assert.rejects(()=>maskConversationHistory([
  {role:"user",content:"あ".repeat(12000)},
  {role:"assistant",content:"い".repeat(9000)}
 ],options),/MASK_HISTORY_INVALID/);
 const exact=await maskConversationHistory([
  {role:"user",content:"あ".repeat(12000)},
  {role:"assistant",content:"い".repeat(8000)}
 ],options);
 assert.equal(exact.history.reduce((n,item)=>n+item.content.length,0),20000);
});


test("retrieved source-only identifiers stay pseudonymized while user-authored identifiers can be restored",async()=>{
 const protectedHistory=await maskConversationHistory([
  {role:"user",content:"自分の質問には田中先生の担当についても書いた。"},
  {role:"assistant",content:"以前の資料では佐藤先生が担当したと記録されている。"}
 ],{secret:SECRET,scope:"u1:source-only"});
 const maskedEvidence=await protectedHistory.maskText("保存資料には田中先生と佐藤先生が登場する。メールは source@example.jp。");
 assert.doesNotMatch(maskedEvidence,/田中先生|佐藤先生|source@example.jp/u);
 const restored=protectedHistory.restoreText(maskedEvidence);
 assert.match(restored,/田中先生/u);
 assert.doesNotMatch(restored,/佐藤先生|source@example.jp/u);
 assert.match(restored,/【人物ID:\d{29}】/u);
 assert.match(restored,/【メールID:\d{29}】/u);
});

test("assistant-only PII is not added to the restoration allowlist",async()=>{
 const protectedHistory=await maskConversationHistory([
  {role:"user",content:"機材の担当を確認したい。"},
  {role:"assistant",content:"田中先生が担当した記録がある。"}
 ],{secret:SECRET,scope:"u1:assistant-only"});
 assert.doesNotMatch(protectedHistory.history[1].content,/田中先生/u);
 assert.doesNotMatch(protectedHistory.restoreText(protectedHistory.history[1].content),/田中先生/u);
});

test("reference metadata shares pseudonyms and keeps already-masked tokens intact",async()=>{
 const protectedHistory=await maskConversationHistory([
  {role:"user",content:"田中先生の説明資料を探して。"}
 ],{secret:SECRET,scope:"u1:references"});
 const references=await maskReferenceMetadata([{
  id:"knowledge-123",
  scope:"club",
  title:"田中先生のPA基礎",
  source:"佐藤さんの資料 090-1234-5678",
  certainty:"confirmed",
  validity:"current"
 }],{maskText:protectedHistory.maskText});
 assert.doesNotMatch(JSON.stringify(references),/田中先生|佐藤さん|090-1234-5678/u);
 assert.match(references[0].title,/【人物ID:\d{29}】/u);
 assert.match(references[0].source,/【人物ID:\d{29}】/u);
 assert.match(references[0].source,/【電話番号ID:\d{29}】/u);
 const repeat=await maskReferenceMetadata(references,{maskText:protectedHistory.maskText});
 assert.deepEqual(repeat,references);
});

test("cached reference metadata can be masked without exposing original values",async()=>{
 const references=await maskReferenceMetadata([{
  id:"legacy-record",
  scope:"club",
  title:"田中先生の資料",
  source:"連絡先 090-1234-5678",
  certainty:"",
  validity:""
 }],{secret:SECRET,scope:"u1:cached"});
 assert.doesNotMatch(JSON.stringify(references),/田中先生|090-1234-5678/u);
 assert.match(references[0].title,/【人物ID:\d{29}】/u);
 assert.match(references[0].source,/【電話番号ID:\d{29}】/u);
});


test("assistant output is masked again and only user-authored tokens can be restored",async()=>{
 const context=await maskConversationHistory([
  {role:"user",content:"PAの基礎を教えて。"}
 ],{secret:SECRET,scope:"u1:model-output"});
 const output=await maskAssistantText("田中先生へ連絡する番号は090-1234-5678です。",context.maskText);
 assert.doesNotMatch(output,/田中先生|090-1234-5678/u);
 assert.match(output,/【人物ID:\d{29}】/u);
 assert.match(output,/【電話番号ID:\d{29}】/u);
 assert.doesNotMatch(context.restoreText(output),/田中先生|090-1234-5678/u);

 const userNamed=await maskConversationHistory([
  {role:"user",content:"田中先生についての記録を確認して。"}
 ],{secret:SECRET,scope:"u1:model-output-user-source"});
 const mixedOutput=await maskAssistantText(
  "田中先生の連絡先は090-1234-5678です。",
  userNamed.maskText
 );
 const restored=userNamed.restoreText(mixedOutput);
 assert.match(restored,/田中先生/u);
 assert.doesNotMatch(restored,/090-1234-5678/u);
 assert.match(restored,/【電話番号ID:\d{29}】/u);
});
