import { spawn } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { composeExistingProjectRules } from "../../existing-project-rules/compose.mjs";
import { loadPrivateLegacyRulesInput } from "../../existing-project-rules/private-rules-input.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, "..");
const repoRoot = path.resolve(packageRoot, "..");
const syntheticFixturePath = path.join(
  repoRoot,
  "existing-project-rules/tests/fixtures/light-legacy-baseline.rules"
);
const overlayPath = path.join(repoRoot, "existing-project-rules/firestore.rules.overlay");

// Historical metadata recorded when the user supplied the exact 2026-12-22
// Console export. This rejects stale November drafts and accidental inputs.
const EXPECTED_SOURCE_BYTES = 60907;
const EXPECTED_SOURCE_LINES = 1122;
const PROJECT_ID = "demo-raimei-fresh-rules";

async function main() {
  const source = await loadPrivateLegacyRulesInput({
    providedPath: process.env.RAIMEI_LEGACY_RULES_PATH,
    syntheticFixturePath
  });

  if (source.byteLength !== EXPECTED_SOURCE_BYTES || source.lineCount !== EXPECTED_SOURCE_LINES) {
    throw new Error(
      "PRIVATE_BASE_RULES_METADATA_MISMATCH: expected the recorded 2026-12-22 source (" +
      EXPECTED_SOURCE_BYTES + " bytes / " + EXPECTED_SOURCE_LINES + " lines); received " +
      source.byteLength + " bytes / " + source.lineCount + " lines. Stop and recover/review the original; do not substitute another Rules file."
    );
  }

  const overlay = await readFile(overlayPath, "utf8");
  // Validate the base and overlay in memory. Do not write or publish a combined file.
  composeExistingProjectRules(source.content, overlay);

  const firebaseExecutable = path.join(
    packageRoot,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "firebase.cmd" : "firebase"
  );
  await access(firebaseExecutable);

  process.stdout.write(
    "Private Rules input accepted: " + source.byteLength + " bytes / " +
    source.lineCount + " lines; SHA-256 " + source.sha256 + "\n"
  );
  process.stdout.write(
    "Composer validation passed. Starting only the local Firestore Emulator for project " +
    PROJECT_ID + "; no production endpoint or deploy command is used.\n"
  );

  const child = spawn(firebaseExecutable, [
    "emulators:exec",
    "--project", PROJECT_ID,
    "--only", "firestore",
    "npm run test:existing-project"
  ], {
    cwd: packageRoot,
    env: {
      ...process.env,
      RAIMEI_REQUIRE_PRIVATE_BASE: "1",
      RAIMEI_LEGACY_RULES_PATH: source.path
    },
    stdio: "inherit",
    shell: process.platform === "win32"
  });

  await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error("PRIVATE_RULES_EMULATOR_FAILED:" + (signal || code || "unknown")));
    });
  });
}

main().catch((error) => {
  process.stderr.write("PRIVATE RULES EMULATOR STOPPED: " +
    (error instanceof Error ? error.message : String(error)) + "\n");
  process.exitCode = 1;
});
