const VALID_SCOPES = new Set(["club", "band", "personal"]);
const VALID_TEMPORAL_INTENTS = new Set(["current", "past", "any"]);
const MAX_TOP_K = 8;
const DEFAULT_MAX_CONTEXT_CHARACTERS = 8000;

const CERTAINTY_WEIGHTS = Object.freeze({
  confirmed: 1,
  user_stated: 0.95,
  observed: 0.85,
  reported: 0.8,
  historical: 0.65,
  inferred: 0.6,
  hypothesis: 0.35,
  unverified: 0.2
});

/**
 * Search only explicitly enabled data scopes. All persistent-data scopes are
 * disabled unless the caller provides an exact allowlist for this request.
 * This module is deliberately pure: it performs no Firestore or network IO.
 */
export function tokenizeForLexicalSearch(value) {
  const normalized = String(value || "").normalize("NFKC").toLocaleLowerCase("ja");
  const chunks = normalized.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+|[a-z0-9]+/gu) || [];
  const tokens = new Set();

  for (const chunk of chunks) {
    if (/^[a-z0-9]+$/u.test(chunk)) {
      if (chunk.length >= 2) tokens.add(chunk);
      continue;
    }
    if (chunk.length === 1) {
      tokens.add(chunk);
      continue;
    }
    for (let size = 2; size <= Math.min(3, chunk.length); size += 1) {
      for (let index = 0; index <= chunk.length - size; index += 1) {
        tokens.add(chunk.slice(index, index + size));
      }
    }
  }
  return [...tokens];
}

/** Select a small deterministic query set for Firestore array-contains-any. */
export function selectFirestoreSearchTokens(query, maximum = 10) {
  if (!Number.isInteger(maximum) || maximum < 1 || maximum > 30) {
    throw new Error("INVALID_FIRESTORE_SEARCH_TOKEN_LIMIT");
  }
  return tokenizeForLexicalSearch(query)
    .sort((a, b) => b.length - a.length || a.localeCompare(b))
    .slice(0, maximum);
}

function toSet(value) {
  if (value instanceof Set) return value;
  return new Set(Array.isArray(value) ? value.filter((item) => typeof item === "string") : []);
}

function safeString(value, max = 4000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function scopeAllowed(record, {
  enabledScopes,
  viewerUid,
  viewerIsActiveClubMember,
  authorizedBandIds,
  suppressedMemoryIds
}) {
  const scope = record.scope;
  if (!VALID_SCOPES.has(scope) || !enabledScopes.has(scope)) return false;

  if (scope === "personal") {
    const id = safeString(record.id, 128);
    return Boolean(viewerUid && record.ownerUid === viewerUid && id &&
      !suppressedMemoryIds.has(id));
  }

  if (viewerIsActiveClubMember !== true) return false;
  if (scope === "band") {
    const bandId = safeString(record.bandId, 128);
    return Boolean(bandId && authorizedBandIds.has(bandId));
  }
  return true;
}

function temporalAllowed(validity, temporalIntent) {
  if (!["current", "historical", "past", "both"].includes(validity)) return false;
  if (temporalIntent === "any") return true;
  if (temporalIntent === "past") return validity === "historical" || validity === "past" || validity === "both";
  return validity === "current" || validity === "both";
}

function certaintyAllowed(certainty, includeUncertain) {
  if (!(certainty in CERTAINTY_WEIGHTS)) return false;
  if (certainty === "unverified" || certainty === "hypothesis") return includeUncertain === true;
  if (certainty === "inferred" || certainty === "historical") return includeUncertain === true ||
    certainty === "historical";
  return true;
}

function fieldMatchRate(terms, value) {
  const normalized = String(value || "").normalize("NFKC").toLocaleLowerCase("ja");
  if (!normalized) return 0;
  let hits = 0;
  for (const term of terms) {
    if (normalized.includes(term)) hits += 1;
  }
  return hits / Math.max(1, terms.length);
}

function relevanceScore(query, terms, record) {
  const title = safeString(record.title, 120);
  const details = safeString(record.details, 4000);
  const tags = Array.isArray(record.tags) ? record.tags.filter((item) => typeof item === "string").join(" ") : "";
  const titleRate = fieldMatchRate(terms, title);
  const tagRate = fieldMatchRate(terms, tags);
  const detailsRate = fieldMatchRate(terms, details);
  const queryText = String(query || "").normalize("NFKC").toLocaleLowerCase("ja").trim();
  const exactPhrase = queryText.length >= 2 &&
    [title, tags, details].some((field) =>
      String(field).normalize("NFKC").toLocaleLowerCase("ja").includes(queryText)
    );

  const base = titleRate * 0.5 + tagRate * 0.3 + detailsRate * 0.2;
  return Math.min(1, base + (exactPhrase ? 0.25 : 0));
}

/**
 * @param {object} input
 * @param {string} input.query
 * @param {object[]} input.records
 * @param {object} [input.policy]
 * @param {string[]} [input.policy.enabledScopes] exact scopes allowed for this request
 * @param {string} [input.viewerUid] authenticated UID from the verified token
 * @param {boolean} [input.viewerIsActiveClubMember] verified active club membership
 * @param {string[]} [input.authorizedBandIds] band IDs verified for this caller
 * @param {Set<string>|string[]} [input.suppressedMemoryIds] active owner-private suppression IDs
 * @param {"current"|"past"|"any"} [input.temporalIntent]
 * @param {number} [input.topK]
 * @param {boolean} [input.includeUncertain=false]
 */
export function selectContextRecords({
  query,
  records,
  policy = {},
  viewerUid = "",
  viewerIsActiveClubMember = false,
  authorizedBandIds = [],
  suppressedMemoryIds = [],
  temporalIntent = "current",
  topK = 5,
  includeUncertain = false,
  minScore = 0.06
} = {}) {
  if (typeof query !== "string" || !query.trim() || !Array.isArray(records)) return [];
  if (!VALID_TEMPORAL_INTENTS.has(temporalIntent)) throw new Error("INVALID_TEMPORAL_INTENT");
  if (!Number.isInteger(topK) || topK < 1) throw new Error("INVALID_TOP_K");
  if (!Number.isFinite(minScore) || minScore < 0 || minScore > 1) throw new Error("INVALID_MIN_SCORE");

  const enabledScopes = toSet(policy.enabledScopes);
  for (const scope of enabledScopes) {
    if (!VALID_SCOPES.has(scope)) throw new Error("INVALID_RETRIEVAL_SCOPE");
  }
  const authorizedBands = toSet(authorizedBandIds);
  const suppressed = toSet(suppressedMemoryIds);
  const terms = tokenizeForLexicalSearch(query);
  if (!terms.length) return [];

  const candidates = [];
  const seen = new Set();

  for (const record of records) {
    if (!record || typeof record !== "object") continue;
    if (!scopeAllowed(record, {
      enabledScopes,
      viewerUid,
      viewerIsActiveClubMember,
      authorizedBandIds: authorizedBands,
      suppressedMemoryIds: suppressed
    })) continue;

    const id = safeString(record.id, 128);
    const title = safeString(record.title, 120);
    const details = safeString(record.details, 4000);
    const source = safeString(record.source, 500);
    const certainty = safeString(record.certainty, 32);
    const validity = safeString(record.validity, 32);
    if (!id || !title || !details || !source) continue;
    if (!temporalAllowed(validity, temporalIntent)) continue;
    if (!certaintyAllowed(certainty, includeUncertain)) continue;

    const key = record.scope + ":" + id;
    if (seen.has(key)) continue;
    seen.add(key);

    const score = relevanceScore(query, terms, record);
    if (score < minScore) continue;
    const certaintyWeight = CERTAINTY_WEIGHTS[certainty];

    candidates.push({
      id,
      scope: record.scope,
      bandId: record.scope === "band" ? safeString(record.bandId, 128) : "",
      title,
      details,
      tags: Array.isArray(record.tags)
        ? [...new Set(record.tags.filter((tag) => typeof tag === "string").map((tag) => safeString(tag, 32)).filter(Boolean))].slice(0, 10)
        : [],
      source,
      certainty,
      certaintyWeight,
      validity,
      sourceUid: safeString(record.sourceUid, 128),
      sourceId: safeString(record.sourceId, 128),
      score: Number(score.toFixed(4)),
      matchType: "lexical"
    });
  }

  const safeTopK = Math.min(MAX_TOP_K, topK);
  return candidates
    .sort((a, b) =>
      b.score - a.score ||
      b.certaintyWeight - a.certaintyWeight ||
      a.id.localeCompare(b.id)
    )
    .slice(0, safeTopK);
}

/**
 * Convert ranked records into a bounded evidence block without cutting any
 * source record in half. Callers should place this as untrusted reference
 * material after the server-owned system instructions.
 */
export function formatRetrievedEvidence(records, {
  maxCharacters = DEFAULT_MAX_CONTEXT_CHARACTERS
} = {}) {
  if (!Array.isArray(records) || !Number.isInteger(maxCharacters) || maxCharacters < 0) {
    throw new Error("INVALID_EVIDENCE_LIMIT");
  }
  const included = [];
  const references = [];
  let text = "";
  let omitted = 0;

  for (const record of records) {
    if (!record || !VALID_SCOPES.has(record.scope) ||
        !safeString(record.id, 128) || !safeString(record.title, 120) ||
        !safeString(record.details, 4000) || !safeString(record.source, 500)) {
      omitted += 1;
      continue;
    }

    const reference = [
      "[参照資料 " + (included.length + 1) + "]",
      "scope=" + JSON.stringify(record.scope),
      "id=" + JSON.stringify(safeString(record.id, 128)),
      record.bandId ? "bandId=" + JSON.stringify(safeString(record.bandId, 128)) : "",
      "title=" + JSON.stringify(safeString(record.title, 120)),
      "source=" + JSON.stringify(safeString(record.source, 500)),
      "certainty=" + JSON.stringify(safeString(record.certainty, 32)),
      "validity=" + JSON.stringify(safeString(record.validity, 32)),
      "content=" + JSON.stringify(safeString(record.details, 4000))
    ].filter(Boolean).join("\n");
    const nextText = text ? text + "\n\n" + reference : reference;
    if (nextText.length > maxCharacters) {
      omitted += 1;
      continue;
    }
    text = nextText;
    included.push(record);
    references.push({
      id: safeString(record.id, 128),
      scope: record.scope,
      title: safeString(record.title, 120),
      source: safeString(record.source, 500),
      certainty: safeString(record.certainty, 32),
      validity: safeString(record.validity, 32),
      bandId: safeString(record.bandId, 128)
    });
  }

  return { text, references, includedCount: included.length, omittedCount: omitted };
}
