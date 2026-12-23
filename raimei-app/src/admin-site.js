const DEFAULT_CLUB_ID = "light-music-club";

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
  const isSystemAdmin = admin?.uid === uid && admin?.enabled === true && admin?.role === "system_admin";
  const hasLegacySystemAdminGrant = legacyAdmin?.enabled === true &&
    (!Object.hasOwn(legacyAdmin, "role") || legacyAdmin.role === "system_admin");
  const isClubManager = member?.uid === uid && member?.status === "active" &&
    ["teacher", "club_admin"].includes(member?.role);

  if (!isSystemAdmin && !hasLegacySystemAdminGrant && !isClubManager) {
    throw new Error("新Raimeiの管理者権限がありません。System Adminまたは有効な部活管理者だけが操作できます。");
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
