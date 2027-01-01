import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";

function fail(code) {
  throw new Error(code);
}

/**
 * Load the operator-supplied, private legacy Rules base without ever falling
 * back to the public synthetic fixture. The input is kept in memory and is
 * never copied into the repository or written to a generated file.
 */
export async function loadPrivateLegacyRulesInput({ providedPath, syntheticFixturePath } = {}) {
  if (typeof providedPath !== "string" || !providedPath.trim()) {
    fail("PRIVATE_BASE_RULES_PATH_REQUIRED");
  }
  if (!path.isAbsolute(providedPath)) {
    fail("PRIVATE_BASE_RULES_PATH_MUST_BE_ABSOLUTE");
  }
  if (typeof syntheticFixturePath !== "string" || !syntheticFixturePath.trim()) {
    fail("SYNTHETIC_FIXTURE_PATH_REQUIRED");
  }

  const [privatePath, fixturePath] = await Promise.all([
    realpath(providedPath),
    realpath(syntheticFixturePath)
  ]);
  if (privatePath === fixturePath) {
    fail("PRIVATE_BASE_RULES_CANNOT_BE_SYNTHETIC_FIXTURE");
  }

  const [fileInfo, content, fixtureContent] = await Promise.all([
    stat(privatePath),
    readFile(privatePath, "utf8"),
    readFile(fixturePath, "utf8")
  ]);
  if (!fileInfo.isFile() || fileInfo.size === 0 || !content.trim()) {
    fail("PRIVATE_BASE_RULES_FILE_EMPTY_OR_NOT_REGULAR");
  }

  const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");
  const digest = sha256(content);
  if (digest === sha256(fixtureContent)) {
    fail("PRIVATE_BASE_RULES_MATCH_SYNTHETIC_FIXTURE");
  }

  const lineCount = content.split(/\r\n|\n|\r/).length -
    (/(?:\r\n|\n|\r)$/.test(content) ? 1 : 0);
  return Object.freeze({
    path: privatePath,
    content,
    byteLength: Buffer.byteLength(content, "utf8"),
    lineCount,
    sha256: digest
  });
}
