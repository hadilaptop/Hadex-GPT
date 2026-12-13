import { exec } from "node:child_process";
import { promisify } from "node:util";
import { logMcpDiagnostic } from "./tool-wrapper.js";

const execAsync = promisify(exec);
const DEFAULT_TIMEOUT_MS = 120000;
const MAX_TIMEOUT_MS = 300000;
const MAX_BUFFER_BYTES = 5 * 1024 * 1024;

/**
 * Execute a project diagnostic/test command in a validated project directory.
 * File inspection and file modification remain the responsibility of the
 * existing Hadex read_file/write_file tools.
 */
export async function runDebugCommand(command, cwd, timeoutMs = DEFAULT_TIMEOUT_MS) {
  if (typeof command !== "string" || !command.trim()) {
    throw new Error("debug_project requires a non-empty command.");
  }

  const boundedTimeout = Math.min(
    MAX_TIMEOUT_MS,
    Math.max(1000, Number.isFinite(timeoutMs) ? Math.trunc(timeoutMs) : DEFAULT_TIMEOUT_MS)
  );
  const startedAt = Date.now();

  logMcpDiagnostic("debug_command_started", {
    working_directory: cwd,
    timeout_ms: boundedTimeout,
    command
  });

  try {
    const result = await execAsync(command, {
      cwd,
      windowsHide: true,
      timeout: boundedTimeout,
      maxBuffer: MAX_BUFFER_BYTES,
      encoding: "utf8",
      shell: process.env.ComSpec || "cmd.exe"
    });

    const report = {
      command,
      working_directory: cwd,
      duration_ms: Date.now() - startedAt,
      exit_code: 0,
      signal: null,
      timed_out: false,
      stdout: String(result.stdout || ""),
      stderr: String(result.stderr || ""),
      success: true
    };

    logMcpDiagnostic("debug_command_completed", {
      working_directory: cwd,
      duration_ms: report.duration_ms,
      exit_code: report.exit_code,
      success: true
    });

    return {
      content: [{ type: "text", text: JSON.stringify(report, null, 2) }]
    };
  } catch (error) {
    const timedOut = error && (error.killed || error.code === "ETIMEDOUT");
    const report = {
      command,
      working_directory: cwd,
      duration_ms: Date.now() - startedAt,
      exit_code: Number.isInteger(error && error.code) ? error.code : null,
      error_code: String(error && error.code || ""),
      signal: error && error.signal ? String(error.signal) : null,
      timed_out: !!timedOut,
      stdout: String(error && error.stdout || ""),
      stderr: String(error && error.stderr || ""),
      error: String(error && error.message || error),
      success: false
    };

    logMcpDiagnostic("debug_command_failed", {
      working_directory: cwd,
      duration_ms: report.duration_ms,
      exit_code: report.exit_code,
      error_code: report.error_code,
      timed_out: report.timed_out,
      message: report.error
    });

    return {
      isError: true,
      content: [{ type: "text", text: JSON.stringify(report, null, 2) }]
    };
  }
}

export default runDebugCommand;
