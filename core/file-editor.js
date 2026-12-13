import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { logMcpDiagnostic } from "./tool-wrapper.js";

const activeEdits = new Map();

function countOccurrences(source, search) {
  let count = 0;
  let offset = 0;
  while ((offset = source.indexOf(search, offset)) !== -1) {
    count += 1;
    offset += search.length;
  }
  return count;
}

function createError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function withFileLock(filePath, operation) {
  const previous = activeEdits.get(filePath) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => { release = resolve; });
  activeEdits.set(filePath, current);
  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (activeEdits.get(filePath) === current) activeEdits.delete(filePath);
  }
}

/**
 * Replace one exact text segment in a UTF-8 project file.
 * The caller must resolve and validate filePath against the selected project.
 */
export async function editFile(filePath, options, requestedPath) {
  const { oldText, newText, expectedOccurrences = 1, dryRun = false } = options || {};
  if (typeof oldText !== "string" || oldText.length === 0) {
    throw createError("oldText must be a non-empty string.", "EDIT_INVALID_OLD_TEXT");
  }
  if (typeof newText !== "string") {
    throw createError("newText must be a string.", "EDIT_INVALID_NEW_TEXT");
  }
  if (!Number.isInteger(expectedOccurrences) || expectedOccurrences < 1) {
    throw createError("expectedOccurrences must be a positive integer.", "EDIT_INVALID_OCCURRENCE_COUNT");
  }
  if (typeof dryRun !== "boolean") {
    throw createError("dryRun must be a boolean.", "EDIT_INVALID_DRY_RUN");
  }

  return withFileLock(filePath, async () => {
    const startedAt = Date.now();
    const details = {
      requested_path: requestedPath,
      old_text_bytes: Buffer.byteLength(oldText, "utf8"),
      new_text_bytes: Buffer.byteLength(newText, "utf8"),
      expected_occurrences: expectedOccurrences,
      dry_run: dryRun
    };
    logMcpDiagnostic("edit_file_started", details);

    let temporaryPath;
    try {
      const stat = await fs.lstat(filePath);
      if (!stat.isFile()) {
        throw createError("edit_file only supports regular files.", "EDIT_NOT_REGULAR_FILE");
      }

      const originalContent = await fs.readFile(filePath, "utf8");
      const occurrences = countOccurrences(originalContent, oldText);
      if (occurrences !== expectedOccurrences) {
        throw createError(
          occurrences === 0
            ? "The requested oldText was not found; no changes were made."
            : "The requested oldText matched " + occurrences + " locations; expected " + expectedOccurrences + ". No changes were made.",
          occurrences === 0 ? "EDIT_TEXT_NOT_FOUND" : "EDIT_AMBIGUOUS_MATCH"
        );
      }

      const updatedContent = originalContent.split(oldText).join(newText);
      if (dryRun) {
        logMcpDiagnostic("edit_file_dry_run_succeeded", {
          ...details,
          duration_ms: Date.now() - startedAt,
          resulting_bytes: Buffer.byteLength(updatedContent, "utf8")
        });
        return {
          content: [{
            type: "text",
            text: "Dry run only; file was not changed. " + expectedOccurrences +
              " exact replacement(s) would be made in " + requestedPath + "."
          }]
        };
      }

      const latestContent = await fs.readFile(filePath, "utf8");
      if (latestContent !== originalContent) {
        throw createError("The file changed while the edit was being prepared; no changes were made. Read it again and retry.", "EDIT_FILE_CHANGED");
      }

      temporaryPath = path.join(
        path.dirname(filePath),
        "." + path.basename(filePath) + ".hadex-edit-" + randomUUID() + ".tmp"
      );
      await fs.writeFile(temporaryPath, updatedContent, { encoding: "utf8", mode: stat.mode, flag: "wx" });
      await fs.chmod(temporaryPath, stat.mode);

      const beforeCommit = await fs.readFile(filePath, "utf8");
      if (beforeCommit !== originalContent) {
        throw createError("The file changed before the edit could be committed; no changes were made.", "EDIT_FILE_CHANGED");
      }

      await fs.rename(temporaryPath, filePath);
      temporaryPath = undefined;

      const savedContent = await fs.readFile(filePath, "utf8");
      if (savedContent !== updatedContent) {
        throw createError("Verification failed: saved file does not match the requested edit.", "EDIT_VERIFY_MISMATCH");
      }

      logMcpDiagnostic("edit_file_verification_succeeded", {
        ...details,
        duration_ms: Date.now() - startedAt,
        resulting_bytes: Buffer.byteLength(savedContent, "utf8")
      });
      return {
        content: [{
          type: "text",
          text: "File edited and verified: " + requestedPath + ". Replacements: " + expectedOccurrences + "."
        }]
      };
    } catch (error) {
      logMcpDiagnostic("edit_file_failed", {
        ...details,
        duration_ms: Date.now() - startedAt,
        error_name: String(error && error.name || "Error"),
        error_code: String(error && error.code || ""),
        message: String(error && error.message || error),
        stack: String(error && error.stack || "").slice(0, 12000)
      });
      throw error;
    } finally {
      if (temporaryPath) {
        await fs.rm(temporaryPath, { force: true }).catch(() => {});
      }
    }
  });
}

export default editFile;
