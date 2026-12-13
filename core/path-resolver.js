import fs from "node:fs/promises";
import path from "node:path";
import { getRoot } from "./workspace.js";

function isWithin(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === "" ||
    (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative));
}

function normalizeInputPath(inputPath) {
  if (
    typeof inputPath !== "string" ||
    inputPath.includes(String.fromCharCode(10)) ||
    inputPath.includes(String.fromCharCode(13)) ||
    inputPath.includes(String.fromCharCode(0))
  ) {
    const error = new Error("Invalid path: expected a single valid path.");
    error.code = "INVALID_PATH";
    throw error;
  }

  return inputPath.trim().split("\\").join(path.sep).split("/").join(path.sep);
}

/**
 * Resolve a file target from the selected project root, bounded by the active workspace.
 * Existing symlinks are resolved before workspace containment is checked.
 * For a new file, the existing parent directory is resolved and checked.
 * preserveSymlinkPath is reserved for delete_file so lstat can reject a link
 * rather than accidentally deleting its resolved target.
 */
export async function resolveProjectPath(inputPath, projectRoot, workspaceRoot, options = {}) {
  const canonicalWorkspaceRoot = await fs.realpath(path.resolve(workspaceRoot));
  const canonicalProjectRoot = await fs.realpath(path.resolve(projectRoot));

  if (!isWithin(canonicalWorkspaceRoot, canonicalProjectRoot)) {
    const error = new Error("Access denied: selected project root is outside the active workspace.");
    error.code = "PROJECT_ROOT_OUTSIDE_WORKSPACE";
    throw error;
  }

  const normalizedInput = normalizeInputPath(inputPath);
  const candidate = path.resolve(canonicalProjectRoot, normalizedInput || ".");
  if (!isWithin(canonicalWorkspaceRoot, candidate)) {
    const error = new Error("Access denied: resolved path is outside the active workspace.");
    error.code = "PROJECT_PATH_OUTSIDE_WORKSPACE";
    throw error;
  }

  try {
    const canonicalTarget = await fs.realpath(candidate);
    if (!isWithin(canonicalWorkspaceRoot, canonicalTarget)) {
      const error = new Error("Access denied: resolved path or symbolic link escapes the active workspace.");
      error.code = "PROJECT_PATH_SYMLINK_ESCAPE";
      throw error;
    }
    return options.preserveSymlinkPath ? candidate : canonicalTarget;
  } catch (error) {
    if (error && error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;

    // A dangling symlink has no realpath target yet. Reject it rather than
    // treating it as a safe new file whose write could follow the link later.
    let candidateStat = null;
    try {
      candidateStat = await fs.lstat(candidate);
    } catch (statError) {
      if (statError && statError.code !== "ENOENT" && statError.code !== "ENOTDIR") {
        throw statError;
      }
    }
    if (candidateStat && candidateStat.isSymbolicLink()) {
      const denied = new Error("Access denied: unresolved symbolic links are not allowed for workspace file operations.");
      denied.code = "PROJECT_PATH_SYMLINK_ESCAPE";
      throw denied;
    }

    const parent = path.dirname(candidate);
    let canonicalParent;
    try {
      canonicalParent = await fs.realpath(parent);
    } catch (parentError) {
      if (parentError && parentError.code === "ENOENT") {
        const missing = new Error("The parent directory does not exist inside the active workspace.");
        missing.code = "PROJECT_PATH_PARENT_NOT_FOUND";
        throw missing;
      }
      throw parentError;
    }

    if (!isWithin(canonicalWorkspaceRoot, canonicalParent)) {
      const denied = new Error("Access denied: target parent or symbolic link escapes the active workspace.");
      denied.code = "PROJECT_PATH_SYMLINK_ESCAPE";
      throw denied;
    }

    return path.join(canonicalParent, path.basename(candidate));
  }
}

export async function getPath(inputPath, projectRoot = null, options = {}) {
  const workspaceRoot = await fs.realpath(await getRoot());
  const selectedRoot = projectRoot ? path.resolve(projectRoot) : workspaceRoot;
  return resolveProjectPath(inputPath, selectedRoot, workspaceRoot, options);
}

/**
 * Resolve a diagnostic working directory strictly within the selected project.
 * This is intentionally narrower than getPath, which authorizes file operations
 * anywhere inside the active workspace.
 */
export async function getProjectPath(inputPath, projectRoot, options = {}) {
  if (!projectRoot) {
    const error = new Error("A selected project root is required.");
    error.code = "PROJECT_ROOT_REQUIRED";
    throw error;
  }
  const selectedRoot = path.resolve(projectRoot);
  return resolveProjectPath(inputPath, selectedRoot, selectedRoot, options);
}

export default getPath;
