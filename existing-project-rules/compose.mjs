import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_OVERLAY = path.join(here, "firestore.rules.overlay");

function findDocumentsBlockEnd(source) {
  const marker = "match /databases/{database}/documents";
  const markerIndex = source.indexOf(marker);
  if (markerIndex < 0) throw new Error("BASE_RULES_DOCUMENTS_MATCH_NOT_FOUND");
  const openIndex = source.indexOf("{", markerIndex + marker.length);
  if (openIndex < 0) throw new Error("BASE_RULES_DOCUMENTS_BLOCK_NOT_OPEN");

  let depth = 0;
  let state = "code";
  let quote = "";
  let escaped = false;

  for (let index = openIndex; index < source.length; index += 1) {
    const current = source[index];
    const next = source[index + 1];

    if (state === "line-comment") {
      if (current === "\n") state = "code";
      continue;
    }
    if (state === "block-comment") {
      if (current === "*" && next === "/") {
        state = "code";
        index += 1;
      }
      continue;
    }
    if (state === "string") {
      if (escaped) {
        escaped = false;
      } else if (current === "\\") {
        escaped = true;
      } else if (current === quote) {
        state = "code";
      }
      continue;
    }

    if (current === "/" && next === "/") {
      state = "line-comment";
      index += 1;
      continue;
    }
    if (current === "/" && next === "*") {
      state = "block-comment";
      index += 1;
      continue;
    }
    if (current === "'" || current === '"') {
      state = "string";
      quote = current;
      escaped = false;
      continue;
    }
    if (current === "{") depth += 1;
    if (current === "}") {
      depth -= 1;
      if (depth === 0) return index;
      if (depth < 0) throw new Error("BASE_RULES_BRACE_UNBALANCED");
    }
  }
  throw new Error("BASE_RULES_DOCUMENTS_BLOCK_UNCLOSED");
}

export function composeExistingProjectRules(baseRules, overlayRules) {
  if (typeof baseRules !== "string" || typeof overlayRules !== "string") {
    throw new TypeError("RULES_MUST_BE_STRINGS");
  }
  const requiredBaseMarkers = [
    "function signedIn()",
    "function isAdmin()",
    "match /light_admins/{uid}",
    "match /{document=**}"
  ];
  for (const marker of requiredBaseMarkers) {
    if (!baseRules.includes(marker)) throw new Error("UNEXPECTED_BASE_RULES_MISSING:" + marker);
  }
  const overlayCode = overlayRules
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");
  for (const marker of [
    "rules_version",
    "service cloud.firestore",
    "match /databases/{database}/documents"
  ]) {
    if (overlayCode.includes(marker)) {
      throw new Error("OVERLAY_CONTAINS_FORBIDDEN_WRAPPER_OR_LEGACY_PATH:" + marker);
    }
  }
  // Prevent the additive overlay from shadowing existing legacy collections,
  // while allowing the explicitly approved light_avatar_* storage namespace
  // used by the existing Admin site.
  const forbiddenLegacyPath = /match\\s+\\/light_(?:users|admins|memories|memory_files|images|bands|band_members|system|history|history_edits|photo_edits|public_settings|avatar_config_old|avatar_files_old)\\b/;
  if (forbiddenLegacyPath.test(overlayCode)) {
    throw new Error("OVERLAY_CONTAINS_FORBIDDEN_WRAPPER_OR_LEGACY_PATH:legacy-light-collection");
  }
  if (!overlayRules.includes("function raimeiSystemAdmin()") ||
      !overlayRules.includes("function raimeiLegacySystemAdmin()") ||
      !overlayRules.includes("function raimeiLegacyTeacher()") ||
      !overlayRules.includes("match /users/{uid}") ||
      !overlayRules.includes("match /clubs/{clubId}")) {
    throw new Error("OVERLAY_MISSING_EXPECTED_RULES");
  }
  if (baseRules.includes("function raimeiSystemAdmin()") ||
      baseRules.includes("match /users/{uid}") ||
      baseRules.includes("match /clubs/{clubId}")) {
    throw new Error("BASE_ALREADY_CONTAINS_OVERLAY_PATHS");
  }

  const closeIndex = findDocumentsBlockEnd(baseRules);
  const documentsMarker = "match /databases/{database}/documents";
  const documentsStart = baseRules.indexOf(documentsMarker);
  const documentsOpen = baseRules.indexOf("{", documentsStart + documentsMarker.length);
  const catchAllMarker = "match /{document=**}";
  const catchAllIndex = baseRules.indexOf(catchAllMarker, documentsOpen + 1);
  if (catchAllIndex < 0 || catchAllIndex >= closeIndex) {
    throw new Error("BASE_LEGACY_CATCH_ALL_NOT_FOUND_INSIDE_DOCUMENTS_BLOCK");
  }
  if (baseRules.indexOf(catchAllMarker, catchAllIndex + catchAllMarker.length) >= 0) {
    throw new Error("BASE_HAS_MULTIPLE_CATCH_ALL_MATCHES");
  }

  const insertion = "\n\n    // ---- Raimei additive rules (legacy light_* matches remain unchanged) ----\n" +
    overlayRules.trimEnd() + "\n\n    ";
  // Place additive rules before the catch-all so the legacy catch-all remains
  // visibly last. Firestore still ORs overlapping allow expressions.
  return baseRules.slice(0, catchAllIndex) + insertion + baseRules.slice(catchAllIndex);
}

function readOption(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
}

async function main() {
  const args = process.argv.slice(2);
  const basePath = readOption(args, "--base");
  const outputPath = readOption(args, "--out");
  const overlayPath = readOption(args, "--overlay") || DEFAULT_OVERLAY;

  if (!basePath || !outputPath) {
    throw new Error("USAGE: node compose.mjs --base <current-firestore.rules> --out <combined.rules> [--overlay <overlay-file>]");
  }
  const base = await readFile(path.resolve(basePath), "utf8");
  const overlay = await readFile(path.resolve(overlayPath), "utf8");
  const combined = composeExistingProjectRules(base, overlay);
  await writeFile(path.resolve(outputPath), combined, { encoding: "utf8", flag: "wx" });
  process.stdout.write("Composed rules written to " + path.resolve(outputPath) + "\n");
  process.stdout.write("No Firebase deployment was performed. Review and Emulator-test before any publication.\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(String(error?.message || error) + "\n");
    process.exitCode = 1;
  });
}
