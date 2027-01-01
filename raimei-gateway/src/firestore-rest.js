import { selectFirestoreSearchTokens } from "./context-retrieval.js";

const FIRESTORE_ROOT = "https://firestore.googleapis.com/v1";
const MAX_CONTEXT_CHARACTERS = 20000;

function validSegment(value) {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= 1500 &&
    !value.includes("/") &&
    value !== "." &&
    value !== "..";
}

function encodePath(path) {
  const segments = String(path || "").split("/");
  if (!segments.length || segments.some((segment) => !validSegment(segment))) {
    throw new Error("INVALID_DOCUMENT_PATH");
  }
  return segments.map(encodeURIComponent).join("/");
}

export function getStringField(document, fieldName) {
  const value = document?.fields?.[fieldName];
  return typeof value?.stringValue === "string" ? value.stringValue : "";
}

function documentUrl(projectId, path) {
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(String(projectId || ""))) {
    throw new Error("INVALID_FIREBASE_PROJECT_ID");
  }
  return FIRESTORE_ROOT + "/projects/" + encodeURIComponent(projectId) +
    "/databases/(default)/documents/" + encodePath(path);
}

async function authorizedFetch(url, idToken, fetcher) {
  const response = await fetcher(url, {
    method: "GET",
    headers: {
      authorization: "Bearer " + idToken,
      accept: "application/json"
    }
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("FIRESTORE_READ_FAILED");
  return response.json();
}

export async function getUserScopedDocument({
  projectId,
  path,
  idToken,
  fetcher = fetch
}) {
  if (typeof idToken !== "string" || idToken.length < 20) {
    throw new Error("MISSING_ID_TOKEN");
  }
  return authorizedFetch(documentUrl(projectId, path), idToken, fetcher);
}

async function listUserScopedDocuments({
  projectId,
  path,
  idToken,
  fetcher = fetch,
  pageSize = 12,
  fieldPaths = []
}) {
  const safePageSize = Math.max(1, Math.min(20, Math.floor(pageSize)));
  const query = new URLSearchParams({
    pageSize: String(safePageSize),
    orderBy: "createdAt desc"
  });
  for (const fieldPath of fieldPaths) {
    if (typeof fieldPath !== "string" || !fieldPath) {
      throw new Error("INVALID_DOCUMENT_FIELD_MASK");
    }
    query.append("mask.fieldPaths", fieldPath);
  }
  const url = documentUrl(projectId, path) + "?" + query.toString();
  const result = await authorizedFetch(url, idToken, fetcher);
  return Array.isArray(result?.documents) ? result.documents : [];
}

function getStringArrayField(document, fieldName, maximum = 20) {
  const values = document?.fields?.[fieldName]?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values
    .slice(0, maximum)
    .map((item) => item?.stringValue)
    .filter((item) => typeof item === "string");
}

function decodeClubKnowledgeDocument(document) {
  const id = documentId(document);
  return {
    id,
    scope: "club",
    title: getStringField(document, "title"),
    details: getStringField(document, "details"),
    tags: getStringArrayField(document, "tags", 10),
    source: getStringField(document, "source"),
    certainty: getStringField(document, "certainty"),
    validity: getStringField(document, "validity"),
    sourceUid: getStringField(document, "createdByUid"),
    sourceId: id
  };
}

/**
 * Query only the club-common knowledge token index. The caller must first
 * verify active membership; Firestore Rules independently enforce the same
 * membership boundary for this ID-token-authenticated read.
 */
export async function searchClubKnowledgeRecords({
  projectId,
  clubId,
  idToken,
  queryText,
  fetcher = fetch,
  maxResults = 25
}) {
  if (!validSegment(clubId)) throw new Error("INVALID_DOCUMENT_PATH");
  if (typeof idToken !== "string" || idToken.length < 20) throw new Error("MISSING_ID_TOKEN");
  if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > 30) {
    throw new Error("INVALID_KNOWLEDGE_RESULT_LIMIT");
  }

  const tokens = selectFirestoreSearchTokens(queryText, 10);
  if (!tokens.length) return [];

  const url = documentUrl(projectId, "clubs/" + clubId) + ":runQuery";
  const response = await fetcher(url, {
    method: "POST",
    headers: {
      authorization: "Bearer " + idToken,
      accept: "application/json",
      "content-type": "application/json"
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "knowledge" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "searchTokens" },
            op: "ARRAY_CONTAINS_ANY",
            value: { arrayValue: { values: tokens.map((token) => ({ stringValue: token })) } }
          }
        },
        limit: maxResults
      }
    })
  });
  if (!response.ok) throw new Error("KNOWLEDGE_SEARCH_FAILED");

  const payload = await response.json();
  if (!Array.isArray(payload)) throw new Error("INVALID_KNOWLEDGE_SEARCH_RESPONSE");
  return payload
    .map((item) => item?.document)
    .filter((document) => document && typeof document.name === "string")
    .slice(0, maxResults)
    .map(decodeClubKnowledgeDocument);
}

function documentId(document) {
  const name = String(document?.name || "");
  const parts = name.split("/");
  return parts[parts.length - 1] || "";
}

function normalizeHistory(documents, clientMessageId) {
  const chronological = [...documents].reverse();
  const latest = chronological[chronological.length - 1];
  if (!latest) throw new Error("MESSAGE_NOT_LATEST");

  const latestId = documentId(latest);
  const latestRole = getStringField(latest, "role");
  const deterministicAssistantId = "assistant_" + clientMessageId;
  const isCompletedRetry =
    latestId === deterministicAssistantId &&
    latestRole === "assistant" &&
    getStringField(latest, "replyToMessageId") === clientMessageId;

  let historyDocuments = chronological;
  let completedAssistantMessage = null;
  if (isCompletedRetry) {
    // Preserve the exact saved assistant document for idempotent response
    // handling, but omit it from reconstructed model history.
    const repliedTo = chronological[chronological.length - 2];
    if (!repliedTo || documentId(repliedTo) !== clientMessageId ||
        getStringField(repliedTo, "role") !== "user") {
      throw new Error("MESSAGE_NOT_LATEST");
    }
    completedAssistantMessage = latest;
    historyDocuments = chronological.slice(0, -1);
  } else if (latestId !== clientMessageId || latestRole !== "user") {
    throw new Error("MESSAGE_NOT_LATEST");
  }

  const allowed = historyDocuments.filter((document) => {
    const role = getStringField(document, "role");
    return role === "user" || role === "assistant";
  });

  const selected = allowed.slice(-12);
  const history = [];
  let remaining = MAX_CONTEXT_CHARACTERS;

  for (let index = selected.length - 1; index >= 0; index -= 1) {
    const role = getStringField(selected[index], "role");
    const fullText = getStringField(selected[index], "text").trim();
    if (!fullText) continue;
    if (fullText.length > remaining) {
      // Never cut through a message: truncation could remove a PII field label
      // and leave a name or identifier behind for the masking stage.
      if (index === selected.length - 1) throw new Error("MESSAGE_TOO_LONG");
      break;
    }
    history.unshift({ role, content: fullText });
    remaining -= fullText.length;
  }

  if (!history.length || history[history.length - 1].role !== "user") {
    throw new Error("MESSAGE_NOT_LATEST");
  }
  return { history, completedAssistantMessage };
}


/**
 * Revalidate only the authorization boundary and newest message before
 * persisting an inference result. The full 12-message context was already
 * loaded before inference; re-reading and rebuilding it here adds payload
 * without strengthening the latest-turn check.
 */
export async function loadAuthorizedChatSnapshot({
  projectId,
  clubId,
  uid,
  idToken,
  conversationId,
  clientMessageId,
  fetcher = fetch
}) {
  if (!validSegment(clubId) || !validSegment(uid) ||
      !validSegment(conversationId) || !validSegment(clientMessageId)) {
    throw new Error("INVALID_DOCUMENT_PATH");
  }

  const [member, conversation] = await Promise.all([
    getUserScopedDocument({
      projectId,
      path: "clubs/" + clubId + "/members/" + uid,
      idToken,
      fetcher
    }),
    getUserScopedDocument({
      projectId,
      path: "users/" + uid + "/conversations/" + conversationId,
      idToken,
      fetcher
    })
  ]);
  if (!member || getStringField(member, "status") !== "active") {
    throw new Error("NOT_ACTIVE_MEMBER");
  }
  if (!conversation ||
      getStringField(conversation, "ownerUid") !== uid ||
      getStringField(conversation, "status") !== "active") {
    throw new Error("CONVERSATION_NOT_AVAILABLE");
  }

  const latestDocuments = await listUserScopedDocuments({
    projectId,
    path: "users/" + uid + "/conversations/" + conversationId + "/messages",
    idToken,
    fetcher,
    pageSize: 1,
    fieldPaths: ["role", "replyToMessageId"]
  });
  const latest = latestDocuments[0];
  if (!latest) throw new Error("MESSAGE_NOT_LATEST");

  const latestId = documentId(latest);
  const latestRole = getStringField(latest, "role");
  const completedAssistantId = "assistant_" + clientMessageId;
  const isCurrentUserMessage = latestId === clientMessageId && latestRole === "user";
  const isCompletedRetry =
    latestId === completedAssistantId &&
    latestRole === "assistant" &&
    getStringField(latest, "replyToMessageId") === clientMessageId;
  if (!isCurrentUserMessage && !isCompletedRetry) {
    throw new Error("MESSAGE_NOT_LATEST");
  }

  return {
    uid,
    conversationId,
    conversationMode: getStringField(conversation, "mode") || "auto",
    conversationUpdateTime: conversation.updateTime,
    assistantMessageId: completedAssistantId
  };
}

export async function loadAuthorizedChatContext({
  projectId,
  clubId,
  uid,
  idToken,
  conversationId,
  clientMessageId,
  fetcher = fetch
}) {
  if (!validSegment(clubId) || !validSegment(uid) ||
      !validSegment(conversationId) || !validSegment(clientMessageId)) {
    throw new Error("INVALID_DOCUMENT_PATH");
  }

  // Both reads are restricted by Firebase Rules to this authenticated
  // UID. Fetch them concurrently, then preserve the same validation order:
  // membership must be active before message history or knowledge is read.
  const [member, conversation] = await Promise.all([
    getUserScopedDocument({
      projectId,
      path: "clubs/" + clubId + "/members/" + uid,
      idToken,
      fetcher
    }),
    getUserScopedDocument({
      projectId,
      path: "users/" + uid + "/conversations/" + conversationId,
      idToken,
      fetcher
    })
  ]);
  if (!member || getStringField(member, "status") !== "active") {
    throw new Error("NOT_ACTIVE_MEMBER");
  }
  if (
    !conversation ||
    getStringField(conversation, "ownerUid") !== uid ||
    getStringField(conversation, "status") !== "active"
  ) {
    throw new Error("CONVERSATION_NOT_AVAILABLE");
  }

  const messageDocuments = await listUserScopedDocuments({
    projectId,
    path: "users/" + uid + "/conversations/" + conversationId + "/messages",
    idToken,
    fetcher,
    pageSize: 12
  });

  return {
    uid,
    conversationId,
    conversationMode: getStringField(conversation, "mode") || "auto",
    conversationUpdateTime: conversation.updateTime,
    ...normalizeHistory(messageDocuments, clientMessageId),
    assistantMessageId: "assistant_" + clientMessageId
  };
}
