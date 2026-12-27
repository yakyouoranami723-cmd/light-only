import { firebaseConfigured, db } from "./firebase.js";
import { raimeiGateway, isRaimeiGatewayConfigured } from "../gateway-config.js";
import { requestRaimeiChatReply } from "./chat-gateway.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import {
  resolveAssistantPresentation,
  loadLegacyAvatarPresentations
} from "./assistant-presentation.js";
import {
  ensureOwnProfile,
  getOwnAccountState,
  observeAuth,
  registerAccount,
  requestPasswordReset,
  signInAccount,
  signInLegacyAccount,
  signOutAccount,
  submitClubJoinRequest,
  updateOwnDisplayName
} from "./auth.js";
import { listPendingJoinRequests, reviewJoinRequest } from "./club-admin.js";
import {
  appendUserMessage,
  archiveConversation,
  createConversation,
  getConversation,
  listConversations,
  listMessages,
  renameConversation,
  updateConversationMode
} from "./conversations.js";
import { createOwnMemory, listOwnMemories } from "./memories.js";
import { listOwnMemorySuppressions, suppressOwnMemory, restoreOwnMemorySuppression } from "./memory-suppressions.js";
import { createClubKnowledge, listClubKnowledge } from "./club-knowledge.js";
import { listClubHistory } from "./club-history.js";
import { describeClubHistoryRecord } from "./club-history-schema.js";
import { createAnnouncement, listAnnouncements } from "./announcements.js";
import { listTimetableEntries } from "./timetable.js";
import { listOwnNotifications, markNotificationCompleted, markNotificationRead } from "./notifications.js";
import {
  listActiveClubMembers, listBands, listMyBandRequests, listPendingBandRequests,
  reviewBandRequest, submitBandRequest, getOwnBandMembership, listBandMembers,
  submitBandJoinRequest, getOwnBandJoinRequest, listPendingBandJoinRequests,
  reviewBandJoinRequest
} from "./bands.js";
import { listBandEquipment, createBandEquipment, updateBandEquipmentStatus, listBandEquipmentCorrectionProposals, submitEquipmentCorrectionProposal, reviewEquipmentCorrectionProposal } from "./equipment.js";
import { listBandTroubles, listBandTroubleUpdates, reportBandTrouble, updateBandTroubleStatuses } from "./troubles.js";
import { listBandEvents, createBandEvent } from "./events.js";
import { listBandKnowledge, createBandKnowledge } from "./band-knowledge.js";
import { parseModeCommand } from "./mode-commands.js";
import { getWorkspaceAccess, canUseAiChat } from "./access-policy.js";
import { encryptBackup, decryptBackup } from "./backup-crypto.js";
import { validatePersonalBackupSnapshot } from "./backup-schema.js";
import {
  exportPersonalBackupSnapshot,
  restorePersonalBackupSnapshot,
  listRestoredConversationArchives,
  listRestoredConversationMessages
} from "./personal-backup.js";
import {
  saveEncryptedBackupToVault,
  listEncryptedBackups,
  readEncryptedBackupFromVault,
  deleteEncryptedBackupFromVault
} from "./backup-vault.js";
import {
  saveLocalPdfDocument,
  listLocalPdfDocuments,
  getLocalPdfDocument,
  deleteLocalPdfDocument,
  getLocalPdfStorageStatus,
  requestPersistentLocalStorage
} from "./local-pdf-library.js";
import { inspectPdfFile, openLocalPdfForViewing, renderPdfPageToCanvas } from "./pdf-visual.js";
import { inspectLocalAiCapability, loadLocalAiModel, runLocalAiTest, isLocalAiModelLoaded, unloadLocalAiModel } from "./local-ai-runtime.js";
import {
  inspectLocalVisionCapability,
  loadLocalVisionModel,
  analyzePdfPageLocally,
  unloadLocalVisionModel,
  isLocalVisionModelLoaded
} from "./local-vision-runtime.js";

const $ = (id) => document.getElementById(id);
const status = $("system-status");
const configWarning = $("config-warning");
const authArea = $("auth-area");
const accountArea = $("account-area");

const appState = {
  user: null,
  uid: "",
  canManageClub: false,
  hasActiveClubMembership: false,
  activeConversationId: null,
  activeMessages: [],
  activeConversationMode: "auto",
  operationalOverride: null,
  pendingReplyConversationId: null,
  pendingReplyMessageId: null,
  pendingReplyPersona: "auto",
  // Populated later by the Admin-managed persona-settings loader; empty means L/O fallback.
  assistantPresentations: Object.create(null),
  presentationLoadToken: 0,
  localAiCapability: null,
  localVisionCapability: null,
  localAiLoading: false,
  localVisionLoading: false
};

function setStatus(message) {
  if (status) status.textContent = String(message || "");
}

function showPanel(panelId) {
  document.querySelectorAll(".form-panel").forEach((panel) => {
    panel.hidden = panel.id !== panelId;
  });
  document.querySelectorAll(".tab").forEach((tab) => {
    const active = tab.dataset.panel === panelId;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
}

function showWorkspaceView(viewId) {
  document.querySelectorAll(".workspace-view").forEach((view) => {
    view.hidden = view.id !== viewId;
  });
  document.querySelectorAll(".workspace-tab").forEach((tab) => {
    const active = tab.dataset.view === viewId;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
}

function setLocalVisionPageButtons(enabled) {
  document.querySelectorAll(".pdf-vision-analyze").forEach((button) => {
    button.disabled = !enabled;
  });
}

function refreshLocalModelLoadControls() {
  const otherModelBusy = appState.localAiLoading || appState.localVisionLoading;
  const textModelBlocked = isLocalVisionModelLoaded() || isLocalAiModelLoaded() ||
    appState.localVisionLoading || otherModelBusy;
  const visionModelBlocked = isLocalAiModelLoaded() || isLocalVisionModelLoaded() ||
    appState.localAiLoading || otherModelBusy;
  const textButton = $("local-ai-load");
  const visionButton = $("local-vision-load");
  if (textButton) {
    textButton.disabled = textModelBlocked || !appState.localAiCapability?.canAttemptLocalInference;
  }
  if (visionButton) {
    visionButton.disabled = visionModelBlocked || !appState.localVisionCapability?.canAttemptLocalVision;
  }
}

function setBusy(form, busy) {
  form.querySelectorAll("button[type='submit']").forEach((button) => {
    if (busy) {
      if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent;
      button.disabled = true;
      button.textContent = "処理中...";
    } else {
      button.disabled = false;
      if (button.dataset.idleLabel) button.textContent = button.dataset.idleLabel;
    }
  });
}

async function runForm(form, action, successMessage) {
  setBusy(form, true);
  try {
    await action(new FormData(form));
    if (form.id !== "profile-form") form.reset();
    setStatus(successMessage);
  } catch (error) {
    setStatus(error?.message || "処理に失敗しました。");
  } finally {
    setBusy(form, false);
  }
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function makeSelect(options, selected, label) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", label);
  for (const [value, text] of options) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    option.selected = value === selected;
    select.append(option);
  }
  return select;
}

/* Chat: private conversation history only. No model/provider call is made here. */
function setChatEnabled(enabled) {
  const hasClubAccess = appState.hasActiveClubMembership;
  const canSend = Boolean(enabled && hasClubAccess);
  $("message-input").disabled = !canSend;
  $("message-form").querySelector("button[type='submit']").disabled = !canSend;
  $("new-conversation").disabled = !hasClubAccess;
  $("chat-access-notice").hidden = hasClubAccess;
  $("retry-ai").disabled = !hasClubAccess;
}

function refreshModeStatus() {
  $("chat-mode-status").textContent = appState.operationalOverride === "oto"
    ? "Oto強制使用中（Nightfall）"
    : "通常モード：Light / Otoを自動判断";
}

function createMessageBubble(message) {
  const isAssistant = message.role === "assistant";
  const bubble = makeElement("article", "message-bubble " + (isAssistant ? "from-assistant" : "from-user"));
  const body = makeElement("p", "", message.text);

  if (isAssistant) {
    const presentation = resolveAssistantPresentation(message.persona, appState.assistantPresentations[message.persona] || null);
    const identity = makeElement("div", "assistant-identity");
    const avatarSlot = makeElement("span", "assistant-avatar-slot", presentation.fallbackMark);
    avatarSlot.dataset.persona = presentation.personaId;
    avatarSlot.dataset.avatarStatus = presentation.avatar.status;
    avatarSlot.setAttribute("aria-hidden", "true");
    const role = makeElement("strong", "", presentation.displayName);
    identity.append(avatarSlot, role);
    bubble.append(identity, body);

    const references = Array.isArray(message.references)
      ? message.references.filter((item) =>
          item && typeof item.id === "string" &&
          item.scope === "club" &&
          typeof item.title === "string"
        ).slice(0, 8)
      : [];
    if (references.length) {
      const disclosure = makeElement("details", "message-sources");
      disclosure.append(makeElement("summary", "", "参照した資料 " + references.length + "件"));
      const sourceList = makeElement("ul", "message-source-list");
      for (const reference of references) {
        const sourceItem = makeElement("li", "message-source-item");
        sourceItem.append(makeElement("strong", "", reference.title));
        const sourceMeta = [
          reference.scope === "club" ? "部活共通" : reference.scope === "band" ? "バンド内" : "個人",
          typeof reference.source === "string" && reference.source ? reference.source : "",
          typeof reference.certainty === "string" ? "確度: " + reference.certainty : "",
          typeof reference.validity === "string" ? "期間: " + reference.validity : ""
        ].filter(Boolean).join(" / ");
        sourceItem.append(makeElement("small", "", sourceMeta));
        sourceList.append(sourceItem);
      }
      disclosure.append(sourceList);
      bubble.append(disclosure);
    }
  } else {
    const role = makeElement("strong", "", "あなた");
    bubble.append(role, body);
  }
  return bubble;
}

function renderMessages(messages) {
  const activeMessages = Array.isArray(messages) ? messages.slice(-200) : [];
  appState.activeMessages = activeMessages;
  const container = $("message-list");
  container.replaceChildren();
  if (!activeMessages.length) {
    container.append(makeElement("p", "empty-state", "この会話にはまだメッセージがありません。"));
    return;
  }
  for (const message of activeMessages) {
    container.append(createMessageBubble(message));
  }
  container.scrollTop = container.scrollHeight;
}

function upsertActiveMessage(message) {
  if (!message || typeof message.id !== "string") return;
  const messages = [...appState.activeMessages];
  const index = messages.findIndex((item) => item.id === message.id);
  if (index >= 0) {
    messages[index] = { ...messages[index], ...message };
    renderMessages(messages);
    return;
  }

  messages.push(message);
  if (messages.length > 200) messages.shift();
  appState.activeMessages = messages;

  const container = $("message-list");
  container.querySelector(".empty-state")?.remove();
  if (container.children.length >= 200) container.firstElementChild?.remove();
  container.append(createMessageBubble(message));
  container.scrollTop = container.scrollHeight;
}

function updateActiveConversationListItem(conversationId) {
  const list = $("conversation-list");
  for (const button of list.querySelectorAll(".conversation-item")) {
    button.classList.toggle("active", button.dataset.conversationId === conversationId);
  }
}

function updateConversationListItem(conversationId, title) {
  const list = $("conversation-list");
  const button = [...list.querySelectorAll(".conversation-item")]
    .find((item) => item.dataset.conversationId === conversationId);
  if (!button) return;
  if (typeof title === "string" && title.trim()) {
    button.textContent = title.trim().slice(0, 120);
  }
  const row = button.closest(".conversation-row");
  if (row && row.parentElement === list) list.prepend(row);
}

async function refreshConversationList() {
  const list = $("conversation-list");
  list.replaceChildren();
  try {
    const conversations = await listConversations();
    if (!conversations.length) {
      list.append(makeElement("p", "hint", "会話履歴はまだありません。"));
      return;
    }
    for (const conversation of conversations) {
      const row = makeElement("div", "conversation-row" + (conversation.status === "archived" ? " archived" : ""));
      const openButton = makeElement("button", "conversation-item" + (conversation.id === appState.activeConversationId ? " active" : ""),
        (conversation.title || "新しい会話") + (conversation.status === "archived" ? "（アーカイブ）" : ""));
      openButton.type = "button";
      openButton.dataset.conversationId = conversation.id;
      openButton.addEventListener("click", () => void openConversation(conversation.id));
      row.append(openButton);
      const renameButton = makeElement("button", "conversation-rename", "名前");
      renameButton.type = "button";
      renameButton.setAttribute("aria-label", (conversation.title || "会話") + "の名前を変更");
      renameButton.addEventListener("click", async () => {
        const nextTitle = window.prompt("会話のタイトル", conversation.title || "新しい会話");
        if (nextTitle === null) return;
        renameButton.disabled = true;
        try {
          await renameConversation(conversation.id, nextTitle);
          await refreshConversationList();
          if (appState.activeConversationId === conversation.id) $("chat-title").textContent = nextTitle.trim().slice(0, 120) || "新しい会話";
          setStatus("会話タイトルを変更しました。");
        } catch (error) {
          setStatus("会話タイトルを変更できませんでした: " + (error?.message || error));
          renameButton.disabled = false;
        }
      });
      row.append(renameButton);
      if (conversation.status === "active") {
        const archiveButton = makeElement("button", "conversation-archive", "保管");
        archiveButton.type = "button";
        archiveButton.setAttribute("aria-label", (conversation.title || "会話") + "をアーカイブ");
        archiveButton.addEventListener("click", async () => {
          if (!window.confirm("この会話をアーカイブしますか？内容は削除されず、閲覧できます。")) return;
          archiveButton.disabled = true;
          try {
            await archiveConversation(conversation.id);
            if (appState.activeConversationId === conversation.id) {
              appState.activeConversationId = null;
              appState.activeMessages = [];
              $("chat-title").textContent = "会話を選択してください";
              $("message-list").replaceChildren();
              setChatEnabled(false);
            }
            await refreshConversationList();
            setStatus("会話をアーカイブしました。内容は削除されていません。");
          } catch (error) {
            setStatus("会話をアーカイブできませんでした: " + (error?.message || error));
            archiveButton.disabled = false;
          }
        });
        row.append(archiveButton);
      }
      list.append(row);
    }
  } catch (error) {
    list.append(makeElement("p", "hint", "履歴を読み込めませんでした: " + (error?.message || error)));
  }
}

async function openConversation(conversationId) {
  try {
    const [conversation, messages] = await Promise.all([
      getConversation(conversationId),
      listMessages(conversationId)
    ]);
    if (!conversation) throw new Error("会話が見つかりません。");
    appState.activeConversationId = conversationId;
    updateActiveConversationListItem(conversationId);
    appState.activeConversationMode = conversation.mode || "auto";
    appState.operationalOverride = appState.activeConversationMode === "oto" ? "oto" : null;
    $("chat-title").textContent = conversation.title || "新しい会話";
    refreshModeStatus();
    setChatEnabled(conversation.status === "active");
    renderMessages(messages);

    // Recover a user message whose Gateway response may have been interrupted
    // by a page reload. The retry remains an explicit user action.
    const latestMessage = messages[messages.length - 1];
    if (appState.hasActiveClubMembership &&
        conversation.status === "active" &&
        isRaimeiGatewayConfigured() &&
        latestMessage?.role === "user") {
      appState.pendingReplyConversationId = conversationId;
      appState.pendingReplyMessageId = latestMessage.id;
      appState.pendingReplyPersona = "auto";
    } else if (appState.pendingReplyConversationId === conversationId) {
      appState.pendingReplyConversationId = null;
      appState.pendingReplyMessageId = null;
      appState.pendingReplyPersona = "auto";
    }

    $("retry-ai").hidden = !(
      appState.hasActiveClubMembership &&
      conversation.status === "active" &&
      isRaimeiGatewayConfigured() &&
      appState.pendingReplyMessageId &&
      appState.pendingReplyConversationId === conversationId
    );
  } catch (error) {
    setStatus("会話を開けませんでした: " + (error?.message || error));
  }
}

/* Personal memory */
const memoryCategoryLabels = {
  profile: "プロフィール", preference: "好み・方針", experience: "経験",
  goal: "目標", learning: "学習", note: "メモ"
};
const certaintyLabels = {
  confirmed: "確認済み", user_stated: "本人の発言", reported: "第三者の報告",
  observed: "観察", inferred: "推定", hypothesis: "仮説", unverified: "未確認",
  historical: "旧形式：過去の情報（確度と期間が未分離）"
};
const validityLabels = {
  current: "現在有効", historical: "過去時点", past: "過去の出来事",
  superseded: "後続記録に置換済み", both: "旧形式：現在・過去の両方"
};
const memoryTypeLabels = { fact: "事実", judgment: "本人の判断・見解" };
const memoryPriorityLabel = (priority) => Number.isInteger(priority) ? "重要度 " + priority + "/10" : "";

function downloadBackupEnvelope(envelope) {
  const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  anchor.href = url;
  anchor.download = "raimei-personal-backup-" + stamp + ".json";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function backupCounts(snapshot) {
  return "会話 " + snapshot.conversations.length + "件 / 個人記憶 " +
    snapshot.memories.length + "件 / 参照抑制 " + (snapshot.memorySuppressions?.length || 0) + "件 / PDF原本はバックアップ対象外";
}

function backupRestoreSummary(result) {
  return "復元完了。記憶 " + result.memories.added + "件追加・" + result.memories.skipped +
    "件スキップ、参照抑制 " + result.memorySuppressions.added + "件追加・" +
    result.memorySuppressions.skipped + "件スキップ、会話アーカイブ " +
    result.conversations.added + "件追加・" + result.conversations.skipped +
    "件スキップしました。PDF原本は対象外です。";
}

function backupRestoreFailureMessage(error) {
  const detail = error?.message || error;
  if (error?.restorePhase === "blocked" ||
      detail === "PERSONAL_BACKUP_OPERATION_ALREADY_RUNNING") {
    return "別のバックアップ作成または復元がこのタブで進行中です。完了してから、もう一方の操作を実行してください。";
  }
  if (error?.restorePhase === "preflight") {
    return "バックアップの事前検査で停止しました。Firestoreへの復元書き込みは開始していません。既存データは変更されていません。 " + detail;
  }
  if (error?.restorePhase === "commit") {
    return "バックアップの保存処理中にエラーが発生しました。複数の保存単位に分けているため、一部が追加済みの可能性があります。既存データは上書きせず、同じ内容の記録は再実行時にスキップします。 " + detail;
  }
  return "バックアップの読み込み・復号・入力検証中に停止しました。復元書き込みは開始していません。 " + detail;
}

async function refreshBackupViewsAfterRestore(includeVault = false) {
  const refreshes = [
    refreshMemoryList(),
    refreshOwnPdfDocuments(),
    refreshConversationArchives()
  ];
  if (includeVault) refreshes.push(refreshBackupVault());
  try {
    await Promise.all(refreshes);
  } catch (error) {
    setStatus("バックアップの保存は完了しましたが、一覧表示の更新に失敗しました。画面を再読み込みするか、各一覧を更新してください。 " +
      (error?.message || error));
  }
}

async function refreshConversationArchives() {
  const container = $("conversation-archive-list");
  container.replaceChildren();
  try {
    const archives = await listRestoredConversationArchives();
    if (!archives.length) {
      container.append(makeElement("p", "hint", "バックアップから復元した会話はありません。"));
      return;
    }
    for (const archive of archives) {
      const button = makeElement(
        "button",
        "conversation-item conversation-archive-item",
        (archive.title || "復元した会話") + "（読み取り専用 / " + archive.messageCount + "件）"
      );
      button.type = "button";
      button.addEventListener("click", () => void openConversationArchive(archive.id));
      container.append(button);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "復元会話を読み込めませんでした: " + (error?.message || error)));
  }
}

async function openConversationArchive(archiveId) {
  try {
    const archives = await listRestoredConversationArchives();
    const archive = archives.find((item) => item.id === archiveId);
    if (!archive) throw new Error("復元アーカイブが見つかりません。");
    const messages = await listRestoredConversationMessages(archiveId);
    appState.activeConversationId = null;
    $("chat-title").textContent = (archive.title || "復元した会話") + "（読み取り専用アーカイブ）";
    renderMessages(messages);
    setChatEnabled(false);
    setStatus("バックアップから復元した会話を表示中です。通常のAI会話には接続されていません。");
  } catch (error) {
    setStatus("復元会話を開けませんでした: " + (error?.message || error));
  }
}

async function refreshBackupVault() {
  const container = $("backup-vault-list");
  container.replaceChildren();
  try {
    const backups = await listEncryptedBackups();
    if (!backups.length) {
      container.append(makeElement("p", "hint", "Firestoreに保管した暗号化バックアップはありません。"));
      return;
    }
    for (const backup of backups) {
      const card = makeElement("article", "memory-card backup-vault-card");
      const createdAt = backup.createdAt?.toDate ? backup.createdAt.toDate() : new Date(backup.createdAt);
      card.append(
        makeElement("strong", "", createdAt.toLocaleString("ja-JP") + " のバックアップ"),
        makeElement("small", "", (backup.encryptedBytes || 0).toLocaleString("ja-JP") + " bytes / " + backup.chunkCount + "分割 / 暗号化済み")
      );
      const actions = makeElement("div", "backup-vault-actions");
      const download = makeElement("button", "", "暗号化ファイルを保存");
      download.type = "button";
      download.addEventListener("click", async () => {
        download.disabled = true;
        try {
          const envelope = await readEncryptedBackupFromVault(backup.id);
          downloadBackupEnvelope(envelope);
          setStatus("暗号化バックアップをファイルとして保存しました。復号パスフレーズは別に保管してください。");
        } catch (error) {
          setStatus("バックアップを読み込めませんでした: " + (error?.message || error));
        } finally {
          download.disabled = false;
        }
      });
      const restore = makeElement("button", "", "復元");
      restore.type = "button";
      restore.addEventListener("click", async () => {
        const passphrase = window.prompt("バックアップのパスフレーズを入力してください。入力内容は保存されません。");
        if (passphrase === null) return;
        restore.disabled = true;
        try {
          const envelope = await readEncryptedBackupFromVault(backup.id);
          const snapshot = await decryptBackup(envelope, passphrase);
          validatePersonalBackupSnapshot(snapshot, appState.uid);
          const confirmed = window.confirm(
            "この暗号化バックアップを現在のアカウントへ追加復元しますか？\n" +
            backupCounts(snapshot) +
            "\n\n重複する記憶/参照抑制/会話は可能な範囲でスキップします。既存データは上書きしません。"
          );
          if (!confirmed) return;
          const result = await restorePersonalBackupSnapshot(snapshot);
          setStatus(backupRestoreSummary(result));
          await refreshBackupViewsAfterRestore(false);
        } catch (error) {
          setStatus(backupRestoreFailureMessage(error));
        } finally {
          restore.disabled = false;
        }
      });
      const remove = makeElement("button", "", "削除");
      remove.type = "button";
      remove.addEventListener("click", async () => {
        if (!window.confirm("Firestore上の暗号化バックアップを削除しますか？")) return;
        remove.disabled = true;
        try {
          await deleteEncryptedBackupFromVault(backup.id);
          await refreshBackupVault();
          setStatus("暗号化バックアップを削除しました。");
        } catch (error) {
          setStatus("バックアップを削除できませんでした: " + (error?.message || error));
          remove.disabled = false;
        }
      });
      actions.append(download, restore, remove);
      card.append(actions);
      container.append(card);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "バックアップ一覧を読み込めませんでした: " + (error?.message || error)));
  }
}

async function refreshOwnPdfDocuments() {
  const container = $("personal-pdf-list");
  container.replaceChildren();
  try {
    const documents = await listLocalPdfDocuments(appState.uid);
    if (!documents.length) {
      container.append(makeElement("p", "hint", "この端末に保存されたPDF資料はありません。"));
      return;
    }
    for (const record of documents) {
      const card = makeElement("article", "memory-card pdf-card");
      card.append(
        makeElement("strong", "", record.title),
        makeElement("small", "", [
          record.originalName,
          record.pageCount + "ページ",
          (record.originalSize / 1024 / 1024).toFixed(2) + "MB",
          "出典: " + record.source,
          "この端末のみ"
        ].join(" / "))
      );

      const details = document.createElement("details");
      details.className = "pdf-visual-details";
      const summary = makeElement("summary", "", "ページを画像で表示（図・表・配置を含む）");
      const viewer = makeElement("div", "pdf-visual-viewer");
      const toolbar = makeElement("div", "pdf-page-toolbar");
      const previous = makeElement("button", "secondary", "前ページ");
      previous.type = "button";
      const pageLabel = makeElement("span", "pdf-page-label", "1 / " + record.pageCount);
      const next = makeElement("button", "secondary", "次ページ");
      next.type = "button";
      const canvas = document.createElement("canvas");
      canvas.className = "pdf-page-canvas";
      canvas.setAttribute("aria-label", record.title + "のページ画像");
      const viewerStatus = makeElement("small", "hint", "必要なページだけを端末内で描画します。");
      const analyzePage = makeElement("button", "pdf-vision-analyze", "このページを視覚確認");
      analyzePage.type = "button";
      analyzePage.disabled = !isLocalVisionModelLoaded();
      const analysisOutput = makeElement("pre", "pdf-vision-result", "");
      analysisOutput.hidden = true;
      toolbar.append(previous, pageLabel, next);
      viewer.append(toolbar, canvas, viewerStatus, analyzePage, analysisOutput);
      details.append(summary, viewer);

      let session = null;
      let currentPage = 1;
      let rendering = false;
      const drawPage = async (pageNumber) => {
        if (rendering) return;
        rendering = true;
        previous.disabled = true;
        next.disabled = true;
        try {
          if (!session) session = await openLocalPdfForViewing(appState.uid, record.id);
          const rendered = await renderPdfPageToCanvas(session.pdf, pageNumber, canvas);
          currentPage = rendered.pageNumber;
          pageLabel.textContent = currentPage + " / " + rendered.pageCount;
          analysisOutput.textContent = "";
          analysisOutput.hidden = true;
          analyzePage.disabled = !isLocalVisionModelLoaded();
          viewerStatus.textContent = "ページ " + currentPage + " を原本から描画 / " +
            rendered.width + " × " + rendered.height + " px。OCR・文字だけの代替表示は行いません。";
        } catch (error) {
          viewerStatus.textContent = "ページを表示できません: " + (error?.message || error);
          canvas.width = 0;
          canvas.height = 0;
          analyzePage.disabled = true;
        } finally {
          rendering = false;
          previous.disabled = currentPage <= 1;
          next.disabled = currentPage >= record.pageCount;
        }
      };
      details.addEventListener("toggle", () => {
        if (details.open) {
          void drawPage(currentPage);
        } else if (session) {
          void session.pdf.destroy();
          session = null;
          canvas.width = 0;
          canvas.height = 0;
          analysisOutput.textContent = "";
          analysisOutput.hidden = true;
          analyzePage.disabled = true;
        }
      });
      previous.addEventListener("click", () => {
        if (currentPage > 1) void drawPage(currentPage - 1);
      });
      next.addEventListener("click", () => {
        if (currentPage < record.pageCount) void drawPage(currentPage + 1);
      });

      analyzePage.addEventListener("click", async () => {
        if (!details.open || !canvas.width || !canvas.height) {
          viewerStatus.textContent = "先にページを開いて画像を表示してください。";
          return;
        }
        if (!isLocalVisionModelLoaded()) {
          viewerStatus.textContent = "先に下の視覚モデルを読み込んでください。";
          analyzePage.disabled = true;
          return;
        }
        const confirmed = window.confirm(
          "表示中のPDFページ画像を、端末内の視覚モデルで説明します。\\n" +
          "ページ画像と解析結果は端末外へ送信せず、Firestoreや会話履歴にも保存しません。\\n" +
          "細かい文字・数値の読み取りは不正確な場合があります。原本との照合が必要です。実行しますか？"
        );
        if (!confirmed) return;
        analyzePage.disabled = true;
        setLocalVisionPageButtons(false);
        $("local-vision-unload").disabled = true;
        analysisOutput.hidden = false;
        analysisOutput.textContent = "端末内でページ画像を解析しています...";
        viewerStatus.textContent = "ページ " + currentPage + " の視覚解析中...";
        try {
          const result = await analyzePdfPageLocally(canvas);
          analysisOutput.textContent = result.text +
            "\n\n---\n端末内モデルによる参考説明です。細かな文字・数値・専門的な判断は原本で確認してください。";
          viewerStatus.textContent = "端末内視覚解析完了 / " + result.width + " × " + result.height + " px";
        } catch (error) {
          analysisOutput.textContent = "解析できませんでした: " + (error?.message || error);
          viewerStatus.textContent = "解析に失敗しました。PDF原本は変更されていません。";
        } finally {
          setLocalVisionPageButtons(isLocalVisionModelLoaded());
          $("local-vision-unload").disabled = !isLocalVisionModelLoaded();
          analyzePage.disabled = !isLocalVisionModelLoaded() || !details.open;
        }
      });
      card.append(details);

      const actions = makeElement("div", "pdf-local-actions");
      const download = makeElement("button", "secondary", "PDF原本を書き出す");
      download.type = "button";
      download.addEventListener("click", async () => {
        download.disabled = true;
        let objectUrl = "";
        try {
          const stored = await getLocalPdfDocument(appState.uid, record.id);
          objectUrl = URL.createObjectURL(stored.blob);
          const link = document.createElement("a");
          link.href = objectUrl;
          link.download = record.originalName;
          document.body.append(link);
          link.click();
          link.remove();
          setStatus("PDF原本を書き出しました。");
        } catch (error) {
          setStatus("PDF原本を書き出せませんでした: " + (error?.message || error));
        } finally {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          download.disabled = false;
        }
      });
      const remove = makeElement("button", "pdf-delete", "端末内資料を削除");
      remove.type = "button";
      remove.addEventListener("click", async () => {
        if (!window.confirm("この端末に保存したPDF原本を削除しますか？")) return;
        remove.disabled = true;
        try {
          if (session) await session.pdf.destroy();
          await deleteLocalPdfDocument(appState.uid, record.id);
          await refreshOwnPdfDocuments();
          setStatus("端末内PDF原本を削除しました。");
        } catch (error) {
          setStatus("PDF原本を削除できませんでした: " + (error?.message || error));
          remove.disabled = false;
        }
      });
      actions.append(download, remove);
      card.append(actions);
      container.append(card);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "端末内PDF資料を読み込めません: " + (error?.message || error)));
  }

  try {
    const storage = await getLocalPdfStorageStatus();
    const estimate = storage.estimate;
    const status = storage.persisted
      ? "ブラウザの永続ストレージ許可あり"
      : "ブラウザ管理の端末内保存。サイトデータ削除や容量整理で消える可能性があります。";
    const quota = estimate
      ? " / 使用量目安 " + (estimate.usage / 1024 / 1024).toFixed(0) + "MB・空き目安 " +
        (estimate.available / 1024 / 1024).toFixed(0) + "MB"
      : "";
    $("personal-pdf-storage-status").textContent = status + quota;
  } catch {
    $("personal-pdf-storage-status").textContent = "端末内保存の空き容量を確認できません。";
  }
}

async function refreshMemoryList() {
  const container = $("memory-list");
  container.replaceChildren();
  try {
    const [memories, suppressions] = await Promise.all([
      listOwnMemories(), listOwnMemorySuppressions()
    ]);
    const activeByMemoryId = new Map();
    const historyByMemoryId = new Map();
    for (const suppression of suppressions) {
      const history = historyByMemoryId.get(suppression.targetMemoryId) || [];
      history.push(suppression);
      historyByMemoryId.set(suppression.targetMemoryId, history);
      if (suppression.status === "active" && !activeByMemoryId.has(suppression.targetMemoryId)) {
        activeByMemoryId.set(suppression.targetMemoryId, suppression);
      }
    }
    const visibleMemoryIds = new Set(memories.map((memory) => memory.id));
    if (!memories.length) container.append(makeElement("p", "hint", "個人記憶はまだ登録されていません。"));

    for (const memory of memories) {
      const card = makeElement("article", "memory-card");
      const heading = makeElement("strong", "", memoryCategoryLabels[memory.category] || "記憶");
      const details = makeElement("p", "", memory.details);
      const legacyV1 = (memory.schemaVersion ?? 1) === 1;
      const certaintyLabel = legacyV1 && memory.certainty === "historical"
        ? "旧形式：過去の情報（確度と期間が未分離）"
        : certaintyLabels[memory.certainty] || "確度不明";
      const validityLabel = legacyV1 && memory.validity === "historical"
        ? "旧形式：過去のみ"
        : legacyV1 && memory.validity === "both"
          ? "旧形式：現在・過去の両方"
          : validityLabels[memory.validity] || "期間不明";
      const reviewLabel = memory.schemaVersion === 2
        ? (Number.isInteger(memory.reviewAfterYears)
          ? "見直し目安: 約" + memory.reviewAfterYears + "年"
          : "見直し目安: 長期保持")
        : "旧形式 v1（自動変換なし）";
      const suppression = activeByMemoryId.get(memory.id);
      const priorSuppressionCount = (historyByMemoryId.get(memory.id) || [])
        .filter((item) => item.status === "restored").length;
      const meta = makeElement("small", "", [
        memoryTypeLabels[memory.memoryType] || (legacyV1 ? "旧形式 v1" : ""),
        certaintyLabel, validityLabel, memoryPriorityLabel(memory.memoryPriority),
        reviewLabel, memory.temporary === true ? "一時的な記録" : "",
        memory.source ? "出典: " + memory.source : "",
        suppression ? "参照抑制中" : "",
        priorSuppressionCount ? "過去の参照抑制記録 " + priorSuppressionCount + "件（解除済み）" : ""
      ].filter(Boolean).join(" / "));
      card.append(heading, details, meta);

      const suppressionButton = makeElement(
        "button", "secondary",
        suppression ? "参照抑制を解除" : "今後の記憶検索から除外"
      );
      suppressionButton.type = "button";
      suppressionButton.addEventListener("click", async () => {
        if (suppression) {
          if (!window.confirm("この抑制記録を解除し、この個人記憶を将来の検索対象へ戻します。記憶本体は変更しません。現在のAIは個人記憶を検索していないため、今の会話応答には影響しません。続けますか？")) return;
        } else if (!window.confirm("この個人記憶を、あなた自身の将来の検索・参照対象から除外します。記憶本体は削除せず、他の人の共有記録にも影響しません。現在のAIは個人記憶を検索していないため、今の会話応答には影響しません。続けますか？")) {
          return;
        }
        suppressionButton.disabled = true;
        try {
          if (suppression) {
            await restoreOwnMemorySuppression(suppression.id);
            setStatus("参照抑制を解除しました。対象の個人記憶は削除・変更していません。");
          } else {
            await suppressOwnMemory(memory.id);
            setStatus("この個人記憶を将来の検索対象から除外しました。記憶本体は保持されています。");
          }
          await refreshMemoryList();
        } catch (error) {
          setStatus("参照抑制を処理できませんでした: " + (error?.message || error));
          suppressionButton.disabled = false;
        }
      });
      card.append(suppressionButton);

      container.append(card);
    }

    const orphaned = suppressions.filter((item) => !visibleMemoryIds.has(item.targetMemoryId));
    if (orphaned.length) {
      container.append(makeElement("p", "hint", "削除済み記憶に紐づく参照抑制の記録"));
      for (const suppression of orphaned) {
        const card = makeElement("article", "memory-card");
        card.append(
          makeElement("strong", "", suppression.status === "active" ? "参照抑制を保持中" : "参照抑制解除済みの履歴"),
          makeElement("p", "hint", suppression.status === "active"
            ? "対象の記憶本体は現在ありません。抑制記録は残っており、同じ記憶IDでバックアップから復元された場合も除外状態を引き継ぎます。"
            : "対象の記憶本体は現在ありません。この記録は過去に抑制を解除した履歴として保持されています。"),
          makeElement("small", "", "対象ID: " + suppression.targetMemoryId)
        );
        container.append(card);
      }
    }
  } catch (error) {
    container.replaceChildren(makeElement("p", "hint", "個人記憶または参照抑制を安全に読み込めませんでした: " + (error?.message || error)));
  }
}

/* Club knowledge, announcements and timetable */
const knowledgeCertaintyLabels = {
  confirmed: "確認済み", historical: "過去の情報", inferred: "推定", unverified: "未確認"
};
const knowledgeValidityLabels = { current: "現在有効", historical: "過去のみ", both: "現在・過去" };

async function refreshClubKnowledge() {
  const container = $("club-knowledge-list");
  container.replaceChildren();
  try {
    const records = await listClubKnowledge();
    if (!records.length) {
      container.append(makeElement("p", "hint", "共有知識はまだ登録されていません。"));
      return;
    }
    for (const record of records) {
      const card = makeElement("article", "memory-card");
      const title = makeElement("strong", "", record.title);
      const details = makeElement("p", "", record.details);
      const meta = makeElement("small", "", [
        Array.isArray(record.tags) ? record.tags.join(", ") : "",
        knowledgeCertaintyLabels[record.certainty] || "確度不明",
        knowledgeValidityLabels[record.validity] || "期間不明",
        record.source ? "出典: " + record.source : ""
      ].filter(Boolean).join(" / "));
      card.append(title, details, meta);
      container.append(card);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "共有知識を読み込めませんでした: " + (error?.message || error)));
  }
}

async function refreshClubHistory() {
  const container = $("club-history-list");
  container.replaceChildren();
  if (!appState.hasActiveClubMembership) return;
  try {
    const records = await listClubHistory();
    if (!records.length) {
      container.append(makeElement("p", "hint", "部史・タイムラインの記録はまだありません。"));
      return;
    }
    for (const record of records) {
      const labels = describeClubHistoryRecord(record);
      const card = makeElement("article", "memory-card");
      const occurredAt = record.occurredAt?.toDate ? record.occurredAt.toDate() : new Date(record.occurredAt);
      const date = Number.isNaN(occurredAt.getTime()) ? "日付不明" : occurredAt.toLocaleDateString("ja-JP");
      card.append(
        makeElement("div", "memory-heading", labels.category),
        makeElement("strong", "", record.title || "（タイトルなし）"),
        makeElement("small", "hint", date + " / 確度: " + labels.certainty + " / 有効期間: " + labels.validity),
        makeElement("p", "", record.details || ""),
        makeElement("small", "hint", "出典: " + (record.source || "未記録"))
      );
      if (Array.isArray(record.tags) && record.tags.length) card.append(makeElement("small", "hint", record.tags.join(" / ")));
      container.append(card);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "部史を読み込めませんでした: " + (error?.message || error)));
  }
}

async function refreshAnnouncements() {
  const container = $("announcement-list");
  container.replaceChildren();
  const priorityLabels = { P0: "緊急", P1: "重要", P2: "注意", P3: "通常" };
  try {
    const records = await listAnnouncements();
    if (!records.length) {
      container.append(makeElement("p", "hint", "お知らせはまだありません。"));
      return;
    }
    for (const record of records) {
      const card = makeElement("article", "memory-card announcement-card priority-" + (record.priority || "P3"));
      card.append(
        makeElement("strong", "", "[" + (priorityLabels[record.priority] || "通常") + "] " + (record.title || "通知")),
        makeElement("p", "", record.body || "")
      );
      container.append(card);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "お知らせを読み込めませんでした: " + (error?.message || error)));
  }
}

async function refreshTimetable() {
  const container = $("timetable-list");
  container.replaceChildren();
  try {
    const entries = await listTimetableEntries();
    if (!entries.length) {
      container.append(makeElement("p", "hint", "先生管理のGoogle Sheetsとの読み取り連携がまだ接続されていません。予定の正本は既存のSheetsです。"));
      return;
    }
    for (const entry of entries) {
      const card = makeElement("article", "memory-card");
      const start = entry.startAt?.toDate ? entry.startAt.toDate() : new Date(entry.startAt);
      const end = entry.endAt?.toDate ? entry.endAt.toDate() : new Date(entry.endAt);
      card.append(
        makeElement("strong", "", entry.title),
        makeElement("p", "", start.toLocaleString("ja-JP") + " 〜 " + end.toLocaleString("ja-JP")),
        makeElement("small", "", [entry.location, entry.note].filter(Boolean).join(" / "))
      );
      container.append(card);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "予定を読み込めませんでした: " + (error?.message || error)));
  }
}

/* Personal notifications: read and completed are separate states. */
async function refreshNotifications() {
  const container = $("notification-list");
  container.replaceChildren();
  const priorityLabels = { P0: "緊急", P1: "重要", P2: "注意", P3: "通常" };
  try {
    const notifications = await listOwnNotifications();
    if (!notifications.length) {
      container.append(makeElement("p", "hint", "通知はありません。"));
      return;
    }
    for (const notice of notifications) {
      const card = makeElement("article", "memory-card notification-card priority-" + (notice.priority || "P3"));
      const heading = makeElement("strong", "", "[" + (priorityLabels[notice.priority] || "通常") + "] " + (notice.title || "通知"));
      const body = makeElement("p", "", notice.body || "");
      const states = makeElement("small", "", (notice.isRead ? "既読" : "未読") + " / " + (notice.isCompleted ? "対応完了" : "未対応"));
      const actions = makeElement("div", "notification-actions");
      if (!notice.isRead) {
        const button = makeElement("button", "", "既読にする");
        button.type = "button";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            await markNotificationRead(notice.id);
            await refreshNotifications();
          } catch (error) {
            setStatus("既読状態を更新できませんでした: " + (error?.message || error));
            button.disabled = false;
          }
        });
        actions.append(button);
      }
      if (!notice.isCompleted) {
        const button = makeElement("button", "", "対応完了");
        button.type = "button";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            await markNotificationCompleted(notice.id);
            await refreshNotifications();
          } catch (error) {
            setStatus("対応状態を更新できませんでした: " + (error?.message || error));
            button.disabled = false;
          }
        });
        actions.append(button);
      }
      card.append(heading, body, states, actions);
      container.append(card);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "通知を読み込めませんでした: " + (error?.message || error)));
  }
}

/* Band membership, founding vote, band operations */
const bandRequestStatusLabels = { pending: "先生の承認待ち", approved: "承認済み", rejected: "差し戻し" };
const equipmentStatusLabels = { available: "使用可能", maintenance: "点検・修理中", retired: "使用終了" };
const equipmentCorrectionFieldLabels = {
  name: "機材名", category: "分類", manufacturer: "メーカー",
  model: "型番", location: "保管場所", notes: "メモ", status: "状態"
};
const equipmentCorrectionFieldLimits = {
  name: 120, category: 60, manufacturer: 80, model: 80, location: 120, notes: 1000
};
const fieldStatusLabels = { open: "未復旧", temporary_restored: "仮復旧", restored: "現場復旧" };
const investigationStatusLabels = {
  not_started: "未着手", investigating: "原因調査中",
  cause_identified: "原因特定", completed: "調査完了"
};

async function loadFoundingMemberOptions() {
  const container = $("founding-member-options");
  container.replaceChildren();
  const members = await listActiveClubMembers();
  for (const member of members) {
    const label = makeElement("label", "founding-member-option");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "foundingMember";
    input.value = member.uid;
    input.checked = member.uid === appState.uid;
    input.disabled = member.uid === appState.uid;
    const name = makeElement("span", "", member.displayName || member.uid);
    label.append(input, name);
    container.append(label);
  }
}

async function renderBandOperations(card, band, membership, isTeacher) {
  const canManage = membership?.role === "master" || isTeacher;
  const section = makeElement("section", "band-operations");
  section.append(makeElement("h4", "", "機材カルテ・トラブル"));

  let equipment = [];
  try {
    equipment = await listBandEquipment(band.id);
  } catch (error) {
    section.append(makeElement("small", "", "機材一覧を読み込めません: " + (error?.message || error)));
  }

  section.append(makeElement("strong", "", "機材カルテ"));
  if (canManage) {
    const form = makeElement("form", "band-equipment-form");
    const inputs = {};
    const fields = [
      ["name", "機材名", 120, true, "input"],
      ["category", "分類（PA / 楽器など）", 60, true, "input"],
      ["manufacturer", "メーカー", 80, false, "input"],
      ["model", "型番", 80, false, "input"],
      ["location", "保管場所", 120, false, "input"],
      ["notes", "メモ", 1000, false, "textarea"]
    ];
    for (const [name, placeholder, max, required, tag] of fields) {
      const input = document.createElement(tag);
      input.name = name;
      input.maxLength = max;
      input.placeholder = placeholder;
      input.setAttribute("aria-label", placeholder);
      input.required = required;
      if (tag === "textarea") input.rows = 2;
      inputs[name] = input;
      form.append(input);
    }
    const submit = makeElement("button", "", "機材を追加");
    submit.type = "submit";
    form.append(submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        await createBandEquipment(band.id, Object.fromEntries(fields.map(([name]) => [name, inputs[name].value])));
        setStatus("機材カルテに追加しました。");
        await refreshBands();
      } catch (error) {
        setStatus("機材を追加できませんでした: " + (error?.message || error));
        submit.disabled = false;
      }
    });
    section.append(form);
  }
  if (!equipment.length) section.append(makeElement("small", "", "機材はまだ登録されていません。"));
  for (const item of equipment) {
    const row = makeElement("article", "equipment-row");
    const detail = makeElement("small", "", [
      item.category, item.manufacturer, item.model,
      item.location, item.notes, equipmentStatusLabels[item.status] || item.status
    ].filter(Boolean).join(" / "));
    row.append(makeElement("strong", "", item.name), detail);

    if (canManage) {
      const select = makeSelect(Object.entries(equipmentStatusLabels), item.status, item.name + " の状態");
      select.addEventListener("change", async () => {
        select.disabled = true;
        try {
          await updateBandEquipmentStatus(band.id, item.id, select.value);
          setStatus("機材状態を更新しました。");
          await refreshBands();
        } catch (error) {
          setStatus("機材状態を更新できませんでした: " + (error?.message || error));
          select.value = item.status;
          select.disabled = false;
        }
      });
      row.append(select);
    }

    if (membership?.status === "active") {
      const proposalForm = makeElement("form", "equipment-correction-form");
      const fieldSelect = makeSelect(
        Object.entries(equipmentCorrectionFieldLabels),
        "location",
        item.name + " の修正項目"
      );
      const valueSlot = makeElement("div", "equipment-correction-value");
      let valueControl;
      const renderValueControl = () => {
        valueSlot.replaceChildren();
        const field = fieldSelect.value;
        if (field === "status") {
          valueControl = makeSelect(
            Object.entries(equipmentStatusLabels),
            item.status,
            "変更後の機材状態"
          );
        } else if (field === "notes") {
          valueControl = document.createElement("textarea");
          valueControl.rows = 2;
          valueControl.maxLength = equipmentCorrectionFieldLimits[field];
          valueControl.value = item[field] || "";
          valueControl.placeholder = "修正後のメモ（空欄で消去）";
          valueControl.setAttribute("aria-label", "修正後のメモ");
        } else {
          valueControl = document.createElement("input");
          valueControl.maxLength = equipmentCorrectionFieldLimits[field];
          valueControl.value = item[field] || "";
          valueControl.placeholder = "修正後の" + equipmentCorrectionFieldLabels[field];
          valueControl.setAttribute("aria-label", valueControl.placeholder);
          valueControl.required = field === "name" || field === "category";
        }
        valueSlot.append(valueControl);
      };
      fieldSelect.addEventListener("change", renderValueControl);
      renderValueControl();

      const commentInput = document.createElement("textarea");
      commentInput.rows = 2;
      commentInput.maxLength = 1000;
      commentInput.placeholder = "修正理由・根拠（任意）";
      commentInput.setAttribute("aria-label", "修正理由・根拠");
      const submit = makeElement("button", "", "修正案を提出");
      submit.type = "submit";
      proposalForm.append(fieldSelect, valueSlot, commentInput, submit);
      proposalForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
          await submitEquipmentCorrectionProposal(
            band.id, item.id, { [fieldSelect.value]: valueControl.value }, commentInput.value
          );
          setStatus("機材の修正案を責任者へ提出しました。");
          await refreshBands();
        } catch (error) {
          setStatus("修正案を提出できませんでした: " + (error?.message || error));
          submit.disabled = false;
        }
      });
      row.append(proposalForm);
    }
    section.append(row);
  }

  if (canManage) {
    const proposalSection = makeElement("section", "equipment-proposal-review");
    proposalSection.append(makeElement("strong", "", "機材修正案（確認待ち）"));
    try {
      const proposals = await listBandEquipmentCorrectionProposals(band.id);
      if (!proposals.length) {
        proposalSection.append(makeElement("small", "", "確認待ちの修正案はありません。"));
      }
      for (const proposal of proposals) {
        const target = equipment.find((item) => item.id === proposal.equipmentId);
        const proposalRow = makeElement("article", "equipment-proposal-row");
        const proposed = Object.entries(proposal.changes || {}).map(([field, value]) => {
          const display = field === "status"
            ? (equipmentStatusLabels[value] || value)
            : value || "（空欄）";
          return equipmentCorrectionFieldLabels[field] + " → " + display;
        }).join(" / ");
        proposalRow.append(
          makeElement("strong", "", target?.name || "機材情報の修正案"),
          makeElement("small", "", proposed),
          makeElement("small", "", "提出者: " + (proposal.proposedByUid || "不明"))
        );
        if (proposal.comment) proposalRow.append(makeElement("p", "", proposal.comment));
        const actions = makeElement("div", "equipment-proposal-actions");
        for (const [decision, label] of [["approved", "採用"], ["rejected", "却下"]]) {
          const button = makeElement("button", "secondary", label);
          button.type = "button";
          button.addEventListener("click", async () => {
            button.disabled = true;
            try {
              await reviewEquipmentCorrectionProposal(band.id, proposal.id, decision);
              setStatus(decision === "approved" ? "修正案を採用し、機材カルテを更新しました。" : "修正案を却下しました。");
              await refreshBands();
            } catch (error) {
              setStatus("修正案を処理できませんでした: " + (error?.message || error));
              button.disabled = false;
            }
          });
          actions.append(button);
        }
        proposalRow.append(actions);
        proposalSection.append(proposalRow);
      }
    } catch (error) {
      proposalSection.append(makeElement("small", "", "修正案を読み込めません: " + (error?.message || error)));
    }
    section.append(proposalSection);
  }

  section.append(makeElement("strong", "", "トラブル記録"));
  const reportForm = makeElement("form", "band-trouble-form");
  const titleInput = document.createElement("input");
  titleInput.name = "title";
  titleInput.maxLength = 120;
  titleInput.placeholder = "トラブルの件名";
  titleInput.setAttribute("aria-label", "トラブルの件名");
  titleInput.required = true;
  const descriptionInput = document.createElement("textarea");
  descriptionInput.name = "description";
  descriptionInput.maxLength = 4000;
  descriptionInput.rows = 2;
  descriptionInput.placeholder = "発生状況・確認したこと";
  descriptionInput.setAttribute("aria-label", "発生状況・確認したこと");
  descriptionInput.required = true;
  const equipmentSelect = document.createElement("select");
  equipmentSelect.name = "equipmentId";
  equipmentSelect.setAttribute("aria-label", "関連機材");
  equipmentSelect.append(new Option("関連機材なし / 未特定", ""));
  for (const item of equipment) equipmentSelect.append(new Option(item.name, item.id));
  const prioritySelect = makeSelect(
    [["P3", "P3 通常"], ["P2", "P2 注意"], ["P1", "P1 重要"], ["P0", "P0 緊急"]],
    "P2", "トラブルの重要度"
  );
  const reportButton = makeElement("button", "", "トラブルを報告");
  reportButton.type = "submit";
  reportForm.append(titleInput, descriptionInput, equipmentSelect, prioritySelect, reportButton);
  reportForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    reportButton.disabled = true;
    try {
      await reportBandTrouble(band.id, {
        title: titleInput.value,
        description: descriptionInput.value,
        equipmentId: equipmentSelect.value,
        priority: prioritySelect.value
      });
      setStatus("トラブルを記録しました。現場復旧と原因調査は別々に管理します。");
      await refreshBands();
    } catch (error) {
      setStatus("トラブルを記録できませんでした: " + (error?.message || error));
      reportButton.disabled = false;
    }
  });
  section.append(reportForm);

  try {
    const troubles = await listBandTroubles(band.id);
    if (!troubles.length) section.append(makeElement("small", "", "トラブル記録はありません。"));
    for (const trouble of troubles) {
      const row = makeElement("article", "trouble-row");
      row.append(
        makeElement("strong", "", "[" + trouble.priority + "] " + trouble.title),
        makeElement("p", "", trouble.description),
        makeElement("small", "", "現場: " + (fieldStatusLabels[trouble.fieldStatus] || trouble.fieldStatus)),
        makeElement("small", "", "原因調査: " + (investigationStatusLabels[trouble.investigationStatus] || trouble.investigationStatus))
      );
      if (canManage) {
        const controls = makeElement("div", "trouble-controls");
        const fieldSelect = makeSelect(Object.entries(fieldStatusLabels), trouble.fieldStatus, "現場復旧状態");
        const investigationSelect = makeSelect(Object.entries(investigationStatusLabels), trouble.investigationStatus, "原因調査状態");
        const noteInput = document.createElement("textarea");
        noteInput.maxLength = 1000;
        noteInput.rows = 2;
        noteInput.placeholder = "対応メモ（任意・履歴に残ります）";
        noteInput.setAttribute("aria-label", "対応メモ");
        const updateButton = makeElement("button", "", "状態と対応メモを記録");
        updateButton.type = "button";
        updateButton.addEventListener("click", async () => {
          updateButton.disabled = true;
          try {
            await updateBandTroubleStatuses(
              band.id, trouble.id, fieldSelect.value, investigationSelect.value, noteInput.value
            );
            setStatus("現場復旧・原因調査・対応メモを履歴へ追記しました。");
            await refreshBands();
          } catch (error) {
            setStatus("状態を保存できませんでした: " + (error?.message || error));
            updateButton.disabled = false;
          }
        });
        controls.append(fieldSelect, investigationSelect, noteInput, updateButton);
        row.append(controls);
      }
      try {
        const updates = await listBandTroubleUpdates(band.id, trouble.id);
        const history = makeElement("details", "trouble-history");
        history.append(makeElement("summary", "", "対応履歴 (" + updates.length + ")"));
        const actionLabels = { reported: "報告", status_change: "状態変更" };
        for (const update of updates) {
          const entry = makeElement("div", "trouble-history-entry");
          const date = update.createdAt?.toDate ? update.createdAt.toDate() : new Date(update.createdAt);
          const previous = update.action === "status_change"
            ? "現場: " + (fieldStatusLabels[update.previousFieldStatus] || update.previousFieldStatus) +
              " → " + (fieldStatusLabels[update.fieldStatus] || update.fieldStatus) +
              " / 調査: " + (investigationStatusLabels[update.previousInvestigationStatus] || update.previousInvestigationStatus) +
              " → " + (investigationStatusLabels[update.investigationStatus] || update.investigationStatus)
            : "現場: 未復旧 / 調査: 未着手";
          entry.append(
            makeElement("small", "", (actionLabels[update.action] || "記録") + " / " + date.toLocaleString("ja-JP") + " / " + update.actorUid),
            makeElement("small", "", previous)
          );
          if (update.note) entry.append(makeElement("p", "", update.note));
          history.append(entry);
        }
        row.append(history);
      } catch (error) {
        row.append(makeElement("small", "", "対応履歴を読み込めません: " + (error?.message || error)));
      }
      section.append(row);
    }
  } catch (error) {
    section.append(makeElement("small", "", "トラブル記録を読み込めません: " + (error?.message || error)));
  }
  section.append(makeElement("strong", "", "バンド共有知識"));
  if (canManage) {
    const knowledgeForm = makeElement("form", "band-knowledge-form");
    const knowledgeTitle = document.createElement("input");
    knowledgeTitle.maxLength = 120;
    knowledgeTitle.placeholder = "知識タイトル";
    knowledgeTitle.setAttribute("aria-label", "知識タイトル");
    knowledgeTitle.required = true;
    const knowledgeDetails = document.createElement("textarea");
    knowledgeDetails.maxLength = 4000;
    knowledgeDetails.rows = 3;
    knowledgeDetails.placeholder = "手順・注意点・引き継ぎ内容";
    knowledgeDetails.setAttribute("aria-label", "知識の内容");
    knowledgeDetails.required = true;
    const knowledgeTags = document.createElement("input");
    knowledgeTags.maxLength = 320;
    knowledgeTags.placeholder = "タグ（カンマ区切り）";
    knowledgeTags.setAttribute("aria-label", "知識タグ");
    const knowledgeSource = document.createElement("input");
    knowledgeSource.maxLength = 500;
    knowledgeSource.placeholder = "出典・確認者";
    knowledgeSource.setAttribute("aria-label", "出典・確認者");
    knowledgeSource.required = true;
    const knowledgeCertainty = makeSelect(
      [["confirmed", "確認済み"], ["historical", "過去の情報"], ["inferred", "推定"], ["unverified", "未確認"]],
      "confirmed", "知識の確度"
    );
    const knowledgeValidity = makeSelect(
      [["current", "現在有効"], ["historical", "過去のみ"], ["both", "現在・過去"]],
      "current", "知識の有効期間"
    );
    const saveKnowledge = makeElement("button", "", "共有知識を追記");
    saveKnowledge.type = "submit";
    knowledgeForm.append(knowledgeTitle, knowledgeDetails, knowledgeTags, knowledgeSource, knowledgeCertainty, knowledgeValidity, saveKnowledge);
    knowledgeForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      saveKnowledge.disabled = true;
      try {
        await createBandKnowledge(band.id, {
          title: knowledgeTitle.value,
          details: knowledgeDetails.value,
          tags: knowledgeTags.value.split(",").map((tag) => tag.trim()).filter(Boolean),
          source: knowledgeSource.value,
          certainty: knowledgeCertainty.value,
          validity: knowledgeValidity.value
        });
        setStatus("バンド共有知識を追記しました。既存記録は変更していません。");
        await refreshBands();
      } catch (error) {
        setStatus("共有知識を保存できませんでした: " + (error?.message || error));
        saveKnowledge.disabled = false;
      }
    });
    section.append(knowledgeForm);
  }
  try {
    const knowledge = await listBandKnowledge(band.id);
    if (!knowledge.length) section.append(makeElement("small", "", "バンド共有知識はまだありません。"));
    const certaintyNames = { confirmed: "確認済み", historical: "過去の情報", inferred: "推定", unverified: "未確認" };
    const validityNames = { current: "現在有効", historical: "過去のみ", both: "現在・過去" };
    for (const record of knowledge) {
      const knowledgeCard = makeElement("article", "band-knowledge-row");
      knowledgeCard.append(
        makeElement("strong", "", record.title),
        makeElement("p", "", record.details),
        makeElement("small", "", [
          Array.isArray(record.tags) ? record.tags.join(", ") : "",
          certaintyNames[record.certainty] || "確度不明",
          validityNames[record.validity] || "期間不明",
          "出典: " + (record.source || "記録なし")
        ].filter(Boolean).join(" / "))
      );
      section.append(knowledgeCard);
    }
  } catch (error) {
    section.append(makeElement("small", "", "バンド共有知識を読み込めません: " + (error?.message || error)));
  }

  section.append(makeElement("strong", "", "バンド共有PDF資料"));
  section.append(makeElement(
    "p",
    "hint",
    "バンド共有PDFは一時停止中です。以前の文字抽出だけの方式は図・表・配線図を落とすため採用しません。ページ画像を保った原本共有の保存先と、利用条件を満たす視覚理解方式を確認できるまで、共有PDFを登録できないようにしています。"
  ));

  section.append(makeElement("strong", "", "活動履歴・部史"));
  if (canManage) {
    const eventForm = makeElement("form", "band-event-form");
    const eventType = makeSelect(
      [["live", "ライブ"], ["rehearsal", "練習"], ["meeting", "ミーティング"], ["recording", "録音・制作"], ["other", "その他"]],
      "live", "イベント種別"
    );
    const eventTitle = document.createElement("input");
    eventTitle.maxLength = 120;
    eventTitle.placeholder = "イベント名";
    eventTitle.setAttribute("aria-label", "イベント名");
    eventTitle.required = true;
    const occurredAt = document.createElement("input");
    occurredAt.type = "datetime-local";
    occurredAt.setAttribute("aria-label", "開催日時");
    occurredAt.required = true;
    const location = document.createElement("input");
    location.maxLength = 200;
    location.placeholder = "場所";
    location.setAttribute("aria-label", "場所");
    const summary = document.createElement("textarea");
    summary.maxLength = 4000;
    summary.rows = 2;
    summary.placeholder = "概要・記録";
    summary.setAttribute("aria-label", "概要・記録");
    const source = document.createElement("input");
    source.maxLength = 500;
    source.placeholder = "出典・確認者";
    source.setAttribute("aria-label", "出典・確認者");
    source.required = true;
    const eventButton = makeElement("button", "", "活動記録を追加");
    eventButton.type = "submit";
    eventForm.append(eventType, eventTitle, occurredAt, location, summary, source, eventButton);
    eventForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      eventButton.disabled = true;
      try {
        await createBandEvent(band.id, {
          type: eventType.value,
          title: eventTitle.value,
          occurredAt: occurredAt.value,
          location: location.value,
          summary: summary.value,
          source: source.value
        });
        setStatus("活動履歴を追記しました。既存記録は変更できません。");
        await refreshBands();
      } catch (error) {
        setStatus("活動履歴を追加できませんでした: " + (error?.message || error));
        eventButton.disabled = false;
      }
    });
    section.append(eventForm);
  }
  const eventTypeLabels = { live: "ライブ", rehearsal: "練習", meeting: "ミーティング", recording: "録音・制作", other: "その他" };
  try {
    const events = await listBandEvents(band.id);
    if (!events.length) section.append(makeElement("small", "", "活動記録はまだありません。"));
    for (const record of events) {
      const eventCard = makeElement("article", "band-event-row");
      const date = record.occurredAt?.toDate ? record.occurredAt.toDate() : new Date(record.occurredAt);
      eventCard.append(
        makeElement("strong", "", "[" + (eventTypeLabels[record.type] || "活動") + "] " + record.title),
        makeElement("small", "", date.toLocaleString("ja-JP") + (record.location ? " / " + record.location : "")),
        makeElement("p", "", record.summary || ""),
        makeElement("small", "", "出典: " + (record.source || "記録なし"))
      );
      section.append(eventCard);
    }
  } catch (error) {
    section.append(makeElement("small", "", "活動履歴を読み込めません: " + (error?.message || error)));
  }
  card.append(section);
}

async function refreshPendingBandRequests() {
  const container = $("pending-band-requests");
  container.replaceChildren();
  try {
    const requests = await listPendingBandRequests();
    if (!requests.length) {
      container.append(makeElement("p", "hint", "承認待ちのバンド結成申請はありません。"));
      return;
    }
    for (const request of requests) {
      const card = makeElement("article", "request-card");
      card.append(
        makeElement("strong", "", request.name),
        makeElement("p", "", request.description || "説明なし"),
        makeElement("p", "", "結成メンバー: " + request.proposedMemberUids.join(", "))
      );
      const actions = makeElement("div", "request-actions");
      for (const decision of ["approved", "rejected"]) {
        const button = makeElement("button", decision === "approved" ? "approve" : "reject", decision === "approved" ? "承認して結成" : "却下");
        button.type = "button";
        button.addEventListener("click", async () => {
          const label = decision === "approved" ? "承認してバンドを作成" : "却下";
          if (!window.confirm(request.name + " を" + label + "しますか？")) return;
          button.disabled = true;
          try {
            const result = await reviewBandRequest({ requestId: request.id, decision });
            setStatus(decision === "approved" ? "バンドを作成しました。初代バンマスの決め方が未確定のため、加入受付は保留中です。" : "結成申請を却下しました。");
            if (result.bandId) await refreshBands();
            await refreshPendingBandRequests();
          } catch (error) {
            setStatus("バンド申請を処理できませんでした: " + (error?.message || error));
            button.disabled = false;
          }
        });
        actions.append(button);
      }
      card.append(actions);
      container.append(card);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "バンド申請を読み込めませんでした: " + (error?.message || error)));
  }
}

async function refreshBands() {
  try {
    await loadFoundingMemberOptions();
    const [myRequests, bands] = await Promise.all([listMyBandRequests(), listBands()]);
    const requestList = $("my-band-requests");
    requestList.replaceChildren();
    if (!myRequests.length) {
      requestList.append(makeElement("p", "hint", "結成申請はありません。"));
    } else {
      for (const request of myRequests) {
        const card = makeElement("article", "memory-card");
        card.append(
          makeElement("strong", "", request.name),
          makeElement("p", "", bandRequestStatusLabels[request.status] || request.status)
        );
        requestList.append(card);
      }
    }

    const bandList = $("band-list");
    bandList.replaceChildren();
    if (!bands.length) bandList.append(makeElement("p", "hint", "登録済みバンドはありません。"));
    for (const band of bands) {
      const membership = await getOwnBandMembership(band.id);
      const isTeacher = appState.canManageClub;
      const card = makeElement("article", "memory-card band-card");
      card.append(
        makeElement("strong", "", band.name || "名称未設定"),
        makeElement("p", "", band.masterUid ? "バンマス決定済み" : "バンマス決定待ち"),
        makeElement("small", "", membership?.status === "active"
          ? (membership.role === "master" ? "所属中 / バンマス" : "所属中 / メンバー")
          : (isTeacher ? "先生・管理者として閲覧中" : "未所属"))
      );

      let bandMembers = [];
      if (membership?.status === "active" || isTeacher) {
        try {
          bandMembers = await listBandMembers(band.id);
          const roster = makeElement("div", "band-roster");
          roster.append(makeElement("small", "", "所属メンバー (" + bandMembers.length + ")"));
          for (const bandMember of bandMembers) {
            const badge = bandMember.role === "master" ? " / バンマス" : "";
            roster.append(makeElement("small", "band-roster-member", (bandMember.displayName || bandMember.uid) + badge));
          }
          card.append(roster);
        } catch (error) {
          card.append(makeElement("small", "", "メンバー一覧を読み込めません: " + (error?.message || error)));
        }
      }

      const bandJoinPolicyReady = band.masterElectionStatus === "elected" &&
        typeof band.masterUid === "string" && band.masterUid.trim().length > 0;

      if (membership?.status === "active" && !bandJoinPolicyReady) {
        card.append(makeElement(
          "small",
          "hint",
          "初代バンマスの決め方は未確定のため、選出・投票機能はまだ有効化していません。"
        ));
      }else if ((!membership?.status || membership.status !== "active") && !isTeacher) {
        if (!bandJoinPolicyReady) {
          card.append(makeElement("small", "", "バンマスの決定方法が未確定のため、加入申請は現在受け付けていません。"));
        } else {
          const joinRequest = await getOwnBandJoinRequest(band.id);
          if (!joinRequest || joinRequest.status === "rejected") {
            const joinButton = makeElement("button", "", joinRequest ? "加入申請を再送信" : "このバンドへ加入申請");
            joinButton.type = "button";
            joinButton.addEventListener("click", async () => {
              joinButton.disabled = true;
              try {
                await submitBandJoinRequest(band.id);
                setStatus("バンドへの加入申請を送信しました。");
                await refreshBands();
              } catch (error) {
                setStatus("加入申請を送信できませんでした: " + (error?.message || error));
                joinButton.disabled = false;
              }
            });
            card.append(joinButton);
            if (joinRequest) card.append(makeElement("small", "", "前回の申請は却下されました。再申請できます。"));
          } else {
            card.append(makeElement("small", "", joinRequest.status === "pending" ? "加入申請中" : "所属済み"));
          }
        }
      }

      if (membership?.role === "master" || isTeacher) {
        const pending = makeElement("div", "band-pending-joins");
        pending.append(makeElement("small", "", "加入申請"));
        try {
          const requests = await listPendingBandJoinRequests(band.id);
          if (!requests.length) pending.append(makeElement("small", "", "承認待ちなし"));
          if (!bandJoinPolicyReady && requests.length) {
            pending.append(makeElement("small", "hint", "初代バンマスの決定が完了するまで、加入申請の承認は停止しています。却下のみ操作できます。"));
          }
          for (const request of requests) {
            const row = makeElement("div", "band-join-request");
            row.append(makeElement("small", "", request.userUid));
            for (const decision of (bandJoinPolicyReady ? ["approved", "rejected"] : ["rejected"])) {
              const button = makeElement("button", "", decision === "approved" ? "承認" : "却下");
              button.type = "button";
              button.addEventListener("click", async () => {
                button.disabled = true;
                try {
                  await reviewBandJoinRequest({ bandId: band.id, requestUid: request.userUid, decision });
                  setStatus("バンド加入申請を" + (decision === "approved" ? "承認" : "却下") + "しました。");
                  await refreshBands();
                } catch (error) {
                  setStatus("加入申請を処理できませんでした: " + (error?.message || error));
                  button.disabled = false;
                }
              });
              row.append(button);
            }
            pending.append(row);
          }
        } catch (error) {
          pending.append(makeElement("small", "", error?.message || "加入申請を読み込めません。"));
        }
        card.append(pending);
      }

      if (isTeacher && !bandJoinPolicyReady) {
        card.append(makeElement(
          "small",
          "hint",
          "初代バンマスの決定方法（選出権限・投票方式・承認者）は未確定です。決定後に機能を有効化します。"
        ));
      }

      if (membership?.status === "active" || isTeacher) {
        await renderBandOperations(card, band, membership, isTeacher);
      }
      bandList.append(card);
    }
  } catch (error) {
    setStatus("バンド情報を読み込めませんでした: " + (error?.message || error));
  }
}

/* Teacher / manager queue for club membership requests. */
async function loadPendingRequests() {
  const container = $("pending-requests");
  container.replaceChildren();
  try {
    const requests = await listPendingJoinRequests();
    if (!requests.length) {
      container.append(makeElement("p", "hint", "現在、承認待ちの申請はありません。"));
      return;
    }
    for (const request of requests) {
      const card = makeElement("article", "request-card");
      card.append(
        makeElement("strong", "", request.displayName || "表示名未設定"),
        makeElement("p", "", "UID: " + request.uid),
        makeElement("p", "", request.message || "申請メッセージなし")
      );
      const actions = makeElement("div", "request-actions");
      for (const decision of ["approved", "rejected"]) {
        const button = makeElement("button", decision === "approved" ? "approve" : "reject", decision === "approved" ? "承認" : "却下");
        button.type = "button";
        button.addEventListener("click", () => void handleReview(request.uid, decision));
        actions.append(button);
      }
      card.append(actions);
      container.append(card);
    }
  } catch (error) {
    container.append(makeElement("p", "hint", "申請一覧を読み込めませんでした: " + (error?.message || error)));
  }
}

async function handleReview(uid, decision) {
  const label = decision === "approved" ? "承認" : "却下";
  if (!window.confirm(uid + " の申請を" + label + "しますか？")) return;
  setStatus("申請を処理中...");
  try {
    await reviewJoinRequest({ uid, decision });
    setStatus("申請を" + label + "しました。");
    await loadPendingRequests();
  } catch (error) {
    setStatus("申請処理に失敗しました: " + (error?.message || error));
  }
}

/* Event wiring: these listeners intentionally live at module scope, not inside view helpers. */
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => showPanel(tab.dataset.panel));
});

document.querySelectorAll(".workspace-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    showWorkspaceView(tab.dataset.view);
    if (tab.dataset.view === "chat-view") { void refreshConversationList(); void refreshConversationArchives(); }
    if (tab.dataset.view === "home-view") void refreshNotifications();
    if (tab.dataset.view === "records-view") { void refreshMemoryList(); void refreshOwnPdfDocuments(); void refreshBackupVault(); }
    if (tab.dataset.view === "club-view") {
      void refreshClubKnowledge();
      void refreshClubHistory();
      void refreshAnnouncements();
      void refreshTimetable();
      void refreshBands();
      if (appState.canManageClub) void refreshPendingBandRequests();
    }
  });
});

document.querySelectorAll("form").forEach((form) => {
  form.querySelectorAll("button[type='submit']").forEach((button) => {
    button.dataset.idleLabel = button.textContent;
  });
});

$("login-panel").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  void runForm(form, (data) => signInAccount({
    email: data.get("email"), password: data.get("password")
  }), "ログインしました。");
});

$("legacy-login-panel").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  void runForm(form, async (data) => {
    const user = await signInLegacyAccount({
      passphrase: data.get("passphrase"),
      displayName: data.get("displayName")
    });
    form.reset();
    return user;
  }, "旧アカウントでログインしました。旧データは自動移行していません。");
});

$("register-panel").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  void runForm(form, (data) => registerAccount({
    displayName: data.get("displayName"),
    email: data.get("email"),
    password: data.get("password")
  }), "アカウントを作成しました。部活への参加申請を行ってください。");
});

$("reset-panel").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  void runForm(form, (data) => requestPasswordReset(data.get("email")), "再設定メールを送信しました。受信箱を確認してください。");
});

$("profile-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  void runForm(form, async (data) => {
    const name = String(data.get("displayName") || "").trim();
    const account = await getOwnAccountState();
    if (account.profile) await updateOwnDisplayName(name);
    else await ensureOwnProfile(appState.uid, name);
    await renderSignedInUser(appState.user);
  }, "プロフィールを保存しました。");
});

$("join-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  void runForm(form, (data) => submitClubJoinRequest(data.get("message") || ""), "参加申請を送信しました。先生の承認をお待ちください。");
});

$("refresh-requests").addEventListener("click", () => void loadPendingRequests());
$("logout-button").addEventListener("click", async () => {
  try {
    await signOutAccount();
    setStatus("ログアウトしました。");
  } catch (error) {
    setStatus(error?.message || "ログアウトに失敗しました。");
  }
});

$("new-conversation").addEventListener("click", async () => {
  if (!appState.hasActiveClubMembership) {
    setStatus("AI会話は軽音楽部への参加承認後に利用できます。");
    return;
  }
  try {
    const conversation = await createConversation({ mode: "auto" });
    await openConversation(conversation.id);
    void refreshConversationList();
    showWorkspaceView("chat-view");
    $("message-input").focus();
    setStatus("新しい会話を作成しました。");
  } catch (error) {
    setStatus("会話を作成できませんでした: " + (error?.message || error));
  }
});

async function retryPendingChatReply() {
  if (!appState.hasActiveClubMembership) {
    setStatus("AI返信の再試行は軽音楽部への参加承認後に利用できます。");
    return false;
  }
  const conversationId = appState.pendingReplyConversationId;
  const clientMessageId = appState.pendingReplyMessageId;
  const retryButton = $("retry-ai");
  if (!conversationId || !clientMessageId || !isRaimeiGatewayConfigured()) {
    setStatus("AI Gatewayの接続先が未設定です。");
    return false;
  }
  if (!appState.user || typeof appState.user.getIdToken !== "function") {
    setStatus("ログイン状態を確認できません。");
    return false;
  }

  retryButton.disabled = true;
  try {
    const result = await requestRaimeiChatReply({
      gatewayUrl: raimeiGateway.url,
      getIdToken: () => appState.user.getIdToken(),
      conversationId,
      clientMessageId,
      persona: appState.pendingReplyPersona || "auto"
    });

    // The Gateway saves the deterministic assistant document before
    // returning. Render its response locally instead of waiting for another
    // message query, conversation read and conversation-list query.
    if (appState.activeConversationId === conversationId) {
      upsertActiveMessage({
        id: "assistant_" + clientMessageId,
        role: "assistant",
        text: result.text,
        persona: result.persona,
        references: result.references
      });
      updateConversationListItem(conversationId);
    }

    if (appState.pendingReplyConversationId === conversationId &&
        appState.pendingReplyMessageId === clientMessageId) {
      appState.pendingReplyConversationId = null;
      appState.pendingReplyMessageId = null;
      appState.pendingReplyPersona = "auto";
    }
    if (appState.activeConversationId === conversationId) retryButton.hidden = true;
    setStatus((result.persona === "oto" ? "Oto" : "Light") + "の返信を保存しました。");
    return true;
  } catch (error) {
    retryButton.hidden = appState.activeConversationId !== conversationId;
    setStatus("AI返信を取得できませんでした。送信済みメッセージは保存されています。再試行できます。" +
      (error?.message ? " " + error.message : ""));
    return false;
  } finally {
    retryButton.disabled = false;
  }
}

$("retry-ai").addEventListener("click", () => {
  void retryPendingChatReply();
});

$("message-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!appState.hasActiveClubMembership) {
    setStatus("AI会話は軽音楽部への参加承認後に利用できます。");
    return;
  }
  const input = $("message-input");
  if (appState.pendingReplyMessageId) {
    setStatus("前のAI返信が未完了です。先に「AI返信を再試行」してください。モードはまだ変更していません。");
    return;
  }
  const command = parseModeCommand(input.value);
  if (command) {
    const button = event.currentTarget.querySelector("button[type='submit']");
    const nextMode = command === "oto" ? "oto" : "auto";
    button.disabled = true;
    try {
      if (appState.activeConversationId) {
        await updateConversationMode(appState.activeConversationId, nextMode);
      }
      appState.activeConversationMode = nextMode;
      appState.operationalOverride = nextMode === "oto" ? "oto" : null;
      input.value = "";
      refreshModeStatus();
      setStatus(command === "oto" ? "Otoを強制使用します。この会話の設定に保存しました。" : "通常の自動判断に戻しました。この会話の設定に保存しました。");
    } catch (error) {
      setStatus("応答モードを保存できませんでした。設定は変更していません。 " + (error?.message || error));
    } finally {
      button.disabled = !appState.activeConversationId;
    }
    return;
  }
  if (!appState.activeConversationId) {
    setStatus("先に新しい会話を作成してください。");
    return;
  }
  const button = event.currentTarget.querySelector("button[type='submit']");
  button.disabled = true;
  const conversationId = appState.activeConversationId;
  try {
    const savedMessage = await appendUserMessage(conversationId, input.value);
    input.value = "";
    if (appState.activeConversationId === conversationId) {
      upsertActiveMessage(savedMessage);
      $("chat-title").textContent = savedMessage.title || $("chat-title").textContent;
      updateConversationListItem(conversationId, savedMessage.title);
    }

    if (!isRaimeiGatewayConfigured()) {
      setStatus("メッセージを会話履歴に保存しました。AI Gatewayの接続先はまだ未設定です。");
      return;
    }

    appState.pendingReplyConversationId = conversationId;
    appState.pendingReplyMessageId = savedMessage.id;
    appState.pendingReplyPersona = appState.operationalOverride === "oto" ? "oto" : "auto";
    $("retry-ai").hidden = false;
    await retryPendingChatReply();
  } catch (error) {
    setStatus("メッセージを保存できませんでした: " + (error?.message || error));
  } finally {
    button.disabled = !appState.activeConversationId;
  }
});

$("local-ai-probe").addEventListener("click", async () => {
  const button = $("local-ai-probe");
  button.disabled = true;
  $("local-ai-load").disabled = true;
  $("local-ai-test").disabled = true;
  $("local-ai-status").textContent = "WebGPUと端末側の条件を確認中...";
  $("local-ai-output").textContent = "端末の対応状況を確認しています。";
  try {
    const capability = await inspectLocalAiCapability();
    appState.localAiCapability = capability;
    refreshLocalModelLoadControls();
    const features = capability.shaderF16 ? "shader-f16対応" : "shader-f16なし（広い精度のモデルを選択）";
    const buffer = capability.maxStorageBufferBindingSize
      ? " / 最大GPUストレージバッファ " + (capability.maxStorageBufferBindingSize / 1024 / 1024).toFixed(0) + "MB"
      : "";
    const isolated = capability.crossOriginIsolated ? " / COI有効" : " / COI無効";
    $("local-ai-status").textContent = capability.canAttemptLocalInference
      ? "WebGPUアダプターを確認。起動を試せます。 " + features + buffer + isolated
      : "この端末では現時点で起動できません。 " + capability.reasons.join(" ");
    refreshLocalModelLoadControls();
    $("local-ai-test").disabled = !isLocalAiModelLoaded();
    $("local-ai-unload").disabled = !isLocalAiModelLoaded();
    $("local-ai-output").textContent = capability.canAttemptLocalInference
      ? "対応状況の確認が完了しました。モデルの読み込みは別操作です。"
      : "WebGPU非対応またはブラウザ/端末側で利用できません。通常の会話機能には影響しません。";
  } catch (error) {
    $("local-ai-status").textContent = "端末確認に失敗しました: " + (error?.message || error);
  } finally {
    button.disabled = false;
  }
});

$("local-ai-load").addEventListener("click", async () => {
  if (isLocalVisionModelLoaded() || appState.localVisionLoading || appState.localAiLoading) {
    $("local-ai-status").textContent = "GPUメモリを節約するため、文章モデルと視覚モデルは同時に読み込めません。先に視覚モデルを解放してください。";
    return;
  }
  appState.localAiLoading = true;
  refreshLocalModelLoadControls();
  const button = $("local-ai-load");
  button.disabled = true;
  $("local-ai-probe").disabled = true;
  $("local-ai-test").disabled = true;
  $("local-ai-progress").hidden = false;
  $("local-ai-progress").value = 0;
  $("local-ai-status").textContent = "モデルの準備を開始します。初回は時間がかかる場合があります。";
  $("local-ai-output").textContent = "モデルファイルを取得・初期化しています。入力内容はまだ送信していません。";
  try {
    const loaded = await loadLocalAiModel((progress) => {
      if (Number.isFinite(progress.progress)) {
        $("local-ai-progress").value = Math.round(progress.progress * 100);
      }
      $("local-ai-status").textContent = progress.text || "モデルを読み込んでいます...";
    });
    $("local-ai-progress").value = 100;
    $("local-ai-status").textContent = "端末内モデルの準備完了: " + loaded.modelId;
    $("local-ai-output").textContent = "モデルはこのブラウザ内で動作します。固定の試験文だけを実行できます。";
    $("local-ai-test").disabled = false;
    $("local-ai-unload").disabled = false;
  } catch (error) {
    $("local-ai-status").textContent = "モデルを起動できませんでした: " + (error?.message || error);
    $("local-ai-output").textContent = "通常のチャット履歴やFirebaseへの書き込みは行っていません。";
    button.disabled = false;
  } finally {
    appState.localAiLoading = false;
    refreshLocalModelLoadControls();
    $("local-ai-probe").disabled = false;
  }
});

$("local-ai-test").addEventListener("click", async () => {
  const button = $("local-ai-test");
  button.disabled = true;
  $("local-ai-unload").disabled = true;
  $("local-ai-status").textContent = "固定の試験文を端末内モデルへ渡しています...";
  $("local-ai-output").textContent = "生成中...";
  try {
    const result = await runLocalAiTest();
    $("local-ai-status").textContent =
      "端末内生成完了 / " + result.elapsedMs + "ms / " + result.modelId;
    $("local-ai-output").textContent = result.text +
      "\n\n---\nこれはモデル動作確認用の試験出力です。正確性・安全性の評価前なので、通常チャットには接続していません。";
  } catch (error) {
    $("local-ai-status").textContent = "試験生成に失敗しました: " + (error?.message || error);
    $("local-ai-output").textContent = "Firebaseへの送信や会話履歴への保存は行っていません。";
  } finally {
    button.disabled = false;
    $("local-ai-unload").disabled = !isLocalAiModelLoaded();
  }
});

$("local-ai-unload").addEventListener("click", async () => {
  const button = $("local-ai-unload");
  button.disabled = true;
  $("local-ai-test").disabled = true;
  $("local-ai-status").textContent = "端末内モデルを解放しています...";
  try {
    await unloadLocalAiModel();
    refreshLocalModelLoadControls();
    $("local-ai-status").textContent = "モデルを解放しました。GPUメモリを戻し、保存済みのモデルデータはブラウザ内キャッシュに残します。";
    $("local-ai-output").textContent = "次回はモデルを再初期化します。キャッシュが残っていれば再ダウンロードせずに済む場合があります。";
    $("local-ai-progress").value = 0;
  } catch (error) {
    $("local-ai-status").textContent = "モデルを解放できませんでした: " + (error?.message || error);
    $("local-ai-test").disabled = !isLocalAiModelLoaded();
    button.disabled = !isLocalAiModelLoaded();
    refreshLocalModelLoadControls();
  }
});

$("local-vision-probe").addEventListener("click", async () => {
  const button = $("local-vision-probe");
  button.disabled = true;
  $("local-vision-load").disabled = true;
  $("local-vision-unload").disabled = true;
  $("local-vision-status").textContent = "WebGPUと視覚モデルの対応条件を確認中...";
  try {
    const capability = await inspectLocalVisionCapability();
    appState.localVisionCapability = capability;
    refreshLocalModelLoadControls();
    const buffer = capability.maxStorageBufferBindingSize
      ? " / 最大GPUストレージバッファ " +
        (capability.maxStorageBufferBindingSize / 1024 / 1024).toFixed(0) + "MB"
      : "";
    $("local-vision-status").textContent = capability.canAttemptLocalVision
      ? "WebGPU + shader-f16 を確認。視覚モデルの読み込みを試せます。" + buffer
      : "この端末では現時点で視覚モデルを起動できません。 " + capability.reasons.join(" ");
    refreshLocalModelLoadControls();
    $("local-vision-unload").disabled = !isLocalVisionModelLoaded();
    setLocalVisionPageButtons(isLocalVisionModelLoaded());
    $("local-vision-output").textContent = capability.canAttemptLocalVision
      ? "対応状況の確認が完了しました。モデルのダウンロードは別操作です。"
      : "WebGPUまたは必要なGPU機能がありません。PDFの原本表示には影響しません。";
  } catch (error) {
    $("local-vision-status").textContent = "端末確認に失敗しました: " + (error?.message || error);
  } finally {
    button.disabled = false;
  }
});

$("local-vision-load").addEventListener("click", async () => {
  if (isLocalAiModelLoaded() || appState.localAiLoading || appState.localVisionLoading) {
    $("local-vision-status").textContent = "GPUメモリを節約するため、文章モデルと視覚モデルは同時に読み込めません。先に文章モデルを解放してください。";
    return;
  }
  if (!appState.localVisionCapability?.canAttemptLocalVision) {
    $("local-vision-status").textContent = "先にこの端末の対応状況を確認してください。";
    return;
  }
  const confirmed = window.confirm(
    "初回は視覚モデルの重みを約770MBダウンロードします。\\n" +
    "ダウンロード先から取得するのはモデルデータだけです。PDFのページ画像は端末外へ送信しません。\\n" +
    "通信量と端末の空き容量を確認してから続行してください。ダウンロードしますか？"
  );
  if (!confirmed) return;
  appState.localVisionLoading = true;
  refreshLocalModelLoadControls();
  const button = $("local-vision-load");
  button.disabled = true;
  $("local-vision-probe").disabled = true;
  $("local-vision-unload").disabled = true;
  $("local-vision-progress").hidden = false;
  $("local-vision-progress").value = 0;
  setLocalVisionPageButtons(false);
  $("local-vision-status").textContent = "視覚モデルを取得しています...";
  $("local-vision-output").textContent = "初回ダウンロードとWebGPU初期化を行っています。PDF画像は処理していません。";
  try {
    const loaded = await loadLocalVisionModel((progress) => {
      if (Number.isFinite(progress.progress)) {
        $("local-vision-progress").value = Math.round(progress.progress);
      }
      $("local-vision-status").textContent = progress.text || "視覚モデルを準備しています...";
    });
    $("local-vision-progress").value = 100;
    $("local-vision-status").textContent = "端末内の視覚モデルを読み込みました: " + loaded.modelId;
    $("local-vision-output").textContent = "PDF一覧でページを開き、「このページを視覚確認」から個別に実行できます。結果は保存されません。";
    $("local-vision-unload").disabled = false;
    setLocalVisionPageButtons(true);
  } catch (error) {
    $("local-vision-status").textContent = "視覚モデルを読み込めませんでした: " + (error?.message || error);
    $("local-vision-output").textContent = "PDF原本は端末内に残っており、外部へ送信されていません。";
    button.disabled = false;
    setLocalVisionPageButtons(false);
  } finally {
    appState.localVisionLoading = false;
    refreshLocalModelLoadControls();
    $("local-vision-probe").disabled = false;
  }
});

$("local-vision-unload").addEventListener("click", async () => {
  if (!window.confirm("視覚モデルを解放してGPUメモリを戻しますか？保存済みのモデルキャッシュは残します。")) return;
  const button = $("local-vision-unload");
  button.disabled = true;
  setLocalVisionPageButtons(false);
  $("local-vision-status").textContent = "視覚モデルを解放しています...";
  try {
    await unloadLocalVisionModel();
    refreshLocalModelLoadControls();
    $("local-vision-status").textContent = "視覚モデルを解放しました。GPUメモリを戻しました。";
    $("local-vision-output").textContent = "モデルキャッシュはブラウザのストレージに残る場合があります。";
    $("local-vision-progress").value = 0;
  } catch (error) {
    $("local-vision-status").textContent = "モデルを解放できませんでした: " + (error?.message || error);
    $("local-vision-unload").disabled = !isLocalVisionModelLoaded();
    setLocalVisionPageButtons(isLocalVisionModelLoaded());
    refreshLocalModelLoadControls();
  }
});

$("personal-pdf-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type='submit']");
  const data = new FormData(form);
  const file = data.get("file");
  if (!file || !file.name) {
    setStatus("保存するPDFを選択してください。");
    return;
  }
  button.disabled = true;
  setStatus("PDFのページ数を確認しています。本文の文字抽出や外部送信は行いません...");
  try {
    const inspection = await inspectPdfFile(file);
    const title = String(data.get("title") || inspection.metadataTitle || file.name).trim();
    const storage = await getLocalPdfStorageStatus();
    const freeBytes = storage.estimate?.available;
    if (Number.isFinite(freeBytes) && freeBytes < file.size * 1.2) {
      throw new Error("端末内ストレージの空き容量が不足している可能性があります。不要な資料を整理してください。");
    }
    const confirmed = window.confirm(
      "PDF原本をこの端末のブラウザ内へ保存します。\n" +
      "資料名: " + title + "\nページ数: " + inspection.pageCount +
      "\nファイルサイズ: " + (file.size / 1024 / 1024).toFixed(2) + "MB" +
      "\n\n図・表・配線図・ページ配置を含む原本全体を保持します。文字だけへの変換はしません。\n" +
      "サーバー/Firebase/外部AIには送信しません。別端末には同期されず、サイトデータ削除などで消える可能性があります。\n" +
      "現段階ではAIによる図や表の自動解釈はまだ未実装です。保存しますか？"
    );
    if (!confirmed) {
      setStatus("PDFの端末内保存をキャンセルしました。");
      return;
    }
    await requestPersistentLocalStorage();
    await saveLocalPdfDocument({
      uid: appState.uid,
      file,
      title,
      source: data.get("source"),
      certainty: data.get("certainty"),
      validity: data.get("validity"),
      pageCount: inspection.pageCount
    });
    form.reset();
    await refreshOwnPdfDocuments();
    setStatus("PDF原本をこの端末へ保存しました。ページ全体を画像として確認できます。");
  } catch (error) {
    setStatus("PDFを保存できませんでした: " + (error?.message || error));
  } finally {
    button.disabled = false;
  }
});
$("refresh-personal-pdfs").addEventListener("click", () => void refreshOwnPdfDocuments());

$("personal-backup-create-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const passphrase = String(data.get("passphrase") || "");
  const confirmation = String(data.get("passphraseConfirm") || "");
  const destination = event.submitter?.value || "file";
  if (passphrase !== confirmation) {
    setStatus("パスフレーズの確認が一致しません。");
    return;
  }
  const button = event.submitter || form.querySelector("button[type='submit']");
  button.disabled = true;
  setStatus("個人データをまとめて暗号化しています...");
  try {
    const snapshot = await exportPersonalBackupSnapshot();
    const envelope = await encryptBackup(snapshot, passphrase);
    if (destination === "vault") {
      const saved = await saveEncryptedBackupToVault(envelope);
      setStatus("暗号化バックアップをFirestoreへ保存しました。保存内容は暗号化済みです（" + saved.chunkCount + "分割）。");
      await refreshBackupVault();
    } else {
      downloadBackupEnvelope(envelope);
      setStatus("暗号化バックアップファイルを作成しました。パスフレーズは別の場所に保管してください。");
    }
  } catch (error) {
    if (error?.message === "PERSONAL_BACKUP_OPERATION_ALREADY_RUNNING") {
      setStatus("別のバックアップ作成または復元がこのタブで進行中です。完了してから再試行してください。");
    } else if (error?.message === "BACKUP_SOURCE_CHANGED_DURING_EXPORT") {
      setStatus("バックアップ作成中に個人データが更新されたため、中止しました。編集が終わってから再試行してください。");
    } else {
      setStatus("バックアップを作成できませんでした: " + (error?.message || error));
    }
  } finally {
    button.disabled = false;
  }
});

$("personal-backup-restore-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const file = data.get("backupFile");
  const passphrase = String(data.get("passphrase") || "");
  const button = form.querySelector("button[type='submit']");
  if (!file || !file.name) {
    setStatus("バックアップファイルを選択してください。");
    return;
  }
  button.disabled = true;
  try {
    if (file.size > 16 * 1024 * 1024) throw new Error("バックアップファイルは16MB以下にしてください。");
    const envelope = JSON.parse(await file.text());
    const snapshot = await decryptBackup(envelope, passphrase);
    validatePersonalBackupSnapshot(snapshot, appState.uid);
    const confirmed = window.confirm(
      "このバックアップを現在のアカウントへ追加復元しますか？\n" +
      backupCounts(snapshot) +
      "\n\n既存データは上書きせず、重複する記憶/参照抑制/会話アーカイブはスキップします。PDF原本はバックアップ対象外です。"
    );
    if (!confirmed) return;
    const result = await restorePersonalBackupSnapshot(snapshot);
    form.reset();
    setStatus(backupRestoreSummary(result));
    await refreshBackupViewsAfterRestore(true);
  } catch (error) {
    setStatus(backupRestoreFailureMessage(error));
  } finally {
    button.disabled = false;
  }
});

$("refresh-backup-vault").addEventListener("click", () => void refreshBackupVault());

$("memory-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const data = new FormData(form);
    await createOwnMemory({
      category: data.get("category"),
      details: data.get("details"),
      source: data.get("source") || "本人が手動登録",
      sourceType: data.get("sourceType"),
      assertionType: data.get("assertionType"),
      certainty: data.get("certainty"),
      validity: data.get("validity"),
      memoryType: data.get("memoryType"),
      memoryPriority: Number(data.get("memoryPriority")),
      temporary: data.get("temporary") === "on"
    });
    form.reset();
    await refreshMemoryList();
    setStatus("個人記憶を保存しました。本人のアカウント内だけに保存されています。");
  } catch (error) {
    setStatus("個人記憶を保存できませんでした: " + (error?.message || error));
  } finally {
    button.disabled = false;
  }
});
$("refresh-memories").addEventListener("click", () => void refreshMemoryList());

$("club-knowledge-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const data = new FormData(form);
    const tags = String(data.get("tags") || "").split(",").map((tag) => tag.trim()).filter(Boolean);
    await createClubKnowledge({
      title: data.get("title"),
      details: data.get("details"),
      tags,
      source: data.get("source"),
      certainty: data.get("certainty"),
      validity: data.get("validity")
    });
    form.reset();
    await refreshClubKnowledge();
    setStatus("部活共有知識を追記しました。既存記録は変更していません。");
  } catch (error) {
    setStatus("共有知識を保存できませんでした: " + (error?.message || error));
  } finally {
    button.disabled = false;
  }
});
$("refresh-club-knowledge").addEventListener("click", () => void refreshClubKnowledge());
$("refresh-club-history").addEventListener("click", () => void refreshClubHistory());

$("announcement-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const data = new FormData(form);
    await createAnnouncement({
      title: data.get("title"),
      body: data.get("body"),
      priority: data.get("priority")
    });
    form.reset();
    await refreshAnnouncements();
    setStatus("部活のお知らせを投稿しました。");
  } catch (error) {
    setStatus("お知らせを投稿できませんでした: " + (error?.message || error));
  } finally {
    button.disabled = false;
  }
});
$("refresh-announcements").addEventListener("click", () => void refreshAnnouncements());

$("refresh-notifications").addEventListener("click", () => void refreshNotifications());

$("band-request-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const data = new FormData(form);
    const proposedMemberUids = [...form.querySelectorAll('input[name="foundingMember"]:checked')].map((input) => input.value);
    if (!proposedMemberUids.includes(appState.uid)) proposedMemberUids.push(appState.uid);
    await submitBandRequest({
      name: data.get("name"),
      description: data.get("description"),
      proposedMemberUids
    });
    form.reset();
    await refreshBands();
    setStatus("バンド結成申請を先生へ送信しました。");
  } catch (error) {
    setStatus("バンド結成申請を送信できませんでした: " + (error?.message || error));
  } finally {
    button.disabled = false;
  }
});
$("refresh-bands").addEventListener("click", () => void refreshBands());

async function renderSignedInUser(user) {
  const presentationLoadToken = ++appState.presentationLoadToken;
  appState.hasActiveClubMembership = false;
  appState.assistantPresentations = Object.create(null);
  setChatEnabled(false);
  if (appState.uid && appState.uid !== user.uid) {
    appState.activeConversationId = null;
    appState.activeMessages = [];
    $("message-list").replaceChildren();
    appState.pendingReplyConversationId = null;
    appState.pendingReplyMessageId = null;
    appState.pendingReplyPersona = "auto";
    $("retry-ai").hidden = true;
  }
  appState.user = user;
  appState.uid = user.uid;
  authArea.hidden = true;
  accountArea.hidden = false;
  setStatus("アカウント情報を確認中...");
  try {
    let account = await getOwnAccountState();
    if (!account.profile && user.displayName) {
      await ensureOwnProfile(user.uid, user.displayName);
      account = await getOwnAccountState();
    }
    $("account-summary").textContent = account.profile?.displayName
      ? account.profile.displayName + " さん"
      : "プロフィール未登録";
    $("profile-form").hidden = false;
    $("profile-form").elements.namedItem("displayName").value = account.profile?.displayName || "";

    const membership = account.membership;
    appState.hasActiveClubMembership = canUseAiChat({ membershipStatus: membership?.status || null });
    appState.assistantPresentations = Object.create(null);
    if (appState.hasActiveClubMembership && firebaseConfigured) {
      // Avatar metadata is decorative, not a prerequisite for text chat.
      // Load it in the background so account/workspace startup never waits
      // for these optional reads.
      void loadLegacyAvatarPresentations({
        hasActiveClubMembership: true,
        readMetadata: async (personaId) =>
          getDoc(doc(db, "light_avatar_files", personaId))
      }).then((presentations) => {
        if (appState.presentationLoadToken !== presentationLoadToken ||
            appState.uid !== user.uid ||
            !appState.hasActiveClubMembership) return;
        appState.assistantPresentations = presentations;
        if (appState.activeMessages.length) renderMessages(appState.activeMessages);
      }).catch(() => {});
    }
    const access = getWorkspaceAccess({
      hasProfile: Boolean(account.profile),
      membershipStatus: membership?.status || null
    });
    const workspace = $("workspace");
    workspace.hidden = !access.personalWorkspace;
    document.querySelector('.workspace-tab[data-view="club-view"]').hidden = !access.clubWorkspace;
    appState.canManageClub = Boolean(account.isSystemAdmin || account.isClubManager);

    if (!account.profile) {
      $("membership-state").textContent = "参加申請の前にプロフィールを登録してください。";
      $("join-form").hidden = true;
    } else if (membership?.status === "active") {
      $("membership-state").textContent = "軽音楽部への参加が承認されています。";
      $("join-form").hidden = true;
    } else if (account.joinRequest?.status === "pending") {
      $("membership-state").textContent = "参加申請は承認待ちです。";
      $("join-form").hidden = true;
    } else if (account.joinRequest?.status === "rejected") {
      $("membership-state").textContent = "前回の申請は承認されませんでした。内容を見直して再申請できます。";
      $("join-form").hidden = false;
    } else {
      $("membership-state").textContent = "軽音楽部への参加申請が必要です。";
      $("join-form").hidden = false;
    }

    $("role-state").textContent = account.isSystemAdmin
      ? "システム管理者権限を確認しました。"
      : account.isClubManager
        ? "部活管理者権限を確認しました。"
        : "一般アカウント";
    $("club-knowledge-form").hidden = !appState.canManageClub;
    $("announcement-form").hidden = !appState.canManageClub;
    $("band-request-admin").hidden = !appState.canManageClub;
    $("admin-area").hidden = !appState.canManageClub;
    $("workspace-welcome").textContent = (account.profile?.displayName || "RAIMEI") + " さん";

    if (membership?.status === "active") {
      setChatEnabled(false);
      refreshModeStatus();
      // The workspace opens on Home. Each other tab already loads its own
      // data when selected, so avoid fetching every section during sign-in.
      void refreshNotifications();
      if (appState.canManageClub) void loadPendingRequests();
    } else {
      appState.activeConversationId = null;
      appState.activeMessages = [];
      $("message-list").replaceChildren();
      $("chat-title").textContent = "会話を選択してください";
      setChatEnabled(false);
      $("club-knowledge-list").replaceChildren();
      $("club-history-list").replaceChildren();
      $("announcement-list").replaceChildren();
      $("timetable-list").replaceChildren();
      $("band-list").replaceChildren();
      if (access.personalWorkspace) {
        // Keep the initial Home view light; personal records load on demand
        // when the corresponding workspace tab is opened.
        void refreshNotifications();
      } else {
        $("conversation-list").replaceChildren();
        $("notification-list").replaceChildren();
        $("memory-list").replaceChildren();
        $("personal-pdf-list").replaceChildren();
      }
    }
    setStatus("認証済み");
  } catch (error) {
    setStatus("アカウント情報の読み込みに失敗しました: " + (error?.message || error));
  }
}

if (!firebaseConfigured) {
  configWarning.hidden = false;
  authArea.hidden = true;
  setStatus("Firebase未設定。既存FirebaseプロジェクトのWebアプリ設定を確認してください。");
} else {
  authArea.hidden = false;
  showPanel("login-panel");
  observeAuth((user) => {
    if (user) {
      void renderSignedInUser(user);
      return;
    }
    appState.user = null;
    appState.uid = "";
    appState.presentationLoadToken += 1;
    appState.assistantPresentations = Object.create(null);
    appState.canManageClub = false;
    appState.hasActiveClubMembership = false;
    appState.activeConversationId = null;
    appState.activeMessages = [];
    appState.operationalOverride = null;
    appState.pendingReplyConversationId = null;
    appState.pendingReplyMessageId = null;
    appState.pendingReplyPersona = "auto";
    $("retry-ai").hidden = true;
    accountArea.hidden = true;
    authArea.hidden = false;
    $("workspace").hidden = true;
    document.querySelector('.workspace-tab[data-view="club-view"]').hidden = true;
    $("conversation-list").replaceChildren();
    $("message-list").replaceChildren();
    $("chat-title").textContent = "会話を選択してください";
    $("memory-list").replaceChildren();
    $("personal-pdf-list").replaceChildren();
    $("backup-vault-list").replaceChildren();
    $("conversation-archive-list").replaceChildren();
    $("notification-list").replaceChildren();
    setChatEnabled(false);
    showPanel("login-panel");
    setStatus("ログインまたは新規登録してください。");
  });
}
