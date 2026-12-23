import test from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import os from "node:os";
import path from "node:path";
import { loadPrivateLegacyRulesInput } from "../../existing-project-rules/private-rules-input.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../..");
const fixturePath = path.join(
  repoRoot,
  "existing-project-rules/tests/fixtures/light-legacy-baseline.rules"
);

test("private Rules loader requires an explicit source path", async () => {
  await assert.rejects(
    () => loadPrivateLegacyRulesInput({ syntheticFixturePath: fixturePath }),
    /PRIVATE_BASE_RULES_PATH_REQUIRED/
  );
});

test("private Rules loader rejects relative paths to prevent working-directory ambiguity", async () => {
  await assert.rejects(
    () => loadPrivateLegacyRulesInput({
      providedPath: "private-production.rules",
      syntheticFixturePath: fixturePath
    }),
    /PRIVATE_BASE_RULES_PATH_MUST_BE_ABSOLUTE/
  );
});

test("private Rules loader rejects the synthetic fixture and symlink-resolved identity", async () => {
  await assert.rejects(
    () => loadPrivateLegacyRulesInput({
      providedPath: fixturePath,
      syntheticFixturePath: fixturePath
    }),
    /PRIVATE_BASE_RULES_CANNOT_BE_SYNTHETIC_FIXTURE/
  );
});

test("private Rules loader rejects a byte-identical copy of the synthetic fixture", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "raimei-private-rules-test-"));
  try {
    const copiedFixture = path.join(tempDir, "copied-fixture.rules");
    await copyFile(fixturePath, copiedFixture);
    await assert.rejects(
      () => loadPrivateLegacyRulesInput({
        providedPath: copiedFixture,
        syntheticFixturePath: fixturePath
      }),
      /PRIVATE_BASE_RULES_MATCH_SYNTHETIC_FIXTURE/
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("private Rules loader accepts a distinct absolute file and reports stable metadata", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "raimei-private-rules-test-"));
  try {
    const privateFile = path.join(tempDir, "production-export.rules");
    const content = "rules_version = '2';\nservice cloud.firestore {}\n";
    await writeFile(privateFile, content, "utf8");
    const result = await loadPrivateLegacyRulesInput({
      providedPath: privateFile,
      syntheticFixturePath: fixturePath
    });
    assert.equal(result.content, content);
    assert.equal(result.byteLength, Buffer.byteLength(content, "utf8"));
    assert.equal(result.lineCount, 2);
    assert.match(result.sha256, /^[a-f0-9]{64}$/);
    assert.equal(result.path, await realpath(privateFile));
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});
