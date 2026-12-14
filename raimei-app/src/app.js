import { firebaseConfigured } from "./firebase.js";
import {
  ensureOwnProfile,
  getOwnAccountState,
  observeAuth,
  registerAccount,
  requestPasswordReset,
  signInAccount,
  signOutAccount,
  submitClubJoinRequest,
  updateOwnDisplayName
} from "./auth.js";
import { listPendingJoinRequests, reviewJoinRequest } from "./club-admin.js";
import {
  appendUserMessage,
  createConversation,
  getConversation,
  listConversations,
  listMessages,
  updateConversationMode
} from "./conversations.js";

const $ = (id) => document.getElementById(id);
const status = $("system-status");
const configWarning = $("config-warning");
const authArea = $("auth-area");
const accountArea = $("account-area");

function setStatus(message) {
  status.textContent = message;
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

document.querySelectorAll(".workspace-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    showWorkspaceView(tab.dataset.view);
    if (tab.dataset.view === "chat-view") void refreshConversationList();
  });
});

function setBusy(form, busy) {
  form.querySelectorAll("button").forEach((button) => {
    button.disabled = busy;
    button.textContent = busy ? "処理中..." : button.dataset.idleLabel || button.textContent;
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

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => showPanel(tab.dataset.panel));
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
    email: data.get("email"),
    password: data.get("password")
  }), "ログインしました。");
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
    const state = await getOwnAccountState();
    if (state.profile) await updateOwnDisplayName(name);
    else await ensureOwnProfile(authUserUid, name);
    await renderSignedInUser(currentAuthUser);
  }, "プロフィールを保存しました。");
});

$("join-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  void runForm(form, (data) => submitClubJoinRequest(data.get("message") || ""), "参加申請を送信しました。先生の承認をお待ちください。");
});

async function loadPendingRequests() {
  const container = $("pending-requests");
  container.replaceChildren();
  container.textContent = "申請を読み込み中...";
  try {
    const requests = await listPendingJoinRequests();
    container.replaceChildren();
    if (!requests.length) {
      container.textContent = "現在、承認待ちの申請はありません。";
      return;
    }
    for (const request of requests) {
      const card = document.createElement("article");
      card.className = "request-card";
      const name = document.createElement("strong");
      name.textContent = request.displayName || "表示名未設定";
      const uid = document.createElement("p");
      uid.textContent = "UID: " + request.uid;
      const message = document.createElement("p");
      message.textContent = request.message || "申請メッセージなし";
      const actions = document.createElement("div");
      actions.className = "request-actions";
      const approve = document.createElement("button");
      approve.type = "button";
      approve.className = "approve";
      approve.textContent = "承認";
      approve.addEventListener("click", () => void handleReview(request.uid, "approved"));
      const reject = document.createElement("button");
      reject.type = "button";
      reject.className = "reject";
      reject.textContent = "却下";
      reject.addEventListener("click", () => void handleReview(request.uid, "rejected"));
      actions.append(approve, reject);
      card.append(name, uid, message, actions);
      container.append(card);
    }
  } catch (error) {
    container.textContent = "申請一覧を読み込めませんでした: " + (error?.message || error);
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

$("refresh-requests").addEventListener("click", () => void loadPendingRequests());

$("logout-button").addEventListener("click", async () => {
  try {
    await signOutAccount();
    setStatus("ログアウトしました。");
  } catch (error) {
    setStatus(error?.message || "ログアウトに失敗しました。");
  }
});

let currentAuthUser = null;
let authUserUid = "";

async function renderSignedInUser(user) {
  currentAuthUser = user;
  authUserUid = user.uid;
  authArea.hidden = true;
  accountArea.hidden = false;
  setStatus("アカウント情報を確認中...");
  try {
    const state = await getOwnAccountState();
    if (!state.profile) {
      const name = user.displayName || "";
      if (name) await ensureOwnProfile(user.uid, name);
    }
    const freshState = await getOwnAccountState();
    $("account-summary").textContent = freshState.profile?.displayName
      ? freshState.profile.displayName + " さん"
      : "プロフィール未登録";
    $("profile-form").hidden = false;
    $("profile-form").elements.namedItem("displayName").value = freshState.profile?.displayName || "";
    const membership = freshState.membership;
    const workspace = $("workspace");
    workspace.hidden = membership?.status !== "active";
    if (membership?.status === "active") {
      setChatEnabled(false);
      await refreshConversationList();
    } else {
      activeConversationId = null;
      $("conversation-list").replaceChildren();
      $("message-list").replaceChildren();
      setChatEnabled(false);
    }
    $("workspace-welcome").textContent = (freshState.profile?.displayName || "RAIMEI") + " さん";
    const join = freshState.joinRequest;
    if (!freshState.profile) {
      $("membership-state").textContent = "参加申請の前にプロフィールを登録してください。";
      $("join-form").hidden = true;
    } else if (membership?.status === "active") {
      $("membership-state").textContent = "軽音楽部への参加が承認されています。";
      $("join-form").hidden = true;
    } else if (join?.status === "pending") {
      $("membership-state").textContent = "参加申請は承認待ちです。";
      $("join-form").hidden = true;
    } else if (join?.status === "rejected") {
      $("membership-state").textContent = "前回の申請は承認されませんでした。内容を見直して再申請できます。";
      $("join-form").hidden = false;
    } else {
      $("membership-state").textContent = "軽音楽部への参加申請が必要です。";
      $("join-form").hidden = false;
    }
    $("role-state").textContent = freshState.isSystemAdmin
      ? "システム管理者権限を確認しました。"
      : freshState.isClubManager
        ? "部活管理者権限を確認しました。"
        : "一般アカウント";
    const canManage = freshState.isSystemAdmin || freshState.isClubManager;
    $("admin-area").hidden = !canManage;
    if (canManage) await loadPendingRequests();
    setStatus("認証済み");
  } catch (error) {
    setStatus("アカウント情報の読み込みに失敗しました: " + (error?.message || error));
  }
}

if (!firebaseConfigured) {
  configWarning.hidden = false;
  setStatus("Firebase未設定。新規ProjectのWebアプリ設定が必要です。");
} else {
  authArea.hidden = false;
  showPanel("login-panel");
  observeAuth((user) => {
    if (user) void renderSignedInUser(user);
    else {
      accountArea.hidden = true;
      authArea.hidden = false;
      activeConversationId = null;
      $("conversation-list").replaceChildren();
      $("message-list").replaceChildren();
      $("chat-title").textContent = "会話を選択してください";
      setChatEnabled(false);
      setStatus("ログインまたは新規登録してください。");
    }
  });
}
