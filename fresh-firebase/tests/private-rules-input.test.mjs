import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFile, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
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
const strictRunnerPath = path.join(
  repoRoot,
  "fresh-firebase/scripts/run-existing-project-private-rules-emulator.mjs"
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

test("strict Emulator runner stops before launching Firebase CLI when the private source is absent", () => {
  const env = { ...process.env };
  delete env.RAIMEI_LEGACY_RULES_PATH;
  env.PATH = "";
  const result = spawnSync(process.execPath, [strictRunnerPath], {
    cwd: path.join(repoRoot, "fresh-firebase"),
    env,
    encoding: "utf8",
    timeout: 5000
  });

  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /PRIVATE RULES EMULATOR STOPPED: PRIVATE_BASE_RULES_PATH_REQUIRED/);
  assert.doesNotMatch(result.stdout + result.stderr, /Starting only the local Firestore Emulator/);
  assert.doesNotMatch(result.stdout + result.stderr, /synthetic fixture/i);
});

test("package scripts keep exact-private and synthetic Emulator commands separate", async () => {
  const packageJson = JSON.parse(await readFile(
    path.join(repoRoot, "fresh-firebase/package.json"),
    "utf8"
  ));
  const privateCommand = packageJson.scripts["test:existing-project:emulator"];
  const syntheticCommand = packageJson.scripts["test:existing-project:synthetic:emulator"];

  assert.equal(
    privateCommand,
    "node scripts/run-existing-project-private-rules-emulator.mjs"
  );
  assert.doesNotMatch(privateCommand, /synthetic|fixtures|firebase emulators:exec/i);
  assert.match(syntheticCommand, /^firebase emulators:exec /);
  assert.match(syntheticCommand, /npm run test:existing-project/);
});

test("compatibility test harness has an explicit fail-closed private-source branch", async () => {
  const harness = await readFile(
    path.join(repoRoot, "fresh-firebase/tests/existing-project-compatibility.test.mjs"),
    "utf8"
  );
  assert.match(harness, /process\.env\.RAIMEI_REQUIRE_PRIVATE_BASE === "1"/);
  assert.match(harness, /await loadPrivateLegacyRulesInput\(/);
  assert.match(harness, /privateLegacyRulesInput = privateBaseRequired[\s\S]*?await loadPrivateLegacyRulesInput\(/);
  assert.match(harness, /privateLegacyRulesInput\?\.path \?\? \(providedLegacyRulesPath[\s\S]*?: syntheticLegacyRulesPath\)/);
});
