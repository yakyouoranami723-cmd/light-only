import { firebaseConfigured } from "./firebase.js";
import {
  ensureOwnProfile,
  getOwnAccountState,
  observeAuth,
  registerAccount,
  requestPasswordReset,
  signInAccount,
  signOutAccount,
  submitClubJoinRequest
} from "./auth.js";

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
    form.reset();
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

$("join-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  void runForm(form, (data) => submitClubJoinRequest(data.get("message") || ""), "参加申請を送信しました。先生の承認をお待ちください。");
});

$("logout-button").addEventListener("click", async () => {
  try {
    await signOutAccount();
    setStatus("ログアウトしました。");
  } catch (error) {
    setStatus(error?.message || "ログアウトに失敗しました。");
  }
});

async function renderSignedInUser(user) {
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
    const membership = freshState.membership;
    const join = freshState.joinRequest;
    if (membership?.status === "active") {
      $("membership-state").textContent = "軽音楽部への参加が承認されています。";
      $("join-form").hidden = true;
    } else if (join?.status === "pending") {
      $("membership-state").textContent = "参加申請は承認待ちです。";
      $("join-form").hidden = true;
    } else {
      $("membership-state").textContent = "軽音楽部への参加申請が必要です。";
      $("join-form").hidden = false;
    }
    $("role-state").textContent = freshState.isSystemAdmin
      ? "システム管理者権限を確認しました。"
      : freshState.isClubManager
        ? "部活管理者権限を確認しました。"
        : "一般アカウント";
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
      setStatus("ログインまたは新規登録してください。");
    }
  });
}
