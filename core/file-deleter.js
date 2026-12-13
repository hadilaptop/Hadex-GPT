import fs from "node:fs/promises";
import path from "node:path";
import { getRoot } from "./workspace.js";

export async function deleteFile(filePath, requestedPath) {
  const root = await fs.realpath(await getRoot());
  const target = await fs.realpath(filePath);
  const relative = path.relative(root, target);

  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("Access denied: cannot delete the workspace root or a path outside the workspace.");
  }

  const entry = await fs.lstat(filePath);

  if (entry.isSymbolicLink()) {
    throw new Error("Access denied: symbolic links cannot be deleted.");
  }

  if (!entry.isFile()) {
    throw new Error("Only regular files can be deleted; directories are not allowed.");
  }

  await fs.unlink(filePath);

  try {
    await fs.access(filePath);
    throw new Error("Verification failed: file still exists after deletion.");
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  return {
    content: [
      {
        type: "text",
        text: "File deleted and verified: " + requestedPath
      }
    ]
  };
}

export default deleteFile;
