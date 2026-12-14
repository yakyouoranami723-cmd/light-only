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
  listMessages
} from "./conversations.js";
import { createOwnMemory, listOwnMemories } from "./memories.js";
import { createClubKnowledge, listClubKnowledge } from "./club-knowledge.js";
import { createAnnouncement, listAnnouncements } from "./announcements.js";
import { createTimetableEntry, listTimetableEntries } from "./timetable.js";
import { listOwnNotifications, markNotificationCompleted, markNotificationRead } from "./notifications.js";
import { listActiveClubMembers, listBands, listMyBandRequests, listPendingBandRequests, reviewBandRequest, submitBandRequest, getOwnBandMembership, listBandMembers, getOwnBandVote, castBandmasterVote, listBandVotes, finalizeBandmasterElection, submitBandJoinRequest, getOwnBandJoinRequest, listPendingBandJoinRequests, reviewBandJoinRequest } from "./bands.js";
import { listBandEquipment, createBandEquipment, updateBandEquipmentStatus } from "./equipment.js";
import { listBandTroubles, reportBandTrouble, updateBandTroubleStatuses } from "./troubles.js";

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
  $("new-conversation").addEventListener("click", async () => {
  try {
    const conversation = await createConversation({ mode: "auto" });
    await openConversation(conversation.id);
    showWorkspaceView("chat-view");
    $("message-input").focus();
    setStatus("新しい会話を作成しました。");
  } catch (error) {
    setStatus("会話を作成できませんでした: " + (error?.message || error));
  }
});

$("message-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeConversationId) return setStatus("先に新しい会話を作成してください。");
  const input = $("message-input");
  const button = event.currentTarget.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    await appendUserMessage(activeConversationId, input.value);
    input.value = "";
    const [messages, conversation] = await Promise.all([
      listMessages(activeConversationId), getConversation(activeConversationId)
    ]);
    $("chat-title").textContent = conversation?.title || "新しい会話";
    renderMessages(messages);
    await refreshConversationList();
    setStatus("メッセージを会話履歴に保存しました。AIへの送信はまだ行っていません。");
  } catch (error) {
    setStatus("メッセージを保存できませんでした: " + (error?.message || error));
  } finally {
    button.disabled = !activeConversationId;
  }
});

$("timetable-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const data = new FormData(form);
    await createTimetableEntry({
      title: data.get("title"),
      startAt: data.get("startAt"),
      endAt: data.get("endAt"),
      location: data.get("location"),
      note: data.get("note")
    });
    form.reset();
    await refreshTimetable();
    setStatus("部活予定を登録しました。既存予定は上書きしていません。");
  } catch (error) {
    setStatus("予定を登録できませんでした: " + (error?.message || error));
  } finally {
    button.disabled = false;
  }
});
$("refresh-timetable").addEventListener("click", () => void refreshTimetable());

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
      certainty: data.get("certainty"),
      validity: data.get("validity")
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
  let activeConversationId = null;
let activeConversationMode = "auto";

function setChatEnabled(enabled) {
  $("message-input").disabled = !enabled;
  $("message-form").querySelector("button[type='submit']").disabled = !enabled;
}

function renderMessages(messages) {
  const container = $("message-list");
  container.replaceChildren();
  if (!messages.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "この会話にはまだメッセージがありません。";
    container.append(empty);
    return;
  }
  for (const message of messages) {
    const bubble = document.createElement("article");
    bubble.className = "message-bubble " + (message.role === "user" ? "from-user" : "from-assistant");
    const role = document.createElement("strong");
    role.textContent = message.role === "user" ? "あなた" : "アシスタント";
    const body = document.createElement("p");
    body.textContent = message.text;
    bubble.append(role, body);
    container.append(bubble);
  }
  container.scrollTop = container.scrollHeight;
}

async function refreshConversationList() {
  const list = $("conversation-list");
  list.replaceChildren();
  try {
    const conversations = await listConversations();
    if (!conversations.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "会話履歴はまだありません。";
      list.append(empty);
      return;
    }
    for (const conversation of conversations) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "conversation-item" + (conversation.id === activeConversationId ? " active" : "");
      button.textContent = conversation.title || "新しい会話";
      button.addEventListener("click", () => void openConversation(conversation.id));
      list.append(button);
    }
  } catch (error) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = "履歴を読み込めませんでした: " + (error?.message || error);
    list.append(message);
  }
}

async function openConversation(conversationId) {
  try {
    const conversation = await getConversation(conversationId);
    if (!conversation) throw new Error("会話が見つかりません。");
    activeConversationId = conversationId;
    activeConversationMode = conversation.mode || "auto";
    $("chat-title").textContent = conversation.title || "新しい会話";
    $("chat-mode-status").textContent = activeConversationMode === "oto"
      ? "Oto固定モード（管理コマンド）"
      : "通常モード：Light / Otoを自動判断";
    setChatEnabled(conversation.status === "active");
    renderMessages(await listMessages(conversationId));
    await refreshConversationList();
  } catch (error) {
    setStatus("会話を開けませんでした: " + (error?.message || error));
  }
}

const priorityLabels = { P0: "緊急", P1: "重要", P2: "注意", P3: "通常" };

async function refreshNotifications() {
  const container = $("notification-list");
  container.replaceChildren();
  try {
    const notifications = await listOwnNotifications();
    if (!notifications.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "通知はありません。";
      container.append(empty);
      return;
    }
    for (const notice of notifications) {
      const card = document.createElement("article");
      card.className = "memory-card notification-card priority-" + (notice.priority || "P3");
      const heading = document.createElement("strong");
      heading.textContent = "[" + (priorityLabels[notice.priority] || "通常") + "] " + (notice.title || "通知");
      const body = document.createElement("p");
      body.textContent = notice.body || "";
      const states = document.createElement("small");
      states.textContent = (notice.isRead ? "既読" : "未読") + " / " + (notice.isCompleted ? "対応完了" : "未対応");
      const actions = document.createElement("div");
      actions.className = "notification-actions";
      if (!notice.isRead) {
        const read = document.createElement("button");
        read.type = "button";
        read.textContent = "既読にする";
        read.addEventListener("click", async () => {
          read.disabled = true;
          try { await markNotificationRead(notice.id); await refreshNotifications(); }
          catch (error) { setStatus("既読状態を更新できませんでした: " + (error?.message || error)); read.disabled = false; }
        });
        actions.append(read);
      }
      if (!notice.isCompleted) {
        const complete = document.createElement("button");
        complete.type = "button";
        complete.textContent = "対応完了";
        complete.addEventListener("click", async () => {
          complete.disabled = true;
          try { await markNotificationCompleted(notice.id); await refreshNotifications(); }
          catch (error) { setStatus("対応状態を更新できませんでした: " + (error?.message || error)); complete.disabled = false; }
        });
        actions.append(complete);
      }
      card.append(heading, body, states, actions);
      container.append(card);
    }
  } catch (error) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = "通知を読み込めませんでした: " + (error?.message || error);
    container.append(message);
  }
}
$("refresh-notifications").addEventListener("click", () => void refreshNotifications());

async function refreshTimetable() {
  const container = $("timetable-list");
  container.replaceChildren();
  try {
    const entries = await listTimetableEntries();
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "予定はまだ登録されていません。";
      container.append(empty);
      return;
    }
    for (const entry of entries) {
      const card = document.createElement("article");
      card.className = "memory-card";
      const title = document.createElement("strong");
      title.textContent = entry.title;
      const time = document.createElement("p");
      const start = entry.startAt?.toDate ? entry.startAt.toDate() : new Date(entry.startAt);
      const end = entry.endAt?.toDate ? entry.endAt.toDate() : new Date(entry.endAt);
      time.textContent = start.toLocaleString("ja-JP") + " 〜 " + end.toLocaleString("ja-JP");
      const meta = document.createElement("small");
      meta.textContent = [entry.location, entry.note].filter(Boolean).join(" / ");
      card.append(title, time, meta);
      container.append(card);
    }
  } catch (error) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = "予定を読み込めませんでした: " + (error?.message || error);
    container.append(message);
  }
}

async function refreshAnnouncements() {
  const container = $("announcement-list");
  container.replaceChildren();
  try {
    const records = await listAnnouncements();
    if (!records.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "お知らせはまだありません。";
      container.append(empty);
      return;
    }
    for (const record of records) {
      const card = document.createElement("article");
      card.className = "memory-card announcement-card priority-" + record.priority;
      const title = document.createElement("strong");
      title.textContent = "[" + record.priority + "] " + record.title;
      const body = document.createElement("p");
      body.textContent = record.body;
      card.append(title, body);
      container.append(card);
    }
  } catch (error) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = "お知らせを読み込めませんでした: " + (error?.message || error);
    container.append(message);
  }
}

const knowledgeCertaintyLabels = {
  confirmed: "確認済み", historical: "過去の情報", inferred: "推定", unverified: "未確認"
};
const knowledgeValidityLabels = { current: "現在有効", historical: "過去のみ", both: "現在・過去" };

const bandRequestStatusLabels = { pending: "先生の承認待ち", approved: "承認済み", rejected: "差し戻し" };

async function loadFoundingMemberOptions() {
  const container = $("founding-member-options");
  container.replaceChildren();
  const members = await listActiveClubMembers();
  for (const member of members) {
    const label = document.createElement("label");
    label.className = "founding-member-option";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "foundingMember";
    input.value = member.uid;
    input.checked = member.uid === authUserUid;
    input.disabled = member.uid === authUserUid;
    const name = document.createElement("span");
    name.textContent = member.displayName || member.uid;
    label.append(input, name);
    container.append(label);
  }
}

const equipmentStatusLabels = { available: "使用可能", maintenance: "点検・修理中", retired: "使用終了" };
const fieldStatusLabels = { open: "未復旧", temporary_restored: "仮復旧", restored: "現場復旧" };
const investigationStatusLabels = {
  not_started: "未着手", investigating: "原因調査中",
  cause_identified: "原因特定", completed: "調査完了"
};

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

async function renderBandOperations(card, band, membership, isTeacher) {
  const canManage = membership?.role === "master" || isTeacher;
  const section = document.createElement("section");
  section.className = "band-operations";
  const heading = document.createElement("h4");
  heading.textContent = "機材カルテ・トラブル";
  section.append(heading);

  let equipment = [];
  try {
    equipment = await listBandEquipment(band.id);
  } catch (error) {
    const warning = document.createElement("small");
    warning.textContent = "機材一覧を読み込めません: " + (error?.message || error);
    section.append(warning);
  }

  const equipmentHeading = document.createElement("strong");
  equipmentHeading.textContent = "機材カルテ";
  section.append(equipmentHeading);
  if (canManage) {
    const form = document.createElement("form");
    form.className = "band-equipment-form";
    const fields = [
      ["name", "機材名", 120, true],
      ["category", "分類（PA / 楽器など）", 60, true],
      ["manufacturer", "メーカー", 80, false],
      ["model", "型番", 80, false],
      ["location", "保管場所", 120, false],
      ["notes", "メモ", 1000, false]
    ];
    const inputs = {};
    for (const [name, placeholder, max, required] of fields) {
      const input = name === "notes" ? document.createElement("textarea") : document.createElement("input");
      input.name = name;
      input.maxLength = max;
      input.placeholder = placeholder;
      input.required = required;
      if (name === "notes") input.rows = 2;
      inputs[name] = input;
      form.append(input);
    }
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.textContent = "機材を追加";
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
  if (!equipment.length) {
    const empty = document.createElement("small");
    empty.textContent = "機材はまだ登録されていません。";
    section.append(empty);
  }
  for (const item of equipment) {
    const row = document.createElement("article");
    row.className = "equipment-row";
    const title = document.createElement("strong");
    title.textContent = item.name;
    const detail = document.createElement("small");
    detail.textContent = [
      item.category, item.manufacturer, item.model,
      item.location, item.notes, equipmentStatusLabels[item.status] || item.status
    ].filter(Boolean).join(" / ");
    row.append(title, detail);
    if (canManage) {
      const select = makeSelect(
        Object.entries(equipmentStatusLabels).map(([value, label]) => [value, label]),
        item.status,
        item.name + " の状態"
      );
      select.addEventListener("change", async () => {
        select.disabled = true;
        try {
          await updateBandEquipmentStatus(band.id, item.id, select.value);
          setStatus("機材状態を更新しました。");
        } catch (error) {
          setStatus("機材状態を更新できませんでした: " + (error?.message || error));
          select.value = item.status;
        } finally {
          select.disabled = false;
        }
      });
      row.append(select);
    }
    section.append(row);
  }

  const troubleHeading = document.createElement("strong");
  troubleHeading.textContent = "トラブル記録";
  section.append(troubleHeading);
  const reportForm = document.createElement("form");
  reportForm.className = "band-trouble-form";
  const titleInput = document.createElement("input");
  titleInput.name = "title";
  titleInput.maxLength = 120;
  titleInput.placeholder = "トラブルの件名";
  titleInput.required = true;
  const descriptionInput = document.createElement("textarea");
  descriptionInput.name = "description";
  descriptionInput.maxLength = 4000;
  descriptionInput.rows = 2;
  descriptionInput.placeholder = "発生状況・確認したこと";
  descriptionInput.required = true;
  const equipmentSelect = document.createElement("select");
  equipmentSelect.name = "equipmentId";
  const none = document.createElement("option");
  none.value = "";
  none.textContent = "関連機材なし / 未特定";
  equipmentSelect.append(none);
  for (const item of equipment) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.name;
    equipmentSelect.append(option);
  }
  const prioritySelect = makeSelect(
    [["P3", "P3 通常"], ["P2", "P2 注意"], ["P1", "P1 重要"], ["P0", "P0 緊急"]],
    "P2", "トラブルの重要度"
  );
  const reportButton = document.createElement("button");
  reportButton.type = "submit";
  reportButton.textContent = "トラブルを報告";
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
    if (!troubles.length) {
      const empty = document.createElement("small");
      empty.textContent = "トラブル記録はありません。";
      section.append(empty);
    }
    for (const trouble of troubles) {
      const row = document.createElement("article");
      row.className = "trouble-row";
      const title = document.createElement("strong");
      title.textContent = "[" + trouble.priority + "] " + trouble.title;
      const description = document.createElement("p");
      description.textContent = trouble.description;
      const field = document.createElement("small");
      field.textContent = "現場: " + (fieldStatusLabels[trouble.fieldStatus] || trouble.fieldStatus);
      const investigation = document.createElement("small");
      investigation.textContent = "原因調査: " + (investigationStatusLabels[trouble.investigationStatus] || trouble.investigationStatus);
      row.append(title, description, field, investigation);
      if (canManage) {
        const controls = document.createElement("div");
        controls.className = "trouble-controls";
        const fieldSelect = makeSelect(Object.entries(fieldStatusLabels), trouble.fieldStatus, "現場復旧状態");
        const investigationSelect = makeSelect(Object.entries(investigationStatusLabels), trouble.investigationStatus, "原因調査状態");
        const updateButton = document.createElement("button");
        updateButton.type = "button";
        updateButton.textContent = "状態を保存";
        updateButton.addEventListener("click", async () => {
          updateButton.disabled = true;
          try {
            await updateBandTroubleStatuses(band.id, trouble.id, fieldSelect.value, investigationSelect.value);
            setStatus("現場復旧と原因調査の状態を保存しました。");
            await refreshBands();
          } catch (error) {
            setStatus("状態を保存できませんでした: " + (error?.message || error));
            updateButton.disabled = false;
          }
        });
        controls.append(fieldSelect, investigationSelect, updateButton);
        row.append(controls);
      }
      section.append(row);
    }
  } catch (error) {
    const warning = document.createElement("small");
    warning.textContent = "トラブル記録を読み込めません: " + (error?.message || error);
    section.append(warning);
  }
  card.append(section);
}

async function refreshBands() {
  try {
    await loadFoundingMemberOptions();
    const [myRequests, bands] = await Promise.all([listMyBandRequests(), listBands()]);
    const requestList = $("my-band-requests");
    requestList.replaceChildren();
    if (!myRequests.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "結成申請はありません。";
      requestList.append(empty);
    } else {
      for (const request of myRequests) {
        const card = document.createElement("article");
        card.className = "memory-card";
        const title = document.createElement("strong");
        title.textContent = request.name;
        const details = document.createElement("p");
        details.textContent = bandRequestStatusLabels[request.status] || request.status;
        card.append(title, details);
        requestList.append(card);
      }
    }

    const bandList = $("band-list");
    bandList.replaceChildren();
    if (!bands.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "登録済みバンドはありません。";
      bandList.append(empty);
    }
    for (const band of bands) {
      const membership = await getOwnBandMembership(band.id);
      const isTeacher = !$("band-request-admin").hidden;
      const card = document.createElement("article");
      card.className = "memory-card band-card";
      const title = document.createElement("strong");
      title.textContent = band.name || "名称未設定";
      const detail = document.createElement("p");
      detail.textContent = band.masterUid ? "バンマス選出済み" : "初代バンマス選出中";
      const meta = document.createElement("small");
      meta.textContent = membership?.status === "active"
        ? (membership.role === "master" ? "所属中 / バンマス" : "所属中 / メンバー")
        : (isTeacher ? "先生・管理者として閲覧中" : "未所属");
      card.append(title, detail, meta);

      if (membership?.status === "active" && !band.masterUid) {
        const members = await listBandMembers(band.id);
        const ownVote = await getOwnBandVote(band.id);
        const voting = document.createElement("div");
        voting.className = "band-voting";
        const heading = document.createElement("small");
        heading.textContent = ownVote
          ? "投票済み: " + (members.find((item) => item.uid === ownVote.candidateUid)?.displayName || ownVote.candidateUid)
          : "初代バンマスに投票";
        voting.append(heading);
        if (!ownVote) {
          for (const candidate of members) {
            const voteButton = document.createElement("button");
            voteButton.type = "button";
            voteButton.textContent = (candidate.displayName || candidate.uid) + " に投票";
            voteButton.addEventListener("click", async () => {
              voteButton.disabled = true;
              try {
                await castBandmasterVote(band.id, candidate.uid);
                setStatus("初代バンマスへの投票を記録しました。投票後の変更はできません。");
                await refreshBands();
              } catch (error) {
                setStatus("投票できませんでした: " + (error?.message || error));
                voteButton.disabled = false;
              }
            });
            voting.append(voteButton);
          }
        }
        card.append(voting);
      } else if ((!membership?.status || membership.status !== "active") && !isTeacher) {
        if (!band.masterUid) {
          const state = document.createElement("small");
          state.textContent = "初代バンマス選出後に加入申請できます。";
          card.append(state);
        } else {
          const joinRequest = await getOwnBandJoinRequest(band.id);
          if (!joinRequest || joinRequest.status === "rejected") {
            const joinButton = document.createElement("button");
            joinButton.type = "button";
            joinButton.textContent = joinRequest ? "加入申請を再送信" : "このバンドへ加入申請";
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
            if (joinRequest) {
              const state = document.createElement("small");
              state.textContent = "前回の申請は却下されました。再申請できます。";
              card.append(state);
            }
          } else {
            const state = document.createElement("small");
            state.textContent = joinRequest.status === "pending" ? "加入申請中" : "所属済み";
            card.append(state);
          }
        }
      }

      if (membership?.role === "master" || isTeacher) {
        const pending = document.createElement("div");
        pending.className = "band-pending-joins";
        const pendingHeading = document.createElement("small");
        pendingHeading.textContent = "加入申請";
        pending.append(pendingHeading);
        try {
          const requests = await listPendingBandJoinRequests(band.id);
          if (!requests.length) {
            const none = document.createElement("small");
            none.textContent = "承認待ちなし";
            pending.append(none);
          }
          for (const request of requests) {
            const row = document.createElement("div");
            row.className = "band-join-request";
            const uid = document.createElement("small");
            uid.textContent = request.userUid;
            row.append(uid);
            for (const decision of ["approved", "rejected"]) {
              const button = document.createElement("button");
              button.type = "button";
              button.textContent = decision === "approved" ? "承認" : "却下";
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
          const warning = document.createElement("small");
          warning.textContent = error?.message || "加入申請を読み込めません。";
          pending.append(warning);
        }
        card.append(pending);
      }

      if (isTeacher && !band.masterUid) {
        const election = document.createElement("div");
        election.className = "band-election";
        try {
          const [votes, activeMembers] = await Promise.all([listBandVotes(band.id), listBandMembers(band.id)]);
          const activeUids = new Set(activeMembers.map((member) => member.uid));
          const validVotes = votes.filter((vote) => activeUids.has(vote.id) && activeUids.has(vote.candidateUid));
          const counts = new Map();
          for (const vote of validVotes) counts.set(vote.candidateUid, (counts.get(vote.candidateUid) || 0) + 1);
          const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
          const summary = document.createElement("small");
          summary.textContent = ranked.length
            ? "投票集計: " + ranked.map(([uid, count]) => uid + " " + count + "票").join(" / ")
            : "まだ投票はありません。";
          election.append(summary);
          const hasUniqueWinner = ranked.length > 0 && (ranked.length === 1 || ranked[0][1] > ranked[1][1]);
          if (hasUniqueWinner) {
            const confirmWinner = document.createElement("button");
            confirmWinner.type = "button";
            confirmWinner.textContent = "最多得票者を初代バンマスに確定";
            confirmWinner.addEventListener("click", async () => {
              confirmWinner.disabled = true;
              try {
                const result = await finalizeBandmasterElection(band.id);
                if (result.tie) {
                  setStatus("同票のため確定できません。投票同票時の運用ルールが未設定です。");
                } else {
                  setStatus("初代バンマスを確定しました。");
                  await refreshBands();
                }
              } catch (error) {
                setStatus("バンマスを確定できませんでした: " + (error?.message || error));
                confirmWinner.disabled = false;
              }
            });
            election.append(confirmWinner);
          } else if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) {
            const tie = document.createElement("small");
            tie.textContent = "同票のため確定を停止中。";
            election.append(tie);
          }
        } catch (error) {
          const warning = document.createElement("small");
          warning.textContent = "投票集計を読み込めません: " + (error?.message || error);
          election.append(warning);
        }
        card.append(election);
      }
      if (membership?.status === "active" || isTeacher) await renderBandOperations(card, band, membership, isTeacher);
      bandList.append(card);
    }
  } catch (error) {
    setStatus("バンド情報を読み込めませんでした: " + (error?.message || error));
  }
}

async function refreshPendingBandRequests() {
  const container = $("pending-band-requests");
  container.replaceChildren();
  try {
    const requests = await listPendingBandRequests();
    if (!requests.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "承認待ちのバンド結成申請はありません。";
      container.append(empty);
      return;
    }
    for (const request of requests) {
      const card = document.createElement("article");
      card.className = "request-card";
      const title = document.createElement("strong");
      title.textContent = request.name;
      const description = document.createElement("p");
      description.textContent = request.description || "説明なし";
      const proposed = document.createElement("p");
      proposed.textContent = "結成メンバー: " + request.proposedMemberUids.join(", ");
      const actions = document.createElement("div");
      actions.className = "request-actions";
      for (const decision of ["approved", "rejected"]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = decision === "approved" ? "approve" : "reject";
        button.textContent = decision === "approved" ? "承認して結成" : "却下";
        button.addEventListener("click", async () => {
          const label = decision === "approved" ? "承認してバンドを作成" : "却下";
          if (!window.confirm(request.name + " を" + label + "しますか？")) return;
          button.disabled = true;
          try {
            const result = await reviewBandRequest({ requestId: request.id, decision });
            setStatus(decision === "approved" ? "バンドを作成しました。初代バンマスの投票が必要です。" : "結成申請を却下しました。");
            if (result.bandId) await refreshBands();
            await refreshPendingBandRequests();
          } catch (error) {
            setStatus("バンド申請を処理できませんでした: " + (error?.message || error));
            button.disabled = false;
          }
        });
        actions.append(button);
      }
      card.append(title, description, proposed, actions);
      container.append(card);
    }
  } catch (error) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = "バンド申請を読み込めませんでした: " + (error?.message || error);
    container.append(message);
  }
}

$("band-request-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const data = new FormData(form);
    const proposedMemberUids = [...form.querySelectorAll('input[name="foundingMember"]:checked')].map((input) => input.value);
    if (!proposedMemberUids.includes(authUserUid)) proposedMemberUids.push(authUserUid);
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

async function refreshClubKnowledge() {
  const container = $("club-knowledge-list");
  container.replaceChildren();
  try {
    const records = await listClubKnowledge();
    if (!records.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "共有知識はまだ登録されていません。";
      container.append(empty);
      return;
    }
    for (const record of records) {
      const card = document.createElement("article");
      card.className = "memory-card";
      const title = document.createElement("strong");
      title.textContent = record.title;
      const details = document.createElement("p");
      details.textContent = record.details;
      const meta = document.createElement("small");
      const tags = Array.isArray(record.tags) ? record.tags.join(", ") : "";
      meta.textContent = [
        tags,
        knowledgeCertaintyLabels[record.certainty] || "確度不明",
        knowledgeValidityLabels[record.validity] || "期間不明",
        record.source ? "出典: " + record.source : ""
      ].filter(Boolean).join(" / ");
      card.append(title, details, meta);
      container.append(card);
    }
  } catch (error) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = "共有知識を読み込めませんでした: " + (error?.message || error);
    container.append(message);
  }
}

const memoryCategoryLabels = {
  profile: "プロフィール", preference: "好み・方針", experience: "経験",
  goal: "目標", learning: "学習", note: "メモ"
};
const certaintyLabels = {
  confirmed: "確認済み", historical: "過去の情報", inferred: "推定", unverified: "未確認"
};
const validityLabels = { current: "現在有効", historical: "過去のみ", both: "現在・過去" };

async function refreshMemoryList() {
  const container = $("memory-list");
  container.replaceChildren();
  try {
    const memories = await listOwnMemories();
    if (!memories.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "個人記憶はまだ登録されていません。";
      container.append(empty);
      return;
    }
    for (const memory of memories) {
      const card = document.createElement("article");
      card.className = "memory-card";
      const heading = document.createElement("strong");
      heading.textContent = memoryCategoryLabels[memory.category] || "記憶";
      const details = document.createElement("p");
      details.textContent = memory.details;
      const meta = document.createElement("small");
      meta.textContent = [
        certaintyLabels[memory.certainty] || "確度不明",
        validityLabels[memory.validity] || "期間不明",
        memory.source ? "出典: " + memory.source : ""
      ].filter(Boolean).join(" / ");
      card.append(heading, details, meta);
      container.append(card);
    }
  } catch (error) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = "個人記憶を読み込めませんでした: " + (error?.message || error);
    container.append(message);
  }
}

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
    if (tab.dataset.view === "home-view") void refreshNotifications();
    if (tab.dataset.view === "records-view") void refreshMemoryList();
    if (tab.dataset.view === "club-view") { void refreshClubKnowledge(); void refreshAnnouncements(); void refreshTimetable(); void refreshBands(); if (!$("band-request-admin").hidden) void refreshPendingBandRequests(); }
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
    $("club-knowledge-form").hidden = !canManage;
    $("announcement-form").hidden = !canManage;
    $("band-request-admin").hidden = !canManage;
    $("timetable-form").hidden = !canManage;
    $("admin-area").hidden = !canManage;
    if (membership?.status === "active") { await refreshNotifications(); await refreshClubKnowledge(); await refreshAnnouncements(); await refreshTimetable(); await refreshBands(); if (canManage) await refreshPendingBandRequests(); }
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
