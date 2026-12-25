const MAX_INDEX_TOKENS = 96;

export function tokenizeKnowledgeText(value) {
  const normalized = String(value || "").normalize("NFKC").toLocaleLowerCase("ja");
  const chunks = normalized.match(/[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー]+|[a-z0-9]+/gu) || [];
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

/**
 * Build a bounded, deterministic token index for Firestore array-contains-any.
 * Title and tags are prioritized so long descriptions cannot crowd out names.
 */
export function createKnowledgeSearchTokens({ title, details, tags = [] } = {}) {
  const priority = tokenizeKnowledgeText([
    typeof title === "string" ? title : "",
    ...(Array.isArray(tags) ? tags.filter((tag) => typeof tag === "string") : [])
  ].join(" "));
  const body = tokenizeKnowledgeText(typeof details === "string" ? details : "");
  const result = [];
  const seen = new Set();
  for (const token of [...priority, ...body]) {
    if (!token || seen.has(token)) continue;
    seen.add(token);
    result.push(token);
    if (result.length >= MAX_INDEX_TOKENS) break;
  }
  return result;
}
