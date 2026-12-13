import fs from "node:fs/promises";
import { logMcpDiagnostic } from "./tool-wrapper.js";

export async function writeFile(filePath, content, requestedPath) {
  const startedAt = Date.now();
  const details = {
    requested_path: requestedPath,
    bytes: Buffer.byteLength(content, "utf8")
  };
  logMcpDiagnostic("write_file_started", details);

  try {
    await fs.writeFile(filePath, content, "utf8");
    logMcpDiagnostic("write_file_disk_write_succeeded", {
      ...details, duration_ms: Date.now() - startedAt
    });

    const savedContent = await fs.readFile(filePath, "utf8");
    if (savedContent !== content) {
      const error = new Error("Verification failed: saved content differs from requested content.");
      error.code = "WRITE_VERIFY_MISMATCH";
      throw error;
    }

    logMcpDiagnostic("write_file_verification_succeeded", {
      ...details, duration_ms: Date.now() - startedAt
    });
    return {
      content: [{ type: "text", text: "File saved and verified: " + requestedPath }]
    };
  } catch (err) {
    logMcpDiagnostic("write_file_failed", {
      ...details,
      duration_ms: Date.now() - startedAt,
      stage: err && err.code === "WRITE_VERIFY_MISMATCH" ? "verification" : "disk_write_or_read",
      error_name: String(err && err.name || "Error"),
      error_code: String(err && err.code || ""),
      message: String(err && err.message || err),
      stack: String(err && err.stack || "").slice(0, 12000)
    });
    throw err;
  }
}
export default writeFile;
