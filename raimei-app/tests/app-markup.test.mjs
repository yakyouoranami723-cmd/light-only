import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const html = await readFile(path.join(here, "..", "index.html"), "utf8");
const app = await readFile(path.join(here, "..", "src", "app.js"), "utf8");
const memories = await readFile(path.join(here, "..", "src", "memories.js"), "utf8");
const personalBackup = await readFile(path.join(here, "..", "src", "personal-backup.js"), "utf8");
const backupSnapshotIntegrity = await readFile(path.join(here, "..", "src", "backup-snapshot-integrity.js"), "utf8");
const admin = await readFile(path.join(here, "..", "..", "admin.html"), "utf8");

test("RAIMEI HTML contains no duplicate IDs", () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, new Set(ids).size, "Duplicate id attributes found in index.html");
});

test("every static app.js element lookup exists in index.html", () => {
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  const lookedUp = new Set([...app.matchAll(/\$\("([a-zA-Z0-9_-]+)"\)/g)].map((match) => match[1]));
  const missing = [...lookedUp].filter((id) => !htmlIds.has(id)).sort();
  assert.deepEqual(missing, [], "Missing HTML IDs referenced by app.js: " + missing.join(", "));
});

test("workspace tabs reference existing workspace views", () => {
  const views = new Set(
    [...html.matchAll(/<[^>]*class="[^"]*\bworkspace-view\b[^"]*"[^>]*>/g)]
      .map((match) => match[0].match(/\bid="([^"]+)"/)?.[1])
      .filter(Boolean)
  );
  const tabs = [...html.matchAll(/class="workspace-tab"[^>]*data-view="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(tabs.length > 0, "No workspace tabs found");
  for (const view of tabs) assert.ok(views.has(view), "Missing workspace view: " + view);
});

test("PWA manifest declares a standalone Japanese app shell", async () => {
  const manifest = JSON.parse(await readFile(path.join(here, "..", "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.lang, "ja");
  assert.ok(manifest.icons.some((icon) => icon.src === "./icon.svg"));
});

test("PWA shell cache is explicit and does not cache Firebase data APIs", async () => {
  const worker = await readFile(path.join(here, "..", "sw.js"), "utf8");
  assert.ok(worker.includes('"www.gstatic.com"'));
  assert.ok(worker.includes('"cdnjs.cloudflare.com"'));
  assert.ok(worker.includes('if (request.method !== "GET") return;'));
  assert.ok(worker.includes('if (url.origin !== self.location.origin)'));
  assert.ok(worker.includes("Firebase REST APIs and all user-data endpoints remain network-only."));
  assert.ok(!worker.includes('"firestore.googleapis.com"'));
  assert.ok(!worker.includes('"identitytoolkit.googleapis.com"'));
});

test("HTML links the app manifest, iOS Home Screen metadata and service worker", () => {
  assert.match(html, /rel="manifest" href="\.\/manifest\.webmanifest"/);
  assert.match(html, /apple-mobile-web-app-capable/);
  assert.match(html, /navigator\.serviceWorker\.register\("\.\/sw\.js"\)/);
  assert.match(html, /connection-state/);
});

test("PWA shell precaches both public bootstrap configs and rotates the cache version", async () => {
  const worker = await readFile(path.join(here, "..", "sw.js"), "utf8");
  assert.match(worker, /const CACHE_NAME = "raimei-shell-v44";/);
  assert.ok(worker.includes('"./firebase-config.js"'), "Firebase bootstrap config must be available offline");
  assert.ok(worker.includes('"./gateway-config.js"'), "Gateway bootstrap config must be available offline");
});


test("the public assistant names are Ruri and Rui while program IDs remain Light and Oto", async () => {
  const presentation = await import("../src/assistant-presentation.js");
  assert.deepEqual(presentation.ASSISTANT_PERSONA_IDS, ["light", "oto"]);
  assert.equal(presentation.resolveAssistantPresentation("light").displayName, "ルリ");
  assert.equal(presentation.resolveAssistantPresentation("oto").displayName, "ルイ");
  assert.match(html, /<h3>ルリ \/ ルイ<\/h3>/);
  assert.match(html, /通常モード：ルリ \/ ルイを自動判断/);
  assert.match(app, /ルイ強制使用中（Nightfall）/);
  assert.match(app, /\? "ルイ" : "ルリ"/);
});

test("assistant messages preserve stable persona IDs and render an avatar-ready fallback slot", () => {
  assert.ok(app.includes("appState.assistantPresentations[message.persona]"));
  assert.ok(app.includes("resolveAssistantPresentation(message.persona, appState.assistantPresentations[message.persona] || null)"));
  assert.match(app, /loadAvatarPresentations/);
  assert.match(app, /raimei_avatar_files/);
  assert.match(app, /hasActiveClubMembership && firebaseConfigured/);

  assert.match(app, /assistant-avatar-slot/);
  assert.ok(app.includes("avatarSlot.dataset.persona = presentation.personaId"));
  assert.ok(app.includes("message.references"));
  assert.match(app, /item\.scope === "club"/);
  assert.match(app, /参照した資料/);
});
test("assistant avatar presentation contract has stable personas and no mandatory avatar asset dependency", async () => {
  const presentation = await readFile(path.join(here, "..", "src", "assistant-presentation.js"), "utf8");
  assert.match(presentation, /ASSISTANT_PERSONA_IDS/);
  assert.match(presentation, /avatarAssetId/);
  assert.match(presentation, /not-configured/);
  assert.match(presentation, /personaId/);
});



test("PWA shell cache includes every first-party app source module", async () => {
  const sourceDirectory = path.join(here, "..", "src");
  const sourceFiles = (await readdir(sourceDirectory)).filter((file) => file.endsWith(".js"));
  const worker = await readFile(path.join(here, "..", "sw.js"), "utf8");
  for (const file of sourceFiles) {
    assert.ok(worker.includes("./src/" + file), "PWA shell cache is missing src/" + file);
  }
});

test("the PWA keeps the local original-PDF viewer without shipping extra local AI models", () => {
  assert.match(html, /personal-pdf-form/);
  assert.match(html, /PDF原本そのものをこの端末/);
  assert.doesNotMatch(html, /local-ai-lab|local-vision-lab|local-ai-probe|local-vision-probe/);
  assert.doesNotMatch(app, /local-ai-runtime|local-vision-runtime|loadLocalAiModel|loadLocalVisionModel|analyzePdfPageLocally/);
});

test("existing Firebase authentication keeps email sign-in and an isolated legacy Auth bridge", () => {
  assert.match(html, /<form id="login-panel"/);
  assert.match(html, /legacy-login-panel/);
  assert.match(app, /signInLegacyAccount/);
  assert.match(app, /signInAccount/);
  assert.doesNotMatch(app, /doc\(db,\s*"light_users"/);
  assert.doesNotMatch(app, /doc\(db,\s*"light_memories"/);
});


test("active members load personal memories when opening the records tab", () => {
  const renderStart = app.indexOf("async function renderSignedInUser");
  const renderEnd = app.indexOf("if (!firebaseConfigured)", renderStart);
  const render = app.slice(renderStart, renderEnd);
  assert.ok(renderStart >= 0 && renderEnd > renderStart);
  assert.ok(!render.includes("await refreshMemoryList()"));
  const tabStart = app.indexOf('document.querySelectorAll(".workspace-tab").forEach((tab) => {\n  tab.addEventListener("click"');
  const tabEnd = app.indexOf('document.querySelectorAll("form").forEach', tabStart);
  const tabHandler = app.slice(tabStart, tabEnd);
  assert.ok(tabStart >= 0 && tabEnd > tabStart);
  assert.ok(tabHandler.includes('tab.dataset.view === "records-view"'));
  assert.ok(tabHandler.includes("refreshMemoryList()"));
});
test("admin configuration warning describes the existing public Firebase client config without a stale Rules prerequisite", () => {
  assert.match(admin, /既存Firebaseプロジェクトの公開Webアプリ設定を raimei-app\/firebase-config\.js で確認してください/);
  assert.match(admin, /秘密鍵やサービスアカウント情報は入力しないでください/);
  assert.doesNotMatch(admin, /既存Rulesの互換確認が終わってから/);
});

test("Firebase setup guidance points to the maintained existing project", () => {
  assert.match(app, /Firebase未設定。既存FirebaseプロジェクトのWebアプリ設定を確認してください。/);
  assert.doesNotMatch(app, /新規ProjectのWebアプリ設定が必要/);
});


test("AI chat creation and composer are gated by active club membership", () => {
  assert.match(html, /id="chat-access-notice"/);
  assert.match(html, /id="new-conversation"[^>]*disabled/);
  assert.match(app, /hasActiveClubMembership: false/);
  assert.match(app, /canUseAiChat\(\{ membershipStatus: membership\?\.status \|\| null \}\)/);
  assert.match(app, /if \(!appState\.hasActiveClubMembership\)/);
  assert.match(app, /\$\("new-conversation"\)\.disabled = !hasClubAccess/);
  assert.match(app, /\$\("message-input"\)\.disabled = !canSend/);
  assert.match(app, /\$\("retry-ai"\)\.disabled = !hasClubAccess/);
});

test("Oto mode persists with its conversation and cannot change during a pending reply", () => {
  assert.match(app, /updateConversationMode/);
  assert.match(app, /appState\.operationalOverride = appState\.activeConversationMode === "oto" \? "oto" : null/);
  const submitStart = app.indexOf('$("message-form").addEventListener("submit"');
  const pendingGuard = app.indexOf("if (appState.pendingReplyMessageId)", submitStart);
  const commandStart = app.indexOf("const command = parseModeCommand(input.value)", submitStart);
  assert.ok(submitStart >= 0 && pendingGuard > submitStart && commandStart > pendingGuard);
  assert.match(app.slice(commandStart, commandStart + 1500), /await updateConversationMode\(appState\.activeConversationId, nextMode\)/);
  assert.match(app.slice(commandStart, commandStart + 1500), /応答モードを保存できませんでした/);
});

test("pre-approval account can retain personal conversation history as read-only", () => {
  assert.match(app, /await refreshConversationList\(\)/);
  assert.match(app, /if \(appState\.hasActiveClubMembership &&\s*conversation\.status === "active"/);
  assert.match(html, /既存の会話履歴は閲覧できます/);
  assert.match(html, /先生の承認後はアプリを再読み込みするとAI会話を利用できます/);
});


test("band join approval controls stay unavailable until the initial master policy is resolved", () => {
  assert.match(app, /const bandJoinPolicyReady = band\.masterElectionStatus === "elected"/);
  assert.match(app, /bandJoinPolicyReady \? \["approved", "rejected"\] : \["rejected"\]/);
  assert.match(app, /バンマスの決定方法が未確定のため、加入申請は現在受け付けていません。/);
});

test("club history is displayed as a read-only timeline for active club members", () => {
  assert.match(html, /id="refresh-club-history"/);
  assert.match(html, /id="club-history-list"/);
  assert.match(app, /async function refreshClubHistory/);
  assert.match(app, /await listClubHistory\(\)/);
  assert.doesNotMatch(html, /部活全体の部史年表/);
});

test("home dashboard describes implemented features and current policy without stale migration labels", () => {
  assert.match(html, /会話画面・履歴を実装済み／AI Gateway未接続/);
  assert.match(html, /登録・状態更新・修正提案と審査を実装済み/);
  assert.match(html, /復旧・調査の独立状態と変更履歴を実装済み/);
  assert.match(html, /初代バンマスの決定方法は未確定/);
  assert.match(html, /部史・タイムライン/);
  assert.match(html, /Google Sheetsとの自動同期は未実装/);
  assert.doesNotMatch(html, /AIチャット移植予定|記憶基盤の設計中|<small>未移植|結成メンバーの投票|順次移植します/);
});

test("student and manager history views both expose record validity", () => {
  assert.match(app, /describeClubHistoryRecord\(record\)/);
  assert.match(app, /有効期間: "\s*\+ labels\.validity/);
  assert.match(admin, /describeClubHistoryRecord\(record\)/);
  assert.ok(admin.includes('" / 有効期間: "+labels.validity'), "manager history view is missing the validity label");
});




test("personal backup restoration rebuilds suppression event-pointer groups before bounded atomic commits", () => {
  assert.match(personalBackup, /const groups = \[\]/);
  assert.match(personalBackup, /groups\.push\(\{\s*writes,\s*requiresPairCheck:/);
  assert.match(personalBackup, /if \(stateWrites\.size\)/);
  assert.match(personalBackup, /partitionSuppressionWriteGroups\(groups\)/);
  assert.match(personalBackup, /for \(const group of partition\)/);
  assert.match(personalBackup, /batch\.commit\(\)/);
  assert.match(personalBackup, /item\.suppression\.status === "active"/);
});

test("personal memory suppression is owner-scoped, visibly distinct from deletion, and honest about dormant retrieval", () => {
  assert.match(app, /listOwnMemorySuppressions/);
  assert.match(app, /今後の記憶検索から除外/);
  assert.match(app, /参照抑制を解除/);
  assert.match(app, /過去の参照抑制記録/);
  assert.doesNotMatch(app, /deleteOwnMemory/);
  assert.doesNotMatch(app, /この記憶を物理削除/);
  assert.match(app, /現在のAIは個人記憶を検索していないため/);
  assert.match(html, /将来の検索機能向け/);
});

test("backup restore summarizes suppression outcomes through one shared helper in both file and vault paths", () => {
  assert.equal((app.match(/setStatus\(backupRestoreSummary\(result\)\)/g) || []).length, 2);
  assert.match(app, /function backupRestoreSummary\(result\)/);
  assert.match(app, /result\.memorySuppressions\.added/);
  assert.match(app, /result\.memorySuppressions\.skipped/);
  assert.match(app, /参照抑制 .*件/);
  assert.match(app, /memorySuppressions\?\.length/);
});

test("backup restore plans memories, suppressions and archives before the first write", () => {
  const orchestratorStart = personalBackup.indexOf("export async function restorePersonalBackupSnapshot");
  const orchestratorEnd = personalBackup.indexOf("export async function listRestoredConversationArchives", orchestratorStart);
  assert.ok(orchestratorStart >= 0 && orchestratorEnd > orchestratorStart);
  const orchestrator = personalBackup.slice(orchestratorStart, orchestratorEnd);
  const orphanCheck = orchestrator.indexOf("await preflightOrphanSuppressionTargets");
  const memoryPlan = orchestrator.indexOf("await planMemoryRestore");
  const suppressionPlan = orchestrator.indexOf("await planMemorySuppressions");
  const archivePlan = orchestrator.indexOf("await planConversationArchives");
  const memoryCommit = orchestrator.indexOf("await commitMemoryRestore");
  const suppressionCommit = orchestrator.indexOf("await commitMemorySuppressions");
  const archiveCommit = orchestrator.indexOf("await commitConversationArchives");
  assert.ok(orphanCheck >= 0 && memoryPlan > orphanCheck);
  assert.ok(suppressionPlan > memoryPlan);
  assert.ok(archivePlan > suppressionPlan);
  assert.ok(memoryCommit > archivePlan);
  assert.ok(suppressionCommit > memoryCommit);
  assert.ok(archiveCommit > suppressionCommit);

  const planMemoryStart = personalBackup.indexOf("async function planMemoryRestore");
  const commitMemoryStart = personalBackup.indexOf("async function commitMemoryRestore");
  const planSuppressionStart = personalBackup.indexOf("async function planMemorySuppressions");
  const commitSuppressionStart = personalBackup.indexOf("async function commitMemorySuppressions");
  const planArchiveStart = personalBackup.indexOf("async function planConversationArchives");
  const commitArchiveStart = personalBackup.indexOf("async function commitConversationArchives");
  assert.ok(planMemoryStart >= 0 && commitMemoryStart > planMemoryStart);
  assert.ok(planSuppressionStart > commitMemoryStart);
  assert.ok(commitSuppressionStart > planSuppressionStart);
  assert.ok(planArchiveStart > commitSuppressionStart);
  assert.ok(commitArchiveStart > planArchiveStart);
  assert.doesNotMatch(personalBackup.slice(planMemoryStart, commitMemoryStart), /batch\.commit\(/);
  assert.doesNotMatch(personalBackup.slice(planSuppressionStart, commitSuppressionStart), /batch\.commit\(/);
  const archivePlanBody = personalBackup.slice(planArchiveStart, commitArchiveStart);
  assert.doesNotMatch(archivePlanBody, /batch\.commit\(/);
  assert.match(archivePlanBody, /limit\(501\)/);
  assert.match(archivePlanBody, /existingSnapshot\.size \+ added >= 500/);
  assert.match(archivePlanBody, /existingSourceIds\.add\(conversation\.sourceId\)/);
});

test("personal memory physical deletion is disabled until the audited deletion workflow is approved", () => {
  assert.doesNotMatch(app, /deleteOwnMemory/);
  assert.doesNotMatch(app, /この記憶を物理削除/);
  assert.doesNotMatch(memories, /deleteOwnMemory|deleteDoc/);
  assert.match(html, /物理削除は初期方針で原則禁止/);
  assert.match(html, /管理権限・対象確認・監査履歴/);
});


test("chat retry renders the persisted Gateway payload without redundant Firestore readbacks", () => {
  const start = app.indexOf("async function retryPendingChatReply()");
  const end = app.indexOf('$("retry-ai").addEventListener', start);
  assert.ok(start >= 0 && end > start);
  const retry = app.slice(start, end);
  const clearPending = retry.indexOf("appState.pendingReplyConversationId = null");
  assert.ok(retry.includes("upsertActiveMessage({"));
  assert.ok(retry.includes("text: result.text"));
  assert.ok(retry.includes("persona: result.persona"));
  assert.ok(clearPending > retry.indexOf("upsertActiveMessage"));
  assert.ok(!retry.includes("listMessages(conversationId)"));
  assert.ok(!retry.includes("getConversation(conversationId)"));
  assert.ok(!retry.includes("await refreshConversationList"));
});


test("backup restore reports partial-commit risk separately from post-commit view refresh failure", () => {
  assert.match(app, /function backupRestoreSummary\(result\)/);
  assert.match(app, /result\.memorySuppressions\.added/);
  assert.match(app, /result\.memorySuppressions\.skipped/);
  assert.match(app, /error\?\.restorePhase === "preflight"/);
  assert.match(app, /error\?\.restorePhase === "commit"/);
  assert.match(app, /事前検査で停止しました。Firestoreへの復元書き込みは開始していません/);
  assert.match(app, /保存処理中にエラーが発生しました。複数の保存単位に分けているため、一部が追加済みの可能性があります/);
  assert.match(personalBackup, /restorePhase = "preflight"/);
  assert.match(personalBackup, /restorePhase = "commit"/);
  assert.match(personalBackup, /wrapped\.restorePhase = restorePhase/);
  assert.match(app, /バックアップの保存は完了しましたが、一覧表示の更新に失敗しました/);
  const vaultStart = app.indexOf('const restore = makeElement("button", "", "復元")');
  const vaultEnd = app.indexOf('const remove = makeElement("button", "", "削除")', vaultStart);
  assert.ok(vaultStart >= 0 && vaultEnd > vaultStart);
  const vaultRestore = app.slice(vaultStart, vaultEnd);
  assert.match(vaultRestore, /setStatus\(backupRestoreSummary\(result\)\)/);
  assert.doesNotMatch(vaultRestore, /参照抑制 .*result\.memorySuppressions\.added.*参照抑制 .*result\.memorySuppressions\.added/s);
});


test("backup restore confirmation does not imply PDF originals are included", () => {
  assert.match(app, /重複する記憶\/参照抑制\/会話アーカイブはスキップします。PDF原本はバックアップ対象外です。/);
  assert.doesNotMatch(app, /重複する記憶\/参照抑制\/PDF\/会話はスキップ/);
});


test("backup export aborts if memory, conversation or suppression sources change during capture", () => {
  const exportStart = personalBackup.indexOf("export async function exportPersonalBackupSnapshot");
  const exportEnd = personalBackup.indexOf("async function planMemoryRestore", exportStart);
  assert.ok(exportStart >= 0 && exportEnd > exportStart);
  const exportBody = personalBackup.slice(exportStart, exportEnd);
  const finalRead = exportBody.indexOf("const [latestMemorySnapshot, latestConversationSnapshot, latestSuppressionSnapshot]");
  const sourceCheck = exportBody.indexOf("sameBackupCollectionSnapshot(memorySnapshot, latestMemorySnapshot)");
  const validate = exportBody.indexOf("return validatePersonalBackupSnapshot");
  assert.ok(finalRead >= 0 && sourceCheck > finalRead && validate > sourceCheck);
  assert.equal((exportBody.match(/sameBackupCollectionSnapshot\(/g) || []).length, 3);
  assert.match(backupSnapshotIntegrity, /export function sameBackupTimestamp\(left, right\)/);
  assert.match(backupSnapshotIntegrity, /left\.seconds === right\.seconds && left\.nanoseconds === right\.nanoseconds/);
  assert.match(personalBackup, /BACKUP_SOURCE_CHANGED_DURING_EXPORT/);
  assert.match(app, /バックアップ作成中に個人データが更新されたため、中止しました/);
});

test("backup export and restore share one tab-local snapshot/write guard", () => {
  assert.match(personalBackup, /let personalBackupOperationInProgress = false/);
  const exportStart = personalBackup.indexOf("export async function exportPersonalBackupSnapshot");
  const exportEnd = personalBackup.indexOf("async function planMemoryRestore", exportStart);
  assert.ok(exportStart >= 0 && exportEnd > exportStart);
  const exportBody = personalBackup.slice(exportStart, exportEnd);
  assert.match(exportBody, /if \(personalBackupOperationInProgress\)/);
  assert.match(exportBody, /PERSONAL_BACKUP_OPERATION_ALREADY_RUNNING/);
  assert.match(exportBody, /personalBackupOperationInProgress = true/);
  assert.match(exportBody, /finally \{[\s\S]*personalBackupOperationInProgress = false/);

  const start = personalBackup.indexOf("export async function restorePersonalBackupSnapshot");
  const end = personalBackup.indexOf("export async function listRestoredConversationArchives", start);
  assert.ok(start >= 0 && end > start);
  const restore = personalBackup.slice(start, end);
  const guard = restore.indexOf("if (personalBackupOperationInProgress)");
  const acquire = restore.indexOf("personalBackupOperationInProgress = true");
  const release = restore.indexOf("personalBackupOperationInProgress = false");
  assert.ok(guard >= 0 && acquire > guard);
  assert.ok(restore.indexOf("try {", acquire) > acquire);
  assert.ok(release > restore.indexOf("} finally {"));
  assert.match(restore, /blocked\.restorePhase = "blocked"/);
  assert.match(app, /error\?\.restorePhase === "blocked"/);
  assert.match(app, /別のバックアップ作成または復元がこのタブで進行中です/);
  assert.match(app, /error\?\.message === "PERSONAL_BACKUP_OPERATION_ALREADY_RUNNING"/);
  assert.match(app, /別のバックアップ作成または復元がこのタブで進行中です。完了してから再試行してください。/);
});

test("backup restore separates preflight rejection from commit-stage partial progress", () => {
  assert.match(app, /function backupRestoreFailureMessage\(error\)/);
  assert.match(app, /error\?\.restorePhase === "preflight"/);
  assert.match(app, /error\?\.restorePhase === "commit"/);
  assert.match(personalBackup, /restorePhase = "preflight"/);
  assert.match(personalBackup, /restorePhase = "commit"/);
  assert.match(personalBackup, /wrapped\.restorePhase = restorePhase/);
});

test("chat send appends the saved user message locally before requesting the Gateway", () => {
  const start = app.indexOf('$("message-form").addEventListener("submit"');
  const end = app.indexOf('$("personal-pdf-form").addEventListener', start);
  assert.ok(start >= 0 && end > start);
  const submit = app.slice(start, end);
  assert.ok(submit.includes("const conversationId = appState.activeConversationId"));
  assert.ok(submit.includes("upsertActiveMessage(savedMessage)"));
  assert.ok(submit.includes("savedMessage.title"));
  assert.ok(!submit.includes("listMessages(appState.activeConversationId)"));
  assert.ok(!submit.includes("getConversation(appState.activeConversationId)"));
  assert.ok(!submit.includes("await refreshConversationList"));
});

test("opening an existing conversation loads its metadata and messages concurrently", () => {
  const start = app.indexOf("async function openConversation(conversationId)");
  const end = app.indexOf("/* Personal memory */", start);
  assert.ok(start >= 0 && end > start);
  const open = app.slice(start, end);
  assert.ok(open.includes("const [conversation, messages] = await Promise.all(["));
  assert.ok(open.includes("getConversation(conversationId)"));
  assert.ok(open.includes("listMessages(conversationId)"));
  assert.ok(!open.includes("const messages = await listMessages(conversationId)"));
});

test("new chat messages append one bubble without rebuilding the full message list", () => {
  const start = app.indexOf("function upsertActiveMessage(message)");
  const end = app.indexOf("function updateConversationListItem", start);
  assert.ok(start >= 0 && end > start);
  const upsert = app.slice(start, end);
  assert.ok(upsert.includes("container.append(createMessageBubble(message))"));
  assert.ok(upsert.includes("container.firstElementChild?.remove()"));
  assert.ok(upsert.includes("if (index >= 0)"));
  assert.ok(upsert.includes("renderMessages(messages)"));
});


test("login does not wait for decorative avatar metadata or prefetch every workspace section", async () => {
  const appSource = await readFile(path.join(here, "..", "src", "app.js"), "utf8");
  const renderStart = appSource.indexOf("async function renderSignedInUser");
  const renderEnd = appSource.indexOf("if (!firebaseConfigured)", renderStart);
  assert.ok(renderStart >= 0 && renderEnd > renderStart);
  const render = appSource.slice(renderStart, renderEnd);
  assert.ok(render.includes("void loadAvatarPresentations("));
  assert.ok(!render.includes("assistantPresentations = await loadAvatarPresentations"));
  assert.ok(render.includes("appState.presentationLoadToken !== presentationLoadToken"));
  assert.ok(render.includes("void refreshNotifications()"));
  for (const loader of [
    "refreshOwnPdfDocuments()", "refreshMemoryList()", "refreshConversationArchives()",
    "refreshBackupVault()", "refreshClubKnowledge()", "refreshClubHistory()",
    "refreshAnnouncements()", "refreshTimetable()", "refreshBands()"
  ]) assert.ok(!render.includes("await " + loader));
});

test("club history joins the other club-tab lazy loads", () => {
  const tabStart = app.indexOf('document.querySelectorAll(".workspace-tab").forEach((tab) => {\n  tab.addEventListener("click"');
  const tabEnd = app.indexOf('document.querySelectorAll("form").forEach', tabStart);
  assert.ok(tabStart >= 0 && tabEnd > tabStart);
  const tabHandler = app.slice(tabStart, tabEnd);
  assert.ok(tabHandler.includes('tab.dataset.view === "club-view"'));
  assert.ok(tabHandler.includes("refreshClubHistory()"));
});

test("opening an existing conversation avoids a second conversation-list network read", () => {
  const start = app.indexOf("async function openConversation(conversationId)");
  const end = app.indexOf("/* Personal memory */", start);
  assert.ok(start >= 0 && end > start);
  const open = app.slice(start, end);
  assert.ok(open.includes("updateActiveConversationListItem(conversationId)"));
  assert.ok(!open.includes("refreshConversationList()"));
  assert.ok(app.includes("function updateActiveConversationListItem(conversationId)"));
});



test("legacy sign-in is separate from email registration and explains the no-migration boundary", () => {
  assert.match(html, /data-panel="legacy-login-panel"/);
  assert.match(html, /<form id="legacy-login-panel"/);
  assert.match(html, /name="passphrase"[^>]+minlength="12"[^>]+maxlength="128"/);
  assert.match(html, /name="displayName"/);
  assert.match(html, /自動移行しません/);
  assert.match(app, /signInLegacyAccount/);
});
