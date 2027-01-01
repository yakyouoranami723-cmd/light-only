import { createAnnouncementRecord } from "./announcement-schema.js";
import { createClubHistoryRecord } from "./club-history-schema.js";
import { createClubKnowledgeRecord } from "./club-knowledge-schema.js";
import {
  createEquipmentRecord,
  normalizeEquipmentCorrectionChanges,
  EQUIPMENT_STATES
} from "./equipment-schema.js";
import { createTroubleRecord, validateTroubleStatuses } from "./trouble-schema.js";
import { createBandKnowledgeRecord } from "./band-knowledge-schema.js";
import { createBandEventRecord } from "./event-schema.js";
import { normalizeLegacyAdministratorRole } from "./legacy-admin-role.js";
export { normalizeLegacyAdministratorRole } from "./legacy-admin-role.js";

const DEFAULT_CLUB_ID = "light-music-club";
export const RAIMEI_BAND_FORMATION_WINDOWS = Object.freeze([
  "closed", "year1_first_half", "year1_second_half", "year2_plus"
]);

export async function getRaimeiBandFormationWindow(deps) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDoc(deps.doc(deps.db, "clubs", clubId));
  const value = snapshot.exists() ? snapshot.data()?.bandFormationWindow : "closed";
  return RAIMEI_BAND_FORMATION_WINDOWS.includes(value) ? value : "closed";
}

export async function setRaimeiBandFormationWindow(deps, { formationWindow } = {}) {
  await assertRaimeiAdminSiteManager(deps);
  if (!RAIMEI_BAND_FORMATION_WINDOWS.includes(formationWindow)) {
    throw new Error("結成受付期間の指定が不正です。");
  }
  for (const dependency of ["collection", "runTransaction", "serverTimestamp"]) {
    if (typeof deps?.[dependency] !== "function") {
      throw new Error("RAIMEI_ADMIN_DEPENDENCY_MISSING:" + dependency);
    }
  }
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const clubRef = deps.doc(deps.db, "clubs", clubId);
  const auditRef = deps.doc(deps.collection(deps.db, "clubs", clubId, "audit_logs"));
  await deps.runTransaction(deps.db, async (transaction) => {
    const clubSnapshot = await transaction.get(clubRef);
    if (!clubSnapshot.exists()) throw new Error("対象の部活が見つかりません。");
    const previousValue = RAIMEI_BAND_FORMATION_WINDOWS.includes(clubSnapshot.data()?.bandFormationWindow)
      ? clubSnapshot.data().bandFormationWindow
      : "closed";
    if (previousValue === formationWindow) return;
    const timestamp = deps.serverTimestamp();
    transaction.update(clubRef, {
      bandFormationWindow: formationWindow,
      bandFormationAuditId: auditRef.id,
      updatedAt: timestamp
    });
    transaction.set(auditRef, {
      actorUid: deps.auth.currentUser.uid,
      action: "band_formation_window_changed",
      previousValue,
      nextValue: formationWindow,
      createdAt: timestamp
    });
  });
  return formationWindow;
}

function requireManagerApis(deps) {
  for (const key of ["db", "auth", "doc", "getDoc"]) {
    if (!deps?.[key]) throw new Error("RAIMEI_ADMIN_DEPENDENCY_MISSING:" + key);
  }
}

export async function assertRaimeiAdminSiteManager(deps) {
  requireManagerApis(deps);
  const uid = deps.auth.currentUser?.uid;
  if (!uid) throw new Error("ログイン状態を確認できません。");

  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const [adminSnapshot, memberSnapshot, legacyAdminSnapshot] = await Promise.all([
    deps.getDoc(deps.doc(deps.db, "system_admins", uid)),
    deps.getDoc(deps.doc(deps.db, "clubs", clubId, "members", uid)),
    deps.getDoc(deps.doc(deps.db, "light_admins", uid))
  ]);

  const admin = adminSnapshot.exists() ? adminSnapshot.data() : null;
  const member = memberSnapshot.exists() ? memberSnapshot.data() : null;
  const legacyAdmin = legacyAdminSnapshot.exists() ? legacyAdminSnapshot.data() : null;
  const legacyRole = normalizeLegacyAdministratorRole(legacyAdmin);
  const isSystemAdmin = legacyRole === "system_admin" ||
    (legacyRole !== "teacher" && admin?.uid === uid && admin?.enabled === true && admin?.role === "system_admin");
  const isLegacyTeacher = legacyRole === "teacher";
  const isClubManager = member?.uid === uid && member?.status === "active" &&
    ["teacher", "club_admin"].includes(member?.role);

  if (!isSystemAdmin && !isLegacyTeacher && !isClubManager) {
    throw new Error("新Raimeiの管理者権限がありません。有効な既存管理者または部活管理者だけが操作できます。");
  }
  return uid;
}

export async function listRaimeiAdminJoinRequests(deps) {
  const reviewerUid = await assertRaimeiAdminSiteManager(deps);
  for (const key of ["collection", "getDocs", "query", "where"]) {
    if (typeof deps?.[key] !== "function") throw new Error("RAIMEI_ADMIN_DEPENDENCY_MISSING:" + key);
  }
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "join_requests"),
    deps.where("status", "==", "pending")
  ));
  return {
    reviewerUid,
    requests: snapshot.docs.map((document) => ({
      uid: document.id,
      ...document.data()
    }))
  };
}

export async function reviewRaimeiAdminJoinRequest(deps, { uid, decision, note = "" } = {}) {
  const reviewerUid = await assertRaimeiAdminSiteManager(deps);
  if (typeof deps.runTransaction !== "function" || typeof deps.serverTimestamp !== "function") {
    throw new Error("RAIMEI_ADMIN_DEPENDENCY_MISSING:transaction");
  }
  if (typeof uid !== "string" || !uid.trim() || !["approved", "rejected"].includes(decision)) {
    throw new Error("申請IDまたは審査結果が不正です。");
  }

  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const requestRef = deps.doc(deps.db, "clubs", clubId, "join_requests", uid);
  const memberRef = deps.doc(deps.db, "clubs", clubId, "members", uid);

  await deps.runTransaction(deps.db, async (transaction) => {
    const [requestSnapshot, memberSnapshot] = await Promise.all([
      transaction.get(requestRef),
      transaction.get(memberRef)
    ]);
    if (!requestSnapshot.exists() || requestSnapshot.data()?.status !== "pending") {
      throw new Error("この申請は既に処理済みか、存在しません。一覧を更新してください。");
    }
    if (decision === "approved" && memberSnapshot.exists()) {
      throw new Error("既存の所属記録があるため、自動上書きせず停止しました。既存状態を確認してから管理者が対応してください。");
    }

    const request = requestSnapshot.data();
    const timestamp = deps.serverTimestamp();
    transaction.update(requestRef, {
      status: decision,
      reviewedByUid: reviewerUid,
      reviewedAt: timestamp,
      reviewNote: String(note).slice(0, 1000),
      updatedAt: timestamp
    });

    if (decision === "approved") {
      transaction.set(memberRef, {
        uid,
        displayName: String(request.displayName || "").slice(0, 80),
        role: "member",
        status: "active",
        createdByUid: reviewerUid,
        createdAt: timestamp,
        updatedAt: timestamp
      });
    }
  });
}


export async function listRaimeiPendingBandRequests(deps) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "band_requests"),
    deps.where("status", "==", "pending"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function reviewRaimeiBandRequest(deps, { requestId, decision } = {}) {
  const reviewerUid = await assertRaimeiAdminSiteManager(deps);
  if (!requestId || !["approved", "rejected"].includes(decision)) {
    throw new Error("審査内容が不正です。");
  }
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const requestRef = deps.doc(deps.db, "clubs", clubId, "band_requests", requestId);
  const clubRef = deps.doc(deps.db, "clubs", clubId);
  const bandRef = decision === "approved"
    ? deps.doc(deps.collection(deps.db, "clubs", clubId, "bands"))
    : null;

  return deps.runTransaction(deps.db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);
    if (!requestSnapshot.exists() || requestSnapshot.data()?.status !== "pending") {
      throw new Error("申請は既に処理済みです。一覧を更新してください。");
    }
    const request = requestSnapshot.data();
    let bandId = "";
    const timestamp = deps.serverTimestamp();

    if (decision === "approved") {
      const clubSnapshot = await transaction.get(clubRef);
      const activeWindow = clubSnapshot.exists() ? clubSnapshot.data()?.bandFormationWindow : "closed";
      if (!RAIMEI_BAND_FORMATION_WINDOWS.slice(1).includes(activeWindow) ||
          request.formationWindow !== activeWindow) {
        throw new Error("申請時の結成期間と現在の受付期間が異なります。期間を確認し、必要なら再申請してください。");
      }
      const proposed = Array.isArray(request.proposedMemberUids) ? request.proposedMemberUids : [];
      if (proposed.length < 1 || proposed.length > 10 || !proposed.includes(request.requestedByUid)) {
        throw new Error("結成メンバーの申請内容が不正です。");
      }
      const memberRefs = proposed.map((uid) => deps.doc(deps.db, "clubs", clubId, "members", uid));
      const memberSnapshots = await Promise.all(memberRefs.map((ref) => transaction.get(ref)));
      const members = memberSnapshots.map((snapshot, index) => {
        if (!snapshot.exists() || snapshot.data()?.status !== "active") {
          throw new Error("結成メンバーに未承認/在籍していないアカウントがあります。申請を差し戻してください。");
        }
        return { uid: proposed[index], ...snapshot.data() };
      });

      bandId = bandRef.id;
      transaction.set(bandRef, {
        bandId,
        name: request.name,
        description: request.description || "",
        status: "active",
        createdByUid: request.requestedByUid,
        masterUid: null,
        masterElectionStatus: "pending_policy",
        formationWindow: request.formationWindow,
        sourceRequestId: requestId,
        createdAt: timestamp,
        updatedAt: timestamp
      });
      for (const member of members) {
        transaction.set(deps.doc(deps.db, "clubs", clubId, "bands", bandId, "members", member.uid), {
          uid: member.uid,
          displayName: member.displayName || "",
          role: "member",
          status: "active",
          createdByUid: reviewerUid,
          sourceRequestId: requestId,
          createdAt: timestamp,
          updatedAt: timestamp
        });
      }
    }

    transaction.update(requestRef, {
      status: decision,
      reviewedByUid: reviewerUid,
      reviewedAt: timestamp,
      updatedAt: timestamp,
      ...(bandId ? { bandId } : {})
    });
    return { bandId };
  });
}

export async function listRaimeiBands(deps) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "bands"),
    deps.where("status", "==", "active"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function listRaimeiBandJoinRequests(deps, bandId) {
  await assertRaimeiAdminSiteManager(deps);
  if (!bandId || typeof bandId !== "string") throw new Error("バンドIDが不正です。");
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "bands", bandId, "join_requests"),
    deps.where("status", "==", "pending"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function reviewRaimeiBandJoinRequest(deps, { bandId, requestUid, decision } = {}) {
  const reviewerUid = await assertRaimeiAdminSiteManager(deps);
  if (!bandId || !requestUid || !["approved", "rejected"].includes(decision)) {
    throw new Error("審査内容が不正です。");
  }
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const requestRef = deps.doc(deps.db, "clubs", clubId, "bands", bandId, "join_requests", requestUid);
  const bandRef = deps.doc(deps.db, "clubs", clubId, "bands", bandId);
  const clubMemberRef = deps.doc(deps.db, "clubs", clubId, "members", requestUid);
  const bandMemberRef = deps.doc(deps.db, "clubs", clubId, "bands", bandId, "members", requestUid);

  await deps.runTransaction(deps.db, async (transaction) => {
    const [requestSnapshot, bandSnapshot, clubMemberSnapshot, bandMemberSnapshot] = await Promise.all([
      transaction.get(requestRef),
      transaction.get(bandRef),
      transaction.get(clubMemberRef),
      transaction.get(bandMemberRef)
    ]);
    if (!requestSnapshot.exists() || requestSnapshot.data()?.status !== "pending") {
      throw new Error("加入申請は既に処理済みです。");
    }
    if (!bandSnapshot.exists() || bandSnapshot.data()?.status !== "active") {
      throw new Error("バンドが活動中ではありません。");
    }
    const band = bandSnapshot.data();
    if (decision === "approved" &&
        (band.masterElectionStatus !== "elected" ||
         typeof band.masterUid !== "string" || !band.masterUid.trim())) {
      throw new Error("初代バンマスの決定が完了するまで、バンド加入の承認はできません。");
    }
    if (!clubMemberSnapshot.exists() || clubMemberSnapshot.data()?.status !== "active") {
      throw new Error("軽音楽部の在籍が確認できません。");
    }
    if (decision === "approved" && bandMemberSnapshot.exists()) {
      throw new Error("既にバンド所属記録があるため、重複登録を停止しました。");
    }
    const timestamp = deps.serverTimestamp();
    if (decision === "approved") {
      transaction.set(bandMemberRef, {
        uid: requestUid,
        displayName: clubMemberSnapshot.data().displayName || "",
        role: "member",
        status: "active",
        createdByUid: reviewerUid,
        createdAt: timestamp,
        updatedAt: timestamp
      });
    }
    transaction.update(requestRef, {
      status: decision,
      reviewedByUid: reviewerUid,
      reviewedAt: timestamp,
      updatedAt: timestamp
    });
  });
}

export async function listRaimeiEquipmentCorrectionProposals(deps, bandId, status = "pending") {
  await assertRaimeiAdminSiteManager(deps);
  if (!bandId || typeof bandId !== "string") throw new Error("バンドIDが不正です。");
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "bands", bandId, "equipment_proposals"),
    deps.orderBy("createdAt", "desc"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
    .filter((item) => !status || item.status === status);
}

export async function reviewRaimeiEquipmentCorrectionProposal(deps, { bandId, proposalId, decision } = {}) {
  const reviewerUid = await assertRaimeiAdminSiteManager(deps);
  if (!bandId || !proposalId || !["approved", "rejected"].includes(decision)) {
    throw new Error("審査内容が不正です。");
  }
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const proposalRef = deps.doc(deps.db, "clubs", clubId, "bands", bandId, "equipment_proposals", proposalId);
  await deps.runTransaction(deps.db, async (transaction) => {
    const proposalSnapshot = await transaction.get(proposalRef);
    if (!proposalSnapshot.exists() || proposalSnapshot.data()?.status !== "pending") {
      throw new Error("この修正案は既に処理済みか、存在しません。一覧を更新してください。");
    }
    const proposal = proposalSnapshot.data();
    const equipmentRef = deps.doc(deps.db, "clubs", clubId, "bands", bandId, "equipment", proposal.equipmentId);
    const equipmentSnapshot = await transaction.get(equipmentRef);
    if (!equipmentSnapshot.exists()) {
      throw new Error("対象の機材が削除されたか、見つかりません。修正案は採用できません。");
    }
    const timestamp = deps.serverTimestamp();
    if (decision === "approved") {
      const changes = normalizeEquipmentCorrectionChanges(proposal.changes);
      const current = equipmentSnapshot.data();
      const effectiveChanges = Object.fromEntries(
        Object.entries(changes).filter(([key, value]) => current[key] !== value)
      );
      if (!Object.keys(effectiveChanges).length) {
        throw new Error("提案内容は現在の機材情報と同じため、採用する変更がありません。");
      }
      transaction.update(equipmentRef, {
        ...effectiveChanges,
        updatedByUid: reviewerUid,
        updatedAt: timestamp
      });
    }
    transaction.update(proposalRef, {
      status: decision,
      reviewedByUid: reviewerUid,
      reviewedAt: timestamp,
      updatedAt: timestamp
    });
  });
}

export async function listRaimeiAnnouncements(deps) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "announcements"),
    deps.orderBy("createdAt", "desc"),
    deps.limit ? deps.limit(50) : 50
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createRaimeiAnnouncement(deps, input) {
  const uid = await assertRaimeiAdminSiteManager(deps);
  const record = createAnnouncementRecord({ uid, ...input });
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const reference = await deps.addDoc(deps.collection(deps.db, "clubs", clubId, "announcements"), {
    ...record,
    createdAt: deps.serverTimestamp(),
    updatedAt: deps.serverTimestamp()
  });
  return { id: reference.id, ...record };
}

export async function listRaimeiClubKnowledge(deps) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "knowledge"),
    deps.orderBy("updatedAt", "desc"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createRaimeiClubKnowledge(deps, input) {
  const uid = await assertRaimeiAdminSiteManager(deps);
  const record = createClubKnowledgeRecord({ uid, ...input });
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const reference = await deps.addDoc(deps.collection(deps.db, "clubs", clubId, "knowledge"), {
    ...record,
    createdAt: deps.serverTimestamp(),
    updatedAt: deps.serverTimestamp()
  });
  return { id: reference.id, ...record };
}


export async function listRaimeiClubHistory(deps) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "history"),
    deps.orderBy("occurredAt", "desc"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createRaimeiClubHistory(deps, input) {
  const uid = await assertRaimeiAdminSiteManager(deps);
  const record = createClubHistoryRecord({ uid, ...input });
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const reference = await deps.addDoc(deps.collection(deps.db, "clubs", clubId, "history"), {
    ...record, createdAt: deps.serverTimestamp()
  });
  return { id: reference.id, ...record };
}

export async function listRaimeiBandMembers(deps, bandId) {
  await assertRaimeiAdminSiteManager(deps);
  if (!bandId || typeof bandId !== "string") throw new Error("バンドIDが不正です。");
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "bands", bandId, "members"),
    deps.where("status", "==", "active"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ uid: item.id, ...item.data() }));
}

export async function listRaimeiBandEquipment(deps, bandId) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "bands", bandId, "equipment"),
    deps.orderBy("name", "asc"),
    deps.limit ? deps.limit(200) : 200
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createRaimeiBandEquipment(deps, bandId, input) {
  const uid = await assertRaimeiAdminSiteManager(deps);
  const record = createEquipmentRecord({ uid, ...input });
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const reference = await deps.addDoc(deps.collection(deps.db, "clubs", clubId, "bands", bandId, "equipment"), {
    ...record,
    createdAt: deps.serverTimestamp(),
    updatedAt: deps.serverTimestamp()
  });
  return { id: reference.id, ...record };
}

export async function updateRaimeiBandEquipmentStatus(deps, bandId, equipmentId, status) {
  const uid = await assertRaimeiAdminSiteManager(deps);
  if (!EQUIPMENT_STATES.includes(status)) throw new Error("機材状態が不正です。");
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  await deps.updateDoc(deps.doc(deps.db, "clubs", clubId, "bands", bandId, "equipment", equipmentId), {
    status,
    updatedByUid: uid,
    updatedAt: deps.serverTimestamp()
  });
}

export async function listRaimeiBandTroubles(deps, bandId) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "bands", bandId, "troubles"),
    deps.orderBy("createdAt", "desc"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function listRaimeiBandTroubleUpdates(deps, bandId, troubleId) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const parent = deps.doc(deps.db, "clubs", clubId, "bands", bandId, "troubles", troubleId);
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(parent, "updates"),
    deps.orderBy("createdAt", "asc"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function reportRaimeiBandTrouble(deps, bandId, input) {
  const uid = await assertRaimeiAdminSiteManager(deps);
  const record = createTroubleRecord({ uid, ...input });
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const parentRef = deps.doc(deps.collection(deps.db, "clubs", clubId, "bands", bandId, "troubles"));
  const updateRef = deps.doc(deps.collection(parentRef, "updates"));
  const batch = deps.writeBatch(deps.db);
  const timestamp = deps.serverTimestamp();
  batch.set(parentRef, {
    ...record,
    updatedByUid: uid,
    initialUpdateId: updateRef.id,
    lastUpdateId: updateRef.id,
    createdAt: timestamp,
    updatedAt: timestamp
  });
  batch.set(updateRef, {
    action: "reported",
    actorUid: uid,
    createdByUid: uid,
    previousFieldStatus: null,
    fieldStatus: "open",
    previousInvestigationStatus: null,
    investigationStatus: "not_started",
    note: record.description.slice(0, 1000),
    createdAt: timestamp
  });
  await batch.commit();
  return { id: parentRef.id, ...record };
}

export async function updateRaimeiBandTroubleStatuses(deps, bandId, troubleId, fieldStatus, investigationStatus, note = "") {
  const uid = await assertRaimeiAdminSiteManager(deps);
  if (!validateTroubleStatuses(fieldStatus, investigationStatus)) throw new Error("トラブル状態が不正です。");
  const safeNote = String(note || "").trim();
  if (safeNote.length > 1000) throw new Error("対応メモは1000文字以内です。");
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const parentRef = deps.doc(deps.db, "clubs", clubId, "bands", bandId, "troubles", troubleId);
  const parentSnapshot = await deps.getDoc(parentRef);
  if (!parentSnapshot.exists()) throw new Error("トラブル記録が見つかりません。");
  const previous = parentSnapshot.data();
  if (previous.fieldStatus === fieldStatus && previous.investigationStatus === investigationStatus && !safeNote) {
    return { unchanged: true };
  }
  const updateRef = deps.doc(deps.collection(parentRef, "updates"));
  const batch = deps.writeBatch(deps.db);
  const timestamp = deps.serverTimestamp();
  batch.update(parentRef, {
    fieldStatus,
    investigationStatus,
    updatedByUid: uid,
    lastUpdateId: updateRef.id,
    updatedAt: timestamp
  });
  batch.set(updateRef, {
    action: "status_change",
    actorUid: uid,
    createdByUid: uid,
    previousFieldStatus: previous.fieldStatus,
    fieldStatus,
    previousInvestigationStatus: previous.investigationStatus,
    investigationStatus,
    note: safeNote,
    createdAt: timestamp
  });
  await batch.commit();
  return { updateId: updateRef.id };
}

export async function listRaimeiBandKnowledge(deps, bandId) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "bands", bandId, "knowledge"),
    deps.orderBy("updatedAt", "desc"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createRaimeiBandKnowledge(deps, bandId, input) {
  const uid = await assertRaimeiAdminSiteManager(deps);
  const record = createBandKnowledgeRecord({ uid, ...input });
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const reference = await deps.addDoc(deps.collection(deps.db, "clubs", clubId, "bands", bandId, "knowledge"), {
    ...record,
    createdAt: deps.serverTimestamp(),
    updatedAt: deps.serverTimestamp()
  });
  return { id: reference.id, ...record };
}

export async function listRaimeiBandEvents(deps, bandId) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "bands", bandId, "events"),
    deps.orderBy("occurredAt", "desc"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createRaimeiBandEvent(deps, bandId, input) {
  const uid = await assertRaimeiAdminSiteManager(deps);
  const record = createBandEventRecord({ uid, ...input });
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const reference = await deps.addDoc(deps.collection(deps.db, "clubs", clubId, "bands", bandId, "events"), {
    ...record,
    occurredAt: deps.Timestamp.fromDate(record.occurredAt),
    createdAt: deps.serverTimestamp(),
    updatedAt: deps.serverTimestamp()
  });
  return { id: reference.id, ...record };
}


export async function listRaimeiActiveClubMembers(deps) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "members"),
    deps.where("status", "==", "active"),
    deps.limit ? deps.limit(200) : 200
  ));
  return snapshot.docs.map((item) => ({ uid: item.id, ...item.data() }));
}

export async function listRaimeiTimetableEntries(deps) {
  await assertRaimeiAdminSiteManager(deps);
  const clubId = deps.clubId || DEFAULT_CLUB_ID;
  const snapshot = await deps.getDocs(deps.query(
    deps.collection(deps.db, "clubs", clubId, "timetables"),
    deps.orderBy("startAt", "asc"),
    deps.limit ? deps.limit(100) : 100
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}
